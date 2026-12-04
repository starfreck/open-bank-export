# 🏦 Open Bank Export

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node >= 20](https://img.shields.io/badge/node-%3E%3D20-brightgreen.svg)](https://nodejs.org)
[![100% Local](https://img.shields.io/badge/privacy-100%25%20local-success.svg)](#%EF%B8%8F-safety--stability)

**Export clean, structured JSON directly from your logged-in banking and brokerage sessions.**  
No third-party aggregators, no PDF/OCR parsing, and no stored credentials.

[Supported Institutions](#-supported-institutions) · [Quick Start](#-quick-start) · [Converters](#-converters--deduplication) · [Architecture](#-architecture--recovery) · [Contributing](#-contributing--license)

---

## 💡 Why This Exists

Nobody has time to log into bank websites one by one, download CSVs account by account, and fix messy spreadsheets just to track their own money. Banks make getting your own data ridiculously hard: they cut off how far back CSV exports go, every bank uses a different broken layout, and PDF statements fall apart on multi-line descriptions. Worse, most banks lock everyday customers out of APIs, forcing you to hand over your financial patterns and spending habits to middleman apps and pay them every month just to read back your own transactions.

**Open Bank Export** skips the middleman. Small local scripts (`DOM` DevTools snippets and `CDP` Playwright automations) pull exact JSON straight from your browser session, and optional converters turn that JSON into clean files for [Wealthfolio](https://wealthfolio.app), [Sure](https://sure.am), [Actual Budget](https://actualbudget.org), [Firefly III](https://www.firefly-iii.org), or [Beancount](https://beancount.github.io).

## ✨ Features

- 🔒 **Zero Credentials Stored:** Runs strictly in your own local browser session after you log in and pass 2FA.
- 📦 **Lossless Raw JSON First:** Saves complete API/account exports (transactions, balances, positions, fees, metadata) before converting.
- 🧩 **Plugin Architecture:** Drop new institutions under `Institutions/<Country>/<Institution>` without touching core runners.
- 🗂️ **Organized Output:** Saves every run into a timestamped folder with zero Save As popups and optional conversion per `<Country>/<Bank>`.

---

## ⚠️ Safety & Stability

> ⚠️ **Use at Your Own Risk:** Never blindly paste code into a logged-in banking session. Read and verify every script before running it. Everything runs locally with zero stored credentials, and the author(s) are not responsible for any losses or account actions.
>
> 🔧 **Stability Notice:** `DOM` scripts rely on undocumented internal bank APIs and `CDP` scripts rely on financial institute UI flows. Either can break anytime a bank updates its site (see [Recovery](#-recovery)).

---

## 🌐 Supported Institutions

| Country | Institution | Mode | Supported Scope | Docs |
|---|---|---|---|---|
| Canada | Scotiabank | `DOM` | Deposit, Credit Card, Savings, Registered Accounts | [Scotiabank](./Institutions/Canada/Scotiabank/README.md) |
| Canada | RBC | `DOM` | Deposit, Credit Card *(Direct Investing separate)* | [RBC](./Institutions/Canada/RBC/README.md) |
| Canada | Wealthsimple | `DOM` | Cash, Credit Card | [Wealthsimple](./Institutions/Canada/Wealthsimple/README.md) |
| Canada | PC Financial | `DOM` | Credit Card | [PC Financial](./Institutions/Canada/PC-Financial/README.md) |
| Canada | Manulife | `CDP` | Group Retirement | [Manulife](./Institutions/Canada/Manulife/README.md) |
| Canada | Questrade | `DOM` | Self-Directed Brokerage | [Questrade](./Institutions/Canada/Questrade/README.md) |

---

## ⚡ Quick Start

### 1. Install
- **Single `DOM` script only:** Just a Chromium browser (Chrome, Brave, Edge). No install needed.
- **Launcher, `CDP` scripts, and converters:** Requires **Node.js `>= 20`** (plus **Python `>= 3.9`** for `beancount.py`).

```sh
git clone https://github.com/starfreck/open-bank-export.git
cd open-bank-export
npm install
```

<details>
<summary>OS-specific prerequisites & browser paths (macOS / Linux / Windows)</summary>

**macOS**
```sh
brew install node python git
```

**Linux** (install `nodejs >= 20`, `python3`, and `git` via your package manager or `nvm`; for Flatpak/Snap browsers, see [`src/cdp/README.md`](./src/cdp/README.md))
```sh
which google-chrome brave-browser chromium || flatpak list || snap list
BROWSER_BIN=/path/to/browser npm start
```

**Windows (PowerShell)** (restart terminal after `winget` so `PATH` reloads; default Chrome, Brave, and Edge paths are auto-detected)
```powershell
winget install OpenJS.NodeJS.LTS Python.Python.3.12 Git.Git
$env:BROWSER_BIN="C:\path\to\browser.exe"; npm start
```

</details>

### 2. Run All Configured Banks (`npm start`)
Copy [`config/banks.example.json`](./config/banks.example.json) to `config/banks.json` (gitignored), keep the banks you want, and run:

```sh
npm start
# Optional flags:
# npm start -- --close          # close tabs whose export succeeded (keep failed tabs open)
# npm start -- --clean          # clear session cookies + close exported tabs
# npm start -- --wipe-profile   # close browser + delete ~/.open-bank-export-browser after run
# npm run clean                 # delete ~/.open-bank-export-browser anytime
```

The launcher opens your Chromium browser over CDP, opens a tab per bank, waits for you to log in (plus 2FA) and press `ENTER`, exports all JSONs silently, and prompts you to optionally convert to one or all target formats:

```text
~/Downloads/open-bank-export-YYYY-MM-DD-HH-MM-SS
├── rawjson
│   └── *.json
├── wealthfolio
│   └── <Country>/<Bank>/<Bank>-<AccountType>-<Account>.csv
└── beancount
    └── <Country>/<Bank>/<export>.beancount
```

### 3. Run a Single Bank Manually
- **`DOM`:** Log into the financial institute, open DevTools Console (`Cmd+Option+J` on macOS, `Ctrl+Shift+J` on Windows/Linux), and paste `Institutions/<Country>/<Bank>/DOM/*.js`.
- **`CDP`:** Launch Chromium with `--remote-debugging-port=9222` ([`src/cdp/README.md`](./src/cdp/README.md)), log in, and run e.g. `npm run manulife`.

---

## 🔄 Converters & Deduplication

Run converters directly on any exported JSON file (see [`converters/README.md`](./converters/README.md) for all flags):

```sh
# Split a multi-account export into <Bank>-<AccountType>-<Account>.csv files
node converters/wealthfolio.mjs ~/Downloads/wealthsimple-all-export.json --split ./out
```

Supports **Wealthfolio**, **Sure** (`sure.am`), **Actual Budget**, **Firefly III**, and **Beancount**.

> 🔁 **Duplicate Import Warning:** Exporters pull your full available history and `open-bank-export` is stateless. Re-importing full CSV or `.beancount` exports into existing accounts can create duplicates because plain CSV/text formats lack unique bank transaction IDs:
> - **AI / MCP imports:** Feed the **raw JSON** (from `rawjson`) instead of CSVs when importing via an AI agent or MCP tool. Raw JSON preserves full merchant details, balances, positions, fees, and account types that standard CSV columns drop.
> - **Wealthfolio:** Use the Wealthfolio MCP/API to check existing activities before inserting, or trim CSV rows to new dates.
> - **Sure (`sure.am`):** Trim CSV rows to non-overlapping dates when updating an existing account.
> - **Actual Budget:** Use `@actual-app/api` (`imported_id`) or OFX/QIF imports instead of plain CSV.
> - **Firefly III:** Enable "Skip duplicates" in Data Importer or push via the Firefly API with `external_id` (same-day identical charges without `external_id` can still collide).
> - **Beancount:** Pipe through `beancount-ingest` (`bean-extract`) against your existing ledger instead of appending raw `.beancount` output directly.

---

## 🏗️ Architecture & Recovery

![System & Recovery Architecture](./docs/architecture.svg)

Editable source: [docs/architecture.excalidraw](./docs/architecture.excalidraw)

### 🛠️ Recovery
When a financial institute changes its API or UI:
1. Launch your browser with CDP enabled ([`src/cdp/README.md`](./src/cdp/README.md)) and attach [`src/cdp/connect.mjs`](./src/cdp/connect.mjs) to inspect `page.on("request")` and `page.frames()`.
2. Patch `DOM` if the financial institute still exposes JSON APIs via cookies/storage, or add/update `CDP` if it uses cross-domain SSO, `HttpOnly` cookies, or iframes.

---

## 🤝 Contributing & License

- [CONTRIBUTING.md](./CONTRIBUTING.md) for adding new institutions, normalizers, and converters.
- Verify changes with `npm run check && npm test`.
- [MIT License](./LICENSE).
