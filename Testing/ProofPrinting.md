# One-click proof printing (light board)

Normal proof click: open proof as before. Hold the proof for 1 second, then
select the printer icon. The board prepares each proof page in a hidden
same-origin HTML print frame, fitted to A4 portrait/landscape at 300 DPI, and
calls Chrome printing once. The page stays on the board; no popup is needed.

Chrome itself normally opens its print dialog. For zero further clicks,
configure Chrome 144+ with its supported **SilentPrintingEnabled** policy
and set the workstation's default printer preferences to A4 and colour
(one copy, preferred duplex setting). This is a browser-wide setting, not
a per-site Tampermonkey permission: all Chrome print requests use the
default printer/options automatically when enabled. If Save as PDF is the
default destination, files are saved instead of sent to a printer.

Windows managed Chrome policy:
https://chromeenterprise.google/policies/silent-printing-enabled/

The policy registry key is Software\Policies\Google\Chrome, DWORD
SilentPrintingEnabled = 1. Set it using your company's IT/device-management
process, or for the current Windows user run this in Command Prompt:

    reg add "HKCU\Software\Policies\Google\Chrome" /v SilentPrintingEnabled /t REG_DWORD /d 1 /f

Open chrome://policy, reload policies, and check that SilentPrintingEnabled
is present and enabled. Test a non-sensitive example first. To remove this
user policy, use the IT process or:

    reg delete "HKCU\Software\Policies\Google\Chrome" /v SilentPrintingEnabled /f

Do not change managed policy without your organisation's authorization.
The userscript cannot set driver colour settings, choose the device, bypass
the print dialog independently, or verify physical printing.

## Updates

Refresh the appropriate Design/Production launcher so its new cached
PDF renderer and Poppins resources are loaded. The Work launchers expect
a local repository checkout; remote launchers follow the existing main
branch URL convention (use the feature branch files during feature testing).
