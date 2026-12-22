# Signarama Office Print Service — v1.0

A central Windows print helper for the CoreBridge Design and Production boards. The current Print action sends original PDF/image bytes to a paired service; it does not render PDF pages in Chrome. One Windows PC, one physical office printer. Other staff use their existing Tampermonkey boards.

## 1. Prepare the host PC

1. Choose an always-on Windows PC where the office printer is already installed and printing correctly. Use a wired connection if possible. Reserve this PC's LAN IPv4 address in your router/DHCP configuration so it stays stable. Check with IT before using another subnet.
2. Install [Python 3.10 or newer for Windows](https://www.python.org/downloads/windows/) including the Python launcher or PATH, and the latest stable [SumatraPDF](https://www.sumatrapdfreader.org/download-free-pdf-viewer) (a current version supporting the documented CLI options). Use official downloads only.
3. Extract this folder to a permanent location, e.g. `C:\Signarama\OfficePrint`. Double-click **Start Office Print.cmd**. No additional Python packages are needed for the launcher. Optional: run **Build Office Print EXE.cmd** on Windows to create `dist\Signarama Office Print.exe` using PyInstaller; the EXE is standalone apart from the installed SumatraPDF print engine. The supplied ZIP is a source/launcher package, not a precompiled or signed EXE.
4. Choose the **Listen address** matching the host PC's private IPv4 (not 127.0.0.1 for staff access; find it with `ipconfig` if not listed). Default port: **8765**. Choose the actual printer from the Windows printer list or type its exact installed name. Browse to SumatraPDF.exe if not detected. Set the printer driver's default paper to A4, colour, and appropriate paper tray.
5. For encrypted network transport, provide a PEM certificate (with the IP address in the certificate's Subject Alternative Name) and corresponding PEM private key, with its issuing CA already trusted by staff PCs. Otherwise, on a **trusted, isolated office LAN only**, explicitly enable unencrypted HTTP. HTTP sends proofs and the access key in plaintext on the LAN; never use it across public Wi-Fi, the Internet, or untrusted networks. Do not disable TLS validation or port-forward the service.
6. Select **Start service automatically at Windows login** if desired. This installs a per-user Startup launcher when the service starts; the Windows account must be logged in, and the PC must stay awake. It is not a Windows background service that works before logon. On close, choose to minimise/keep running, or finish queued jobs and stop.
7. Click **Start service**, then **Test page**. Confirm the physical A4 colour test page prints. The service reports "SPOOLED" after the print engine successfully hands it to the Windows print pipeline, not after paper exits the printer.

### Firewall

For remote staff clients, permit only the selected private NIC/port on the Private or Domain network profile; limit remote IPs to LocalSubnet. If the Windows Firewall prompt does not create an appropriate scoped rule, open an elevated PowerShell window in this folder and run the supplied script with the **actual** host IP (example below is illustrative):

```powershell
& ".\Enable LAN Firewall.ps1" -HostAddress 192.168.1.25 -Port 8765
```

If your office is on a different trusted subnet, ask IT for the appropriate restricted firewall rule. Do not open the port on Public networks. Remove the rule in Windows Defender Firewall if discontinuing the application.

## 2. Pair the boards

1. Update/check out TamperScript branch `features-2026-12-22` and use the branch's updated Design and Production Board scripts, including `UI/UIContainer_Design2.js` and `Styles/Styles_DesignBoard.css`. The _Work launchers use existing local checkout paths; do not use a main-branch script expecting to load the feature code. TamperScript version bumps: Design 2.7121, Production 2.8281.
2. On the host, click **Copy pairing code**. Treat this like a password: give it privately to authorised staff only. The code contains the host URL and a generated random 256-bit access key. If the key is disclosed, stop the app, regenerate it, restart and re-pair.
3. On each staff PC, open a board and Tampermonkey's menu, select **Office Print Service — Pair / disable**, paste the code and confirm. Pair the Design and Production scripts separately (each has its own private userscript settings). The key is never stored in the CoreBridge page or committed to the repository.
4. In Tampermonkey, grant ONLY the host's IP network access. If the browser requires an explicit allowlist entry, add the actual IP in the script's user domain whitelist or add an `@connect 192.168.x.x` metadata line (replace with actual host IP). Do not select "Always allow all domains". This feature intentionally does not request a wildcard network permission. On managed Chrome, local network access may require IT approval.
5. Click **Office Print Service — Test connection** from the Tampermonkey menu. It should report the selected printer. Repeat for the other board.

## 3. Normal workflow

- Short-click the proof icon to view the proof (unchanged).
- Hold the proof icon for one second; select **Print** to send the original proof via the office service.
- A receipt appears on the board and in the central app's history. **Browser Print** is also in the ring when paired.
- The service serialises jobs, uses the installed SumatraPDF engine with fit-to-printable-area, A4, colour, single-sided, one copy, and default automatic page rotation. The actual printer driver may override settings. Landscape artwork is rotated to fit the configured A4 paper; the browser's explicit 8 mm margin is not used in the central path. Verify output once with representative portrait/landscape and multi-page proofs.
- The original PDF remains intact until the native print engine processes it — no 300 DPI canvas conversion in Chrome.
- If the host is unreachable or explicitly rejects without accepting a job, the old browser path runs. If a POST's acceptance is uncertain (e.g. a connection is lost mid-response), no automatic second print is attempted; check the receipt in the app/Windows queue before using Browser Print. A successful spool submission does not guarantee physical printing (paper, toner, printer offline).

## Security and storage

The service binds to one private IPv4 address, authenticates every request using the host-generated pairing key, and accepts only supported PDF/image signatures with bounded uploads (50 MiB each, 20 active/pending uploads and jobs, 256 MiB total). It exposes only print submission/receipt endpoints, not the admin GUI, local file browsing, shell execution, or remote printer selection. Requests do not include CoreBridge cookies or credentials. No wildcard CORS is enabled. A user holding the pairing key is authorised to submit proof files; rotate it when staff leave and keep SumatraPDF updated.

Proofs are transient spool files under the current account's `%LOCALAPPDATA%\SignaramaOfficePrint\spool` and are deleted after print-engine exit. A crash may leave a local proof until next service launch. The local receipt DB stores non-artwork metadata; terminal receipts older than 7 days are pruned on service startup. Interrupted jobs are not replayed automatically. Keep the host on a trusted Windows account with normal user-directory access controls. The app does not modify order data in CoreBridge. Optional TLS uses a CA-trusted certificate; HTTP requires a deliberate opt-in.

## Validation and limits

Run on host:

```cmd
py -3 -m unittest -v test_office_print_service.py
```

Tests use a fake print engine and real loopback HTTP. They verify auth, original-byte delivery, deduplication, bounded uploads, supported types, persistent receipts, failed print reporting, safe command arguments and cleanup. The board JS tests cover configuration validation, original proof transfer, offline/rejected fallback and ambiguous responses.

Native Windows GUI, real printer driver, Tampermonkey permission prompts and physical output must still be tested on the office PC. Speed depends on file download, network, native PDF renderer and printer; no benchmark has yet been performed on your printer.

Official engine documentation: [SumatraPDF CLI print options](https://www.sumatrapdfreader.org/docs/Command-line-arguments). [Tampermonkey network permissions](https://www.tampermonkey.net/documentation.php?q=connect).
