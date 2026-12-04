# PC Financial (Canada)

Exports PC Mastercard account details, pending authorizations, and complete lifetime posted transactions into `pcfinancial-export.json`.


## Usage

Log into `https://secure.pcfinancial.ca`, open your Mastercard account, and run [`DOM/mastercard.js`](./DOM/mastercard.js) (see [root README](../../../README.md#running-dom-scripts)).

## How the Flow Works

1. **Session storage tokens:** Reads `CREDENTIALS` from `sessionStorage` (`access_token`, `x_pcf_csrf_token`, and JWT `pcfcustid` -> `MCID` header) plus `UVCRLID` -> `uservice-correlation-id`.
2. **Account ID discovery:** Matches `s1d-[a-f0-9]+` in `location.href` or falls back to `performance.getEntriesByType("resource")`.
3. **Per-request headers:** Generates a fresh `crypto.randomUUID()` for `x-nonce`, `uservice-message-id`, and `uservice-traceability-id` on every call with `credentials: "include"`.
4. **Endpoints & pagination:** Calls `/details`, `/authorized-transactions`, and `/posted-transactions?offset={n}&limit=100...` passing `freezeMarker` from page 0 whenever `offset > 0`.

## Learnings & Gotchas

- **Single-use `x-nonce` (`400 invalid_verifier`):** Reusing `x-nonce` fails with `"A verifier has already been set."`. Always generate a new UUID per request.
- **Cookies required (`500 RF-ErrorCode103`):** Calling `app.pcfinancial.ca` with `credentials: "omit"` triggers an Apigee fault.
- **`freezeMarker` pagination (`400 VAL_004`):** Any request with `offset > 0` requires `freezeMarker` from page 0.
- **API vs. CSV:** `/posted-transactions` returns full lifetime history since `dateOpened` (using UTC `transactionTimestamp`), whereas web CSV exports truncated earlier rows.

## Bank-Specific Recovery Notes

If Apigee headers or Akamai rules change, attach via [`src/cdp/README.md`](../../../src/cdp/README.md), hook XHR headers on the Transactions tab, and update `makeHeaders()` in `DOM/mastercard.js` (or intercept responses in `CDP`).
