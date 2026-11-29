# DNS site blocking

## Best option: family-filtering DNS
Set these DNS servers on your router (covers every device) or on each device.
They block adult sites automatically and stay up to date.

| Service | IPv4 DNS servers |
|---|---|
| Cloudflare for Families | `1.1.1.3`, `1.0.0.3` |
| CleanBrowsing Adult Filter | `185.228.168.10`, `185.228.169.11` |
| OpenDNS FamilyShield | `208.67.222.123`, `208.67.220.123` |

## Extra: blocklist-adult.hosts
A hand-made list of major adult sites in hosts format.

- **Windows:** add the lines to `C:\Windows\System32\drivers\etc\hosts` (open Notepad as administrator).
- **macOS / Linux:** add the lines to `/etc/hosts` with `sudo`.
- **Pi-hole / AdGuard Home:** add the raw GitHub URL of this file as a blocklist.

Tip: turn off "Secure DNS / DNS over HTTPS" in your browser, or set it to the
same family DNS, otherwise the browser can skip your DNS settings.
