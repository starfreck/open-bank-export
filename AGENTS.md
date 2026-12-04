# AGENTS.md

Instructions for AI coding agents working in `open-bank-export`.

## Overview

`open-bank-export` extracts raw, lossless JSON from financial institutes using local browser `DOM` scripts and Playwright `CDP` automations, normalizes exports per institution, and converts them to CSV or Beancount.

## Key Paths

- `config/banks.example.json`: Launcher list (`country`, `bank`, `method`). Personal overrides go in gitignored `config/banks.json`.
- `src/start.mjs`: Launches/attaches Chromium CDP (`:9222`), opens financial institute tabs, waits for login/2FA, and runs `DOM` or `CDP` scripts.
- `src/cdp/connect.mjs`: Shared `connectChromium()` helper for Playwright CDP.
- `src/normalize.mjs`: Plugin loader + CLI (`node src/normalize.mjs [--bank <Country>/<Institution>] <raw.json>`).
- `Institutions/<Country>/<Institution>/`:
  - `manifest.json`: `{ "url", "match" }`
  - `normalize.mjs`: `detect(data)` + `normalize(data)` returning neutral transaction objects
  - `fixture.json`: Synthetic, anonymized export sample for `npm test`
  - `DOM` or `CDP`: Exporter scripts (only create the folder that applies)
  - `README.md`: Endpoints, auth, gotchas, and recovery notes
- `converters`: Bank-agnostic formatters (`wealthfolio.mjs`, `sure-am.mjs`, `actual-budget.mjs`, `firefly-iii.mjs`, `beancount.py`) supporting `--split <dir>` and `--account <filter>`.
- `tests/converters.test.mjs`: Auto-discovers and tests every `Institutions/*/*/fixture.json`.

## Agent Workflows

### 1. Convert or Normalize Local Exports
```sh
node src/normalize.mjs <raw.json> --bank Canada/Wealthsimple
node converters/wealthfolio.mjs <raw.json> --split ./out
node converters/actual-budget.mjs <raw.json> --account CREDIT_CARD -o card.csv
python3 converters/beancount.py <raw.json> -o ledger.beancount
```

### 2. Fix a Broken Exporter via CDP
1. Ask the user to launch Chromium with `--remote-debugging-port=9222` (see `src/cdp/README.md`) and log in.
2. Attach with `connectChromium()` from `src/cdp/connect.mjs`.
3. Inspect `page.on("request")`, `page.frames()`, `sessionStorage`, or `performance.getEntriesByType("resource")`.
4. Prefer updating `DOM` if JSON APIs are reachable via cookies or storage tokens; use `CDP` for cross-domain SSO, `HttpOnly` cookies, or server-rendered iframes.

### 3. Add a New Institution
1. Create `Institutions/<Country>/<Institution>/manifest.json`, `normalize.mjs`, `DOM` or `CDP`, and `README.md`.
2. Add a synthetic `fixture.json` in `Institutions/<Country>/<Institution>/fixture.json` (auto-tested by `tests/converters.test.mjs`).
3. Add the institution to `README.md` and `config/banks.example.json`.

## Rules

- **Zero PII or secrets:** Never commit account numbers, member/policy IDs, tokens, cookies, real balances, or exported `.json`/`.csv` files.
- **Keep `DOM` paste-safe:** Keep string literals under ~70 characters per line so terminal copy-paste into DevTools Console does not break strings.
- **Keep `converters` bank-agnostic:** Put all institution-specific parsing in `Institutions/<Country>/<Institution>/normalize.mjs`.
- **Prefer raw JSON for AI/MCP imports:** When importing via an AI agent or MCP tool, read the raw JSON export (`rawjson/`) instead of converted CSVs so full merchant, fee, balance, and position metadata is preserved for richer entries. Use human-readable UI labels (e.g. `Direct deposit`, `Bill payment`, `Pre-authorized debit`, `Interac e-Transfer`) instead of internal backend codes like `AFT`.
- **Avoid duplicate imports:** `open-bank-export` is stateless and exports full history; plain CSV/`.beancount` outputs lack unique bank transaction IDs. When automating imports into an existing account, read existing records first via MCP/API (e.g. Wealthfolio MCP `search_activities`, Actual `@actual-app/api` `imported_id`, Firefly `external_id`) or use `beancount-ingest` / non-overlapping date slices.
- **Verify before finishing:** Run `npm run check && npm test`.
