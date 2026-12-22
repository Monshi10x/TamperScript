import http.client
import json
import secrets
import tempfile
import threading
import time
import unittest
from pathlib import Path
from unittest.mock import patch

import office_print_service as service


class ServiceTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.calls = []
        self.token = secrets.token_hex(32)
        self.config = {"host": "127.0.0.1", "port": 0, "printer": "Test Office Printer",
                       "engine": str(self.root / "SumatraPDF.exe"), "token": self.token,
                       "tls_cert": "", "tls_key": "", "allow_lan_http": False}
        def fake_printer(config, path):
            self.calls.append((config["printer"], path.suffix, path.read_bytes()))
        self.manager = service.PrintQueue(self.root, self.config, fake_printer)
        self.server = service.PrintServer(self.config, self.manager)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.manager.shutdown()
        self.manager.close()
        self.thread.join()
        self.temp.cleanup()

    def request(self, method, path, token=None, body=None, headers=None):
        conn = http.client.HTTPConnection("127.0.0.1", self.server.server_port, timeout=3)
        try:
            values = {"Authorization": "Bearer " + (self.token if token is None else token)}
            if headers:
                values.update(headers)
            conn.request(method, path, body=body, headers=values)
            response = conn.getresponse()
            return response.status, json.loads(response.read())
        finally:
            conn.close()

    def submit(self, data, job_id=None):
        job_id = job_id or secrets.token_hex(16)
        status, result = self.request("POST", "/v1/jobs", body=data, headers={"X-Print-Request-ID": job_id})
        return status, result, job_id

    def wait_state(self, job_id, state):
        until = time.monotonic() + 3
        while time.monotonic() < until:
            job = self.manager.get(job_id)
            if job and job["state"] == state:
                return job
            time.sleep(0.02)
        self.fail(f"Job {job_id} did not enter {state}")

    def test_health_requires_authentication(self):
        status, data = self.request("GET", "/v1/health", token="incorrect")
        self.assertEqual(status, 401)
        self.assertIs(data["accepted"], False)
        status, data = self.request("GET", "/v1/health")
        self.assertEqual(status, 200)
        self.assertEqual(data["service"], service.SERVICE)
        self.assertEqual(data["printer"], self.config["printer"])

    def test_original_pdf_is_queued_once_and_receipt_is_queryable(self):
        pdf = service.test_page_pdf()
        status, result, job_id = self.submit(pdf)
        self.assertEqual(status, 202)
        self.assertTrue(result["accepted"])
        self.wait_state(job_id, "spooled")
        status, result, _ = self.submit(pdf, job_id)
        self.assertEqual(status, 200)
        self.assertEqual(result["id"], job_id)
        status, result = self.request("GET", "/v1/jobs/" + job_id)
        self.assertEqual(status, 200)
        self.assertEqual(result["state"], "spooled")
        self.assertEqual(self.calls, [(self.config["printer"], ".pdf", pdf)])
        self.manager.tasks.join()
        self.assertEqual(list(self.manager.spool.iterdir()), [])

    def test_unauthorised_post_never_creates_job(self):
        status, result = self.request("POST", "/v1/jobs", token="wrong", body=service.test_page_pdf(),
                                      headers={"X-Print-Request-ID": secrets.token_hex(16)})
        self.assertEqual(status, 401)
        self.assertFalse(result["accepted"])
        self.assertEqual(self.manager.recent(), [])
        self.assertEqual(self.calls, [])

    def test_bad_file_invalid_id_and_unknown_path_rejected(self):
        status, result, _ = self.submit(b"<html>Login required</html>")
        self.assertEqual(status, 415)
        self.assertIs(result["accepted"], False)
        status, result = self.request("POST", "/v1/jobs", body=service.test_page_pdf(),
                                      headers={"X-Print-Request-ID": "../../unsafe"})
        self.assertEqual(status, 400)
        status, _ = self.request("POST", "/v1/unexpected", body=service.test_page_pdf())
        self.assertEqual(status, 404)
        self.assertEqual(self.manager.recent(), [])
        self.assertEqual(list(self.manager.spool.iterdir()), [])

    def test_upload_size_limited_and_queue_reservation_deduplicates(self):
        with patch.object(service, "MAX_BYTES", 100):
            status, _, _ = self.submit(service.test_page_pdf())
            self.assertEqual(status, 413)
        receipt = secrets.token_hex(16)
        self.assertIsNone(self.manager.reserve(receipt, 100))
        with self.assertRaises(service.UploadInProgress):
            self.manager.reserve(receipt, 100)
        self.manager.release(receipt)

    def test_image_is_not_converted_by_service(self):
        png = b"\x89PNG\r\n\x1a\n" + b"fake image data"
        status, _, job_id = self.submit(png)
        self.assertEqual(status, 202)
        self.wait_state(job_id, "spooled")
        self.assertEqual(self.calls[0], (self.config["printer"], ".png", png))

    def test_engine_error_is_reported_without_retry(self):
        def fail(*_):
            raise RuntimeError("Driver rejected job.")
        self.manager.printer = fail
        status, _, job_id = self.submit(service.test_page_pdf())
        self.assertEqual(status, 202)
        job = self.wait_state(job_id, "failed")
        self.assertIn("Driver rejected", job["detail"])
        self.assertIn("Check Windows queue", job["detail"])
        self.manager.tasks.join()
        self.assertEqual(list(self.manager.spool.iterdir()), [])

    def test_reject_queue_when_stopping(self):
        self.manager.accepting = False
        status, result, _ = self.submit(service.test_page_pdf())
        self.assertEqual(status, 429)
        self.assertFalse(result["accepted"])

    def test_persistent_receipts_do_not_reprint_after_restart(self):
        # Simulate a receipt left in 'printing' by a power failure.
        receipt = secrets.token_hex(16)
        now = time.time()
        with self.manager.lock:
            self.manager.db.execute("INSERT INTO jobs VALUES(?,?,?,?,?,?,?)",
                                    (receipt, "printing", now, now, 12, "pdf", ""))
            self.manager.db.commit()
        other = service.PrintQueue(self.root, self.config, lambda *_: self.fail("Do not replay jobs"))
        try:
            self.assertEqual(other.get(receipt)["state"], "interrupted")
            self.assertEqual(other.reserve(receipt, 12)["state"], "interrupted")
        finally:
            other.shutdown()
            other.close()

    def test_printer_command_fixed_and_safe(self):
        path = self.manager.spool / (secrets.token_hex(16) + ".pdf")
        args = service.print_command(self.config, path)
        self.assertEqual(args[1:5], ["-silent", "-print-to", self.config["printer"], "-print-settings"])
        self.assertIn("fit", args[5])
        self.assertIn("color", args[5])
        self.assertIn("paper=A4", args[5])
        self.assertIn("1x", args[5])
        self.assertEqual(args[-1], str(path.resolve()))

    def test_private_ip_and_explicit_http_consent(self):
        self.assertTrue(service.private_ipv4("192.168.1.5"))
        self.assertFalse(service.private_ipv4("8.8.8.8"))
        self.assertFalse(service.private_ipv4("0.0.0.0"))
        self.assertFalse(service.private_ipv4("172.32.0.1"))
        self.assertFalse(service.private_ipv4("example.com"))
        Path(self.config["engine"]).touch()
        config = {**self.config, "host": "192.168.1.5", "port": 8765}
        with self.assertRaisesRegex(ValueError, "unencrypted"):
            service.validate_config(config)
        self.assertEqual(service.validate_config({**config, "allow_lan_http": True})["port"], 8765)


if __name__ == "__main__":
    unittest.main()
