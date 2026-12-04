# Contributing

Contributions for new countries, financial institutes, normalizers, or converters are welcome.

## Folder Convention

Each financial institute lives under `Institutions/<Country>/<Institution>`:

```
Institutions/<Country>/<Institution>/
├── manifest.json         # Financial institute login URL & tab match regex
├── normalize.mjs         # detect(data) & normalize(data) -> neutral rows
├── fixture.json          # Synthetic, anonymized export sample for tests
├── DOM/                  # DevTools Console scripts (only if applicable)
├── CDP/                  # Playwright CDP scripts (only if applicable)
├── diagram/              # Optional: <name>-flow.{excalidraw,svg} for complex flows
└── README.md             # Endpoints, auth, gotchas, and recovery notes
```

## How to Add a New Financial Institute

1. **Create `manifest.json`**
   ```json
   {
     "url": "https://example-bank.com",
     "match": "example-bank\\.com"
   }
   ```
   > `match` is a regex passed to `new RegExp(match, "i")`, so escape literal dots as `\\.` inside JSON.

2. **Add an Exporter (`DOM` or `CDP`)**
   - Prefer `DOM` (standalone DevTools Console JS) when data is available via same-origin cookies or readable `sessionStorage`/`localStorage` tokens.
   - Use `CDP` (Playwright via `src/cdp/connect.mjs`) when the site requires cross-domain SSO, `HttpOnly` cookies, or server-rendered iframes.
   - Keep `DOM` string literals under ~70 characters per line so terminal copy-paste into DevTools Console does not break strings.

3. **Add `normalize.mjs`**
   Export two functions:
   - `detect(data)`: returns `true` only for this institution's raw JSON shape.
   - `normalize(data)`: returns an array of neutral objects:
     ```json
     {
       "date": "YYYY-MM-DD",
       "account": "Account Name or ID",
       "accountType": "CASH | CREDIT_CARD | BROKERAGE | ...",
       "payee": "Merchant or Payee",
       "description": "Full memo",
       "amount": -14.50,
       "currency": "CAD",
       "activityType": "BUY | SELL | DIVIDEND | DEPOSIT | WITHDRAWAL | TRANSFER_IN | TRANSFER_OUT | INTEREST | FEE | CREDIT",
       "symbol": "",
       "quantity": "",
       "unitPrice": "",
       "fee": 0,
       "status": "POSTED | PENDING",
       "category": ""
     }
     ```
   - Never touch `converters` for institution-specific logic.

4. **Add a Synthetic `fixture.json`**
   - Create `Institutions/<Country>/<Institution>/fixture.json` using fake merchants, dates, amounts, and IDs (never real personal data).
   - `tests/converters.test.mjs` automatically discovers every `fixture.json` and tests all converters against it.

5. **Document & Register**
   - Add `Institutions/<Country>/<Institution>/README.md` with auth, endpoints, gotchas, and recovery notes.
   - Add the institution to root `README.md` and `config/banks.example.json`.

## What to Test Before Opening a PR

1. **Syntax & lint checks:**
   ```sh
   npm run check
   ```
2. **Converter & fixture tests (must pass with your new `fixture.json`):**
   ```sh
   npm test
   ```
3. **Verify normalizer & `--split` output locally:**
   ```sh
   node src/normalize.mjs Institutions/<Country>/<Institution>/fixture.json
   node converters/wealthfolio.mjs Institutions/<Country>/<Institution>/fixture.json --split /tmp/obe-test
   ```
4. **Verify zero PII or secrets:** Double-check that no account numbers, member/policy IDs, cookies, tokens, or real statements are included in any file.
