# Chromium CDP Setup (macOS, Linux, Windows)

Use [`connect.mjs`](./connect.mjs) when a bank blocks `DOM` Console scripts (e.g., Manulife cross-domain SSO + JSP iframes) or when debugging a broken `DOM` script.

## 1. Launch Your Browser with CDP Enabled

Fully quit all existing browser windows first, then launch with `--remote-debugging-port=9222`.

> **Tip (Chrome/Chromium 136+):** Recent Chromium versions may ignore `--remote-debugging-port` on the default user profile directory. If `http://127.0.0.1:9222/json/version` does not respond, add `--user-data-dir="<custom-cdp-dir>"` and log in once.

### macOS
```sh
# Google Chrome
open -a "Google Chrome" --args --remote-debugging-port=9222

# Brave Browser
open -a "Brave Browser" --args --remote-debugging-port=9222
```

### Linux (Direct, Flatpak, or Snap)
Find your browser executable/package first based on how you installed it:
```sh
which google-chrome chromium chromium-browser brave-browser
flatpak list --app | grep -iE 'chrome|brave|chromium'
snap list | grep -iE 'chrome|brave|chromium'
```
Then launch using the matching command:
```sh
# Direct package (.deb / .rpm / binary)
google-chrome --remote-debugging-port=9222
# or: brave-browser --remote-debugging-port=9222

# Flatpak
flatpak run com.google.Chrome --remote-debugging-port=9222
# or: flatpak run com.brave.Browser --remote-debugging-port=9222

# Snap
snap run chromium --remote-debugging-port=9222
# or: snap run brave --remote-debugging-port=9222
```

### Windows (PowerShell / CMD)
Check your installation path (64-bit vs 32-bit `Program Files (x86)` or `%LOCALAPPDATA%`):
```powershell
# Google Chrome
& "C:\Program Files\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222

# Brave Browser
& "C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe" --remote-debugging-port=9222
```

## 2. Verify CDP Connection
Open `http://127.0.0.1:9222/json/version` (or run `curl -s http://127.0.0.1:9222/json/version`). If it returns JSON, Playwright can attach via `connectChromium()`.
