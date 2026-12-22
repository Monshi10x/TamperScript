#!/usr/bin/env python3
"""Signarama Office Print Service. Python 3.10+; Windows + SumatraPDF for output."""
from __future__ import annotations

import ctypes
import hmac
import ipaddress
import json
import os
import queue
import re
import secrets
import sqlite3
import ssl
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

SERVICE = "signarama-proof-print"
VERSION = 1
MAX_BYTES = 50 * 1024 * 1024
MAX_PENDING = 20
MAX_TOTAL_BYTES = 256 * 1024 * 1024
JOB_ID = re.compile(r"^[a-f0-9]{32}$")
TOKEN = re.compile(r"^[a-f0-9]{64}$")
PRINT_SETTINGS = "ignore-pdf-print-settings,1x,fit,color,simplex,paper=A4"
PRIVATE_NETWORKS = tuple(ipaddress.ip_network(n) for n in
                         ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16", "127.0.0.0/8"))
DATA_DIR = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "SignaramaOfficePrint"
CONFIG_FILE = DATA_DIR / "config.json"


def private_ipv4(value):
    try:
        ip = ipaddress.IPv4Address(value)
        return any(ip in net for net in PRIVATE_NETWORKS)
    except ValueError:
        return False


def validate_config(config):
    """Bind one explicitly chosen private interface. No public/WAN listener."""
    if not private_ipv4(config["host"]):
        raise ValueError("Choose a numeric private IPv4 address (or 127.0.0.1 for a local test).")
    port = int(config["port"])
    if not 1024 <= port <= 65535:
        raise ValueError("Port must be between 1024 and 65535.")
    if not TOKEN.fullmatch(config["token"]):
        raise ValueError("Invalid pairing key; regenerate it.")
    if not config["printer"].strip():
        raise ValueError("Select the office printer.")
    engine = Path(config["engine"])
    if not engine.is_file() or engine.suffix.lower() != ".exe":
        raise ValueError("Select the installed SumatraPDF.exe.")
    if bool(config.get("tls_cert")) != bool(config.get("tls_key")):
        raise ValueError("HTTPS requires both certificate and private key.")
    if config.get("tls_cert") and not (Path(config["tls_cert"]).is_file() and Path(config["tls_key"]).is_file()):
        raise ValueError("HTTPS certificate or private key is missing.")
    if config["host"] != "127.0.0.1" and not config.get("tls_cert") and not config.get("allow_lan_http"):
        raise ValueError("Use HTTPS, or explicitly accept unencrypted printing on a trusted office LAN.")
    return {**config, "port": port}


def file_extension(header):
    if header.startswith(b"%PDF-"):
        return ".pdf"
    if header.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if header.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if header.startswith((b"GIF87a", b"GIF89a")):
        return ".gif"
    if header.startswith(b"BM"):
        return ".bmp"
    if header.startswith(b"RIFF") and header[8:12] == b"WEBP":
        return ".webp"
    raise ValueError("Only PDF and supported image proofs can be printed.")


def print_command(config, path):
    # No shell, no caller-controlled printer, path, switches or number of copies.
    return [str(Path(config["engine"]).resolve()), "-silent", "-print-to", config["printer"],
            "-print-settings", PRINT_SETTINGS, str(path.resolve())]


def print_document(config, path):
    completed = subprocess.run(print_command(config, path), shell=False,
                               stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                               stderr=subprocess.DEVNULL, timeout=180,
                               creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    if completed.returncode != 0:
        raise RuntimeError(f"Print engine exited with code {completed.returncode}. Check printer and proof.")


class QueueFull(Exception):
    pass


class UploadInProgress(Exception):
    pass


class PrintQueue:
    """Persistent receipts, single print worker, bounded transient proof storage."""
    def __init__(self, directory, config, printer=print_document):
        self.root = Path(directory)
        self.root.mkdir(parents=True, exist_ok=True)
        self.spool = self.root / "spool"
        self.spool.mkdir(exist_ok=True)
        self.config = config.copy()
        self.printer = printer
        self.lock = threading.RLock()
        self.db = sqlite3.connect(self.root / "receipts.sqlite", check_same_thread=False)
        self.db.row_factory = sqlite3.Row
        self.db.execute("""CREATE TABLE IF NOT EXISTS jobs (
            id TEXT PRIMARY KEY, state TEXT NOT NULL, received REAL NOT NULL, updated REAL NOT NULL,
            size INTEGER NOT NULL, file_type TEXT NOT NULL, detail TEXT NOT NULL)""")
        # Do not replay jobs after a crash: a driver may already have received them.
        self.db.execute("""UPDATE jobs SET state='interrupted',updated=?,
            detail='Service restarted; check the Windows queue before reprinting.'
            WHERE state IN ('queued','printing')""", (time.time(),))
        self.db.execute("DELETE FROM jobs WHERE updated < ?", (time.time() - 7 * 86400,))
        self.db.commit()
        for old in self.spool.iterdir():
            if old.is_file() and re.fullmatch(r"[a-f0-9]{32}\.(?:pdf|png|jpg|gif|bmp|webp|part)", old.name):
                try:
                    old.unlink()
                except OSError:
                    pass
        self.tasks = queue.Queue()
        self.accepting = True
        self.reserved = {}
        self.worker = threading.Thread(target=self._run, daemon=True, name="proof-printer")
        self.worker.start()

    def get(self, job_id):
        with self.lock:
            row = self.db.execute("SELECT * FROM jobs WHERE id=?", (job_id,)).fetchone()
            return dict(row) if row else None

    def recent(self):
        with self.lock:
            rows = self.db.execute("SELECT * FROM jobs ORDER BY received DESC LIMIT 150").fetchall()
            return [dict(row) for row in rows]

    def reserve(self, job_id, size):
        with self.lock:
            if present := self.get(job_id):
                return present
            if job_id in self.reserved:
                raise UploadInProgress("Another upload is in progress with this receipt ID.")
            count, total = self.db.execute(
                "SELECT COUNT(*),COALESCE(SUM(size),0) FROM jobs WHERE state IN ('queued','printing')").fetchone()
            if (not self.accepting or count + len(self.reserved) >= MAX_PENDING
                    or total + sum(self.reserved.values()) + size > MAX_TOTAL_BYTES):
                raise QueueFull("The print queue is full or stopping.")
            self.reserved[job_id] = size
            return None

    def release(self, job_id):
        with self.lock:
            self.reserved.pop(job_id, None)

    def accept(self, job_id, part, extension, size):
        with self.lock:
            if not self.accepting:
                raise QueueFull("The print service is stopping.")
            path = self.spool / (job_id + extension)
            part.replace(path)
            timestamp = time.time()
            try:
                self.db.execute("INSERT INTO jobs VALUES (?,?,?,?,?,?,?)",
                                (job_id, "queued", timestamp, timestamp, size, extension[1:], ""))
                self.db.commit()
            except Exception:
                self.db.rollback()
                path.unlink(missing_ok=True)
                raise
            self.tasks.put((job_id, path))
            return self.get(job_id)

    def set_state(self, job_id, state, detail=""):
        with self.lock:
            self.db.execute("UPDATE jobs SET state=?,updated=?,detail=? WHERE id=?",
                            (state, time.time(), detail, job_id))
            self.db.commit()

    def _run(self):
        while (task := self.tasks.get()) is not None:
            job_id, path = task
            try:
                self.set_state(job_id, "printing")
                self.printer(self.config, path)
                self.set_state(job_id, "spooled", "Submitted to Windows; physical printing is not confirmed.")
            except subprocess.TimeoutExpired:
                self.set_state(job_id, "failed", "Engine timed out; verify Windows queue before retrying.")
            except Exception as exc:
                detail = str(exc) if isinstance(exc, RuntimeError) else type(exc).__name__
                self.set_state(job_id, "failed", detail[:200] + " Check Windows queue before retrying.")
            finally:
                try:
                    path.unlink(missing_ok=True)
                except OSError:
                    pass
                self.tasks.task_done()
        self.tasks.task_done()

    def shutdown(self):
        with self.lock:
            self.accepting = False
            self.tasks.put(None)  # Finish already accepted work, never accept more.

    def close(self):
        self.worker.join()
        with self.lock:
            self.db.close()


class PrintRequest(BaseHTTPRequestHandler):
    server_version = "OfficePrint/1"
    sys_version = ""

    def setup(self):
        super().setup()
        self.connection.settimeout(30)

    def log_message(self, *_):
        pass  # Never log credentials, artwork or request URL.

    def _json(self, status, **payload):
        data = json.dumps({"service": SERVICE, "version": VERSION, **payload}).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Connection", "close")
        self.end_headers()
        self.close_connection = True
        try:
            self.wfile.write(data)
        except (OSError, TimeoutError):
            pass

    def _reject(self, status, message):
        self._json(status, accepted=False, error=message)

    def _authorised(self):
        if not private_ipv4(self.client_address[0]):
            self._reject(403, "Only office LAN clients are allowed.")
            return False
        header = self.headers.get("Authorization", "")
        expected = "Bearer " + self.server.print_queue.config["token"]
        if not hmac.compare_digest(header.encode("utf-8"), expected.encode("ascii")):
            self._reject(401, "Pairing key not accepted.")
            return False
        return True

    def do_GET(self):
        if not self._authorised():
            return
        manager = self.server.print_queue
        if self.path == "/v1/health":
            self._json(200, accepting=manager.accepting, printer=manager.config["printer"],
                       max_bytes=MAX_BYTES)
        elif self.path.startswith("/v1/jobs/") and JOB_ID.fullmatch(job_id := self.path[9:]):
            if job := manager.get(job_id):
                self._json(200, **job)
            else:
                self._reject(404, "Receipt not found.")
        else:
            self._reject(404, "Unknown endpoint.")

    def do_POST(self):
        if not self._authorised():
            return
        if self.path != "/v1/jobs":
            self._reject(404, "Unknown endpoint.")
            return
        job_id = self.headers.get("X-Print-Request-ID", "")
        if not JOB_ID.fullmatch(job_id):
            self._reject(400, "Invalid receipt ID.")
            return
        if self.headers.get("Transfer-Encoding") or len(self.headers.get_all("Content-Length", [])) != 1:
            self._reject(411, "A single Content-Length is required.")
            return
        try:
            size = int(self.headers["Content-Length"])
        except ValueError:
            self._reject(400, "Invalid file length.")
            return
        if not 12 <= size <= MAX_BYTES:
            self._reject(413, "Proof exceeds the 50 MiB limit or is empty.")
            return
        manager = self.server.print_queue
        try:
            existing = manager.reserve(job_id, size)
        except UploadInProgress as exc:
            # A concurrent request with the same ID may have been accepted.
            self._json(409, error=str(exc))
            return
        except QueueFull as exc:
            self._reject(429, str(exc))
            return
        if existing:
            self._json(200, accepted=True, **existing)
            return

        part = manager.spool / (job_id + ".part")
        accepted = None
        try:
            # Limit and stream data; a supplied filename or MIME type is never trusted.
            with part.open("xb") as out:
                header = self.rfile.read(min(size, 16))
                extension = file_extension(header)
                out.write(header)
                remaining = size - len(header)
                deadline = time.monotonic() + 120
                while remaining:
                    if time.monotonic() >= deadline:
                        raise TimeoutError("Upload took too long.")
                    chunk = self.rfile.read(min(remaining, 256 * 1024))
                    if not chunk:
                        raise ValueError("Incomplete proof upload.")
                    out.write(chunk)
                    remaining -= len(chunk)
            accepted = manager.accept(job_id, part, extension, size)
        except (ValueError, QueueFull) as exc:
            self._reject(415 if isinstance(exc, ValueError) else 429, str(exc))
        except (OSError, TimeoutError):
            self._reject(400, "Incomplete upload or local storage error.")
        except Exception:
            # Unknown failures are deliberately ambiguous to the browser.
            self._json(500, error="Print service storage error; check receipt before retry.")
        finally:
            try:
                part.unlink(missing_ok=True)
            except OSError:
                pass
            manager.release(job_id)
        if accepted:
            self._json(202, accepted=True, **accepted)


class PrintServer(ThreadingHTTPServer):
    daemon_threads = False
    block_on_close = True
    request_queue_size = 16

    def __init__(self, config, print_queue):
        self.print_queue = print_queue
        self.slots = threading.BoundedSemaphore(24)
        self.tls = None
        if config.get("tls_cert"):
            self.tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
            self.tls.minimum_version = ssl.TLSVersion.TLSv1_2
            self.tls.load_cert_chain(config["tls_cert"], config["tls_key"])
        super().__init__((config["host"], int(config["port"])), PrintRequest)

    def get_request(self):
        conn, addr = super().get_request()
        conn.settimeout(30)
        return conn, addr

    def process_request(self, request, client_address):
        # Bound concurrent socket/stream work, before allocating threads.
        if not self.slots.acquire(blocking=False):
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, client_address)
        except Exception:
            self.slots.release()
            raise

    def process_request_thread(self, request, client_address):
        try:
            if self.tls:
                request.settimeout(5)
                try:
                    request = self.tls.wrap_socket(request, server_side=True)
                except (OSError, ssl.SSLError):
                    self.shutdown_request(request)
                    return
                request.settimeout(30)
            super().process_request_thread(request, client_address)
        finally:
            self.slots.release()


def test_page_pdf():
    """Small A4 vector PDF; no dependency on a PDF generation package."""
    content = b"BT /F1 24 Tf 54 760 Td (Signarama Office Print Service) Tj ET\n" \
              b"BT /F1 14 Tf 54 720 Td (A4 colour test - one sheet) Tj ET\n" \
              b"0.1 0.35 0.75 rg 54 630 140 45 re f\n" \
              b"0.78 0.14 0.16 rg 210 630 140 45 re f\n" \
              b"0.08 0.56 0.3 rg 366 630 140 45 re f\n"
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        b"<< /Length " + str(len(content)).encode() + b" >>\nstream\n" + content + b"endstream",
    ]
    data = bytearray(b"%PDF-1.4\n")
    offsets = []
    for i, obj in enumerate(objects, 1):
        offsets.append(len(data))
        data += str(i).encode() + b" 0 obj\n" + obj + b"\nendobj\n"
    xref = len(data)
    data += b"xref\n0 6\n0000000000 65535 f \n"
    for offset in offsets:
        data += f"{offset:010d} 00000 n \n".encode()
    data += f"trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()
    return bytes(data)


