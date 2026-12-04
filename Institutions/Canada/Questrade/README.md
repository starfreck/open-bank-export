# Questrade (Canada)

Exports Questrade brokerage accounts, balances, positions, and transactions into `questrade-export.json` from either `myportal.questrade.com` or `my.questrade.com`.


## Usage

Log into `https://myportal.questrade.com/investing/summary/` (or `https://my.questrade.com`) and run [`DOM/questrade-export.js`](./DOM/questrade-export.js) (see [root README](../../../README.md#running-dom-scripts)).

## How the Flow Works

- **On `myportal.questrade.com`:**
  1. Collects all `oidc.user:*` `access_token`s from `sessionStorage`.
  2. Scans tokens until `api.questrade.com` returns `200 OK` and caches `lastOk`.
  3. Fetches `v5/brokerage-accounts`, `v5/brokerage-accounts-balances`, `v1/positions`, and paginates `v3/brokerage-accounts-transactions` (`limit=100`).
- **On `my.questrade.com` (legacy):**
  - Calls `POST /clients/api/Activity` with `{"fromDate":"01/01/2018","toDate":"DD/MM/YYYY","userID":""}` using session cookies.

## Learnings & Gotchas

- **16 micro-frontend OIDC tokens:** `myportal.questrade.com` stores ~16 separate `oidc.user:...` tokens in `sessionStorage` with different scopes. Using the wrong token gives `401` on `v1/positions` or `403` on `v3/brokerage-accounts-transactions`; scanning avoids hardcoding client IDs.
- **CORS across subdomains:** Calling `my.questrade.com/clients/api/Activity` or `api01.iq.questrade.com` from `myportal.questrade.com` is blocked by CORS. `https://api.questrade.com/` works directly from `myportal.questrade.com`.
- **FX format difference:** `v3/brokerage-accounts-transactions` combines FX into 1 row (`FX conversion`), whereas legacy `/clients/api/Activity` splits it into 2 `FXT` legs.

## Bank-Specific Recovery Notes

If Questrade changes `api.questrade.com` versions or OIDC storage, attach via [`src/cdp/README.md`](../../../src/cdp/README.md), log `api.questrade.com` requests across Summary/Positions/Activity, and update `DOM/questrade-export.js` (or add `CDP` if tokens move out of `sessionStorage`).