def installed_printers():
    if os.name != "nt":
        return []
    try:
        result = subprocess.run(["powershell.exe", "-NoProfile", "-NonInteractive", "-Command",
            "[Console]::OutputEncoding=[Text.Encoding]::UTF8; @(Get-Printer | Select-Object -ExpandProperty Name) | ConvertTo-Json -Compress"],
            capture_output=True, text=True, encoding="utf-8", timeout=12,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0), check=True)
        value = json.loads(result.stdout)
        return value if isinstance(value, list) else [value] if isinstance(value, str) else []
    except (OSError, ValueError, subprocess.SubprocessError):
        return []


def find_sumatra():
    paths = [Path(os.environ.get(k, "")) / "SumatraPDF" / "SumatraPDF.exe"
             for k in ("LOCALAPPDATA", "ProgramFiles", "ProgramFiles(x86)")]
    return next((str(p) for p in paths if p.is_file()), "")


def load_config():
    base = {"host": "127.0.0.1", "port": 8765, "printer": "", "engine": find_sumatra(),
            "token": secrets.token_hex(32), "tls_cert": "", "tls_key": "",
            "allow_lan_http": False, "start_on_launch": False}
    if CONFIG_FILE.exists():
        with CONFIG_FILE.open(encoding="utf-8") as f:
            base.update(json.load(f))
    return base


def save_config(config):
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    temp = CONFIG_FILE.with_suffix(".tmp")
    temp.write_text(json.dumps(config, indent=2), encoding="utf-8")
    temp.replace(CONFIG_FILE)


def local_ips():
    import socket
    try:
        candidates = socket.gethostbyname_ex(socket.gethostname())[2]
    except OSError:
        candidates = []
    return sorted({ip for ip in candidates if private_ipv4(ip)} | {"127.0.0.1"})


def pairing_code(config):
    scheme = "https" if config.get("tls_cert") else "http"
    return f"{scheme}://{config['host']}:{config['port']}|{config['token']}"


def startup_shortcut(enabled):
    if os.name != "nt":
        raise RuntimeError("Windows login startup is available on Windows only.")
    folder = Path(os.environ["APPDATA"]) / "Microsoft/Windows/Start Menu/Programs/Startup"
    shortcut = folder / "Signarama Office Print.cmd"
    if not enabled:
        shortcut.unlink(missing_ok=True)
        return
    exe = Path(sys.executable).resolve()
    if not getattr(sys, "frozen", False):
        exe = exe.with_name("pythonw.exe")
        command = f'"{exe}" "{Path(__file__).resolve()}" --minimized'
    else:
        command = f'"{exe}" --minimized'
    folder.mkdir(parents=True, exist_ok=True)
    shortcut.write_text("@echo off\nstart \"\" " + command.replace("%", "%%") + "\n", encoding="utf-8")


def main():
    import tkinter as tk
    from tkinter import ttk, filedialog, messagebox

    root = tk.Tk()
    root.title("Signarama | Office Print Service")
    root.geometry("840x680")
    root.minsize(720, 550)
    root.configure(background="#151b24")
    style = ttk.Style(root)
    style.theme_use("clam")
    style.configure(".", background="#151b24", foreground="#f1f4f8", font=("Segoe UI", 10))
    style.configure("TFrame", background="#151b24")
    style.configure("TLabel", background="#151b24", foreground="#e4eaf2")
    style.configure("Heading.TLabel", font=("Segoe UI", 20, "bold"))
    style.configure("TButton", padding=6, background="#314154", foreground="#ffffff")
    style.map("TButton", background=[("active", "#405a74")])
    style.configure("TEntry", fieldbackground="#f6f8fa", foreground="#172536")
    style.configure("TCombobox", fieldbackground="#f6f8fa", foreground="#172536")
    style.configure("Treeview", background="#202b39", fieldbackground="#202b39",
                    foreground="#f1f4f8", rowheight=28)
    style.configure("Treeview.Heading", background="#314154", foreground="#fff")
    try:
        config = load_config()
    except Exception as exc:
        messagebox.showerror("Configuration", f"Could not load saved configuration: {exc}")
        root.destroy()
        return
    server = manager = thread = None
    stopping = False
    vars_ = {key: tk.StringVar(value=str(config[key])) for key in
             ("host", "port", "printer", "engine", "tls_cert", "tls_key")}
    allow_http = tk.BooleanVar(value=config["allow_lan_http"])
    auto = tk.BooleanVar(value=config["start_on_launch"])
    status = tk.StringVar(value="STOPPED  •  Configure the office printer")
    token = config["token"]
    frame = ttk.Frame(root, padding=18)
    frame.pack(fill="both", expand=True)
    frame.columnconfigure(1, weight=1)
    frame.rowconfigure(12, weight=1)
    ttk.Label(frame, text="Office Print Service", style="Heading.TLabel").grid(row=0, column=0, columnspan=3, sticky="w")
    ttk.Label(frame, textvariable=status).grid(row=1, column=0, columnspan=3, sticky="w", pady=(3, 16))
    inputs = []
    def add_entry(row, label, key, values=None, browse=False):
        ttk.Label(frame, text=label).grid(row=row, column=0, sticky="w", pady=4)
        widget = ttk.Combobox(frame, textvariable=vars_[key], values=values) if values is not None else ttk.Entry(frame, textvariable=vars_[key])
        widget.grid(row=row, column=1, sticky="ew", padx=8, pady=4)
        inputs.append(widget)
        if browse:
            button = ttk.Button(frame, text="Browse", command=lambda: choose_file(key))
            button.grid(row=row, column=2, sticky="ew")
            inputs.append(button)
    def choose_file(key):
        path = filedialog.askopenfilename(title="Select " + key, filetypes=[("All files", "*.*")])
        if path:
            vars_[key].set(path)
    add_entry(2, "Listen address", "host", local_ips())
    add_entry(3, "Port", "port")
    add_entry(4, "Office printer", "printer", installed_printers())
    add_entry(5, "SumatraPDF.exe", "engine", browse=True)
    add_entry(6, "HTTPS certificate (optional)", "tls_cert", browse=True)
    add_entry(7, "HTTPS private key (optional)", "tls_key", browse=True)
    check = ttk.Checkbutton(frame, text="Allow unencrypted HTTP on trusted office LAN only", variable=allow_http)
    check.grid(row=8, column=0, columnspan=3, sticky="w", pady=4)
    inputs.append(check)
    check = ttk.Checkbutton(frame, text="Start service automatically at Windows login", variable=auto)
    check.grid(row=9, column=0, columnspan=3, sticky="w", pady=4)
    inputs.append(check)
    controls = ttk.Frame(frame)
    controls.grid(row=10, column=0, columnspan=3, sticky="ew", pady=(10, 12))
    ttk.Label(frame, text="Recent print jobs  •  Spool submission, not physical completion").grid(row=11, column=0, columnspan=3, sticky="w")
    tree = ttk.Treeview(frame, columns=("time","receipt","state","detail"), show="headings", selectmode="browse")
    for name, title, width in (("time","Received",130),("receipt","Receipt",100),("state","State",100),("detail","Details",335)):
        tree.heading(name, text=title)
        tree.column(name, width=width, anchor="w")
    tree.grid(row=12, column=0, columnspan=3, sticky="nsew")
    scroll = ttk.Scrollbar(frame, command=tree.yview, orient="vertical")
    scroll.grid(row=12, column=3, sticky="ns")
    tree.configure(yscrollcommand=scroll.set)
    def make_config():
        return validate_config({**{k:v.get().strip() for k,v in vars_.items()}, "token": token,
                                "allow_lan_http": allow_http.get(), "start_on_launch": auto.get()})
    def start():
        nonlocal server, manager, thread, config
        if server or manager:
            return
        try:
            config = make_config()
            # Only one live process may use the same spool/receipt DB.
            # The Windows named mutex in __main__ prevents a second instance.
            manager = PrintQueue(DATA_DIR, config)
            server = PrintServer(config, manager)
            save_config(config)
            startup_shortcut(auto.get())
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            scheme = "HTTPS" if config["tls_cert"] else "HTTP"
            status.set(f"LISTENING  •  {scheme} {config['host']}:{config['port']}  →  {config['printer']}")
            for widget in inputs:
                widget.configure(state="disabled")
            start_btn.configure(state="disabled")
            stop_btn.configure(state="normal")
            copy_btn.configure(state="normal")
            test_btn.configure(state="normal")
        except Exception as exc:
            if server:
                server.server_close()
                server = None
            if manager:
                manager.shutdown()
                manager.close()
                manager = None
            messagebox.showerror("Could not start", str(exc))
    def stop():
        nonlocal server, manager, stopping
        if not server or stopping:
            return
        stopping = True
        status.set("STOPPING  •  Finishing accepted jobs")
        stop_btn.configure(state="disabled")
        copy_btn.configure(state="disabled")
        test_btn.configure(state="disabled")
        instance, work = server, manager
        def shutdown():
            with work.lock:
                work.accepting = False
            instance.shutdown()
            instance.server_close()
            work.shutdown()
            work.close()
        worker = threading.Thread(target=shutdown, daemon=True)
        worker.start()
        def done():
            nonlocal server, manager, stopping
            if worker.is_alive():
                root.after(200, done)
                return
            server = manager = None
            stopping = False
            status.set("STOPPED")
            for widget in inputs:
                widget.configure(state="normal")
            start_btn.configure(state="normal")
        root.after(200, done)
    def copy_pairing():
        if server:
            root.clipboard_clear()
            root.clipboard_append(pairing_code(config))
            root.update()
            messagebox.showinfo("Pairing code", "Copied. Paste into the Tampermonkey Office Print Service settings on each board. Keep the key private.")
    def test_print():
        if not manager or stopping:
            return
        receipt = secrets.token_hex(16)
        data = test_page_pdf()
        part = manager.spool / (receipt + ".part")
        try:
            manager.reserve(receipt, len(data))
            part.write_bytes(data)
            manager.accept(receipt, part, ".pdf", len(data))
            messagebox.showinfo("Test page", "Test page queued. Check the job state and the physical printer.")
        except Exception as exc:
            messagebox.showerror("Test page", str(exc))
        finally:
            part.unlink(missing_ok=True)
            manager.release(receipt)
    def regenerate():
        nonlocal token
        if server or manager:
            messagebox.showinfo("Pairing key", "Stop the service before changing the key.")
            return
        if messagebox.askyesno("Regenerate pairing key", "All existing paired browsers will need to be paired again. Continue?"):
            token = secrets.token_hex(32)
            messagebox.showinfo("Pairing key", "New key will be saved the next time the service starts.")
    start_btn = ttk.Button(controls, text="Start service", command=start)
    start_btn.pack(side="left", padx=(0, 6))
    stop_btn = ttk.Button(controls, text="Stop service", command=stop, state="disabled")
    stop_btn.pack(side="left", padx=6)
    copy_btn = ttk.Button(controls, text="Copy pairing code", command=copy_pairing, state="disabled")
    copy_btn.pack(side="left", padx=6)
    test_btn = ttk.Button(controls, text="Test page", command=test_print, state="disabled")
    test_btn.pack(side="left", padx=6)
    ttk.Button(controls, text="Regenerate key", command=regenerate).pack(side="left", padx=6)
    def refresh():
        if manager:
            try:
                data = manager.recent()
            except sqlite3.ProgrammingError:
                data = None
            if data is not None:
                for item in tree.get_children():
                    tree.delete(item)
                for job in data:
                    tree.insert("", "end", values=(time.strftime("%d/%m %H:%M:%S", time.localtime(job["received"])),
                          job["id"][:10], job["state"].upper(), job["detail"]))
        root.after(1500, refresh)
    def close():
        if stopping:
            root.iconify()
            return
        if manager:
            if messagebox.askyesno("Keep service available", "Minimise the window and keep accepting office print jobs? Choose No to stop the service and finish queued jobs."):
                root.iconify()
            else:
                stop()
                def exit_when_stopped():
                    if manager:
                        root.after(250, exit_when_stopped)
                    else:
                        root.destroy()
                exit_when_stopped()
        else:
            root.destroy()
    root.protocol("WM_DELETE_WINDOW", close)
    root.after(400, refresh)
    if auto.get():
        root.after(100, start)
    if "--minimized" in sys.argv and auto.get():
        root.iconify()
    root.mainloop()


if __name__ == "__main__":
    # Per-user single instance (the named mutex prevents a second running
    # process from clearing or replaying another process's spool on Windows).
    mutex = None
    if os.name == "nt":
        from ctypes import wintypes
        kernel = ctypes.WinDLL("kernel32", use_last_error=True)
        kernel.CreateMutexW.argtypes = (wintypes.LPVOID, wintypes.BOOL, wintypes.LPCWSTR)
        kernel.CreateMutexW.restype = wintypes.HANDLE
        mutex = kernel.CreateMutexW(None, False, "Local\\SignaramaOfficePrintService")
        if not mutex or ctypes.get_last_error() == 183:
            ctypes.windll.user32.MessageBoxW(None, "Office Print Service is already running.", "Office Print", 0)
            sys.exit(1)
    main()
