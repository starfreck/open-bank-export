# Scotiabank (Canada)

Exports Scotiabank personal banking, credit card, and savings/registered accounts into `scotia-all-export.json`.


## Usage

Log into `https://secure.scotiabank.com` and run [`DOM/scotia-export.js`](./DOM/scotia-export.js) (see [root README](../../../README.md#running-dom-scripts)).

## How the Flow Works

1. **Session cookie auth:** Uses `credentials: "include"` on `secure.scotiabank.com` (no extra tokens or headers required).
2. **Account discovery:** Calls `GET /my-accounts/api/summary?isAccountSummaryPage=true` to list `products[]`, internal `key`s, `productCategory`, and `primaryBalances`.
3. **Cursor pagination:** Calls `GET /my-accounts/api/transactions/transaction-history/{key}?accountType={cat}&fromDate=2018-01-01&sortBy=date&orderSequence=D` and loops while `nextCursorKey` is present.
4. **Package wrapper child expansion:** Package wrapper accounts (`DAYTODAY`) return `HTTP 400` on `transaction-history`. The script catches that `400`, calls `GET /my-accounts/api/deposit-accounts/{key}`, and pulls `transaction-history` for every item in `data.associatedAccounts` (underlying deposit/savings accounts).

## Bank-Specific Recovery Notes

If Scotiabank changes `/my-accounts/api/...` paths or headers, attach via [`src/cdp/README.md`](../../../src/cdp/README.md), watch `page.on("request")` while opening Account Details, and update `DOM/scotia-export.js` (or add `CDP` if it moves to SSR/iframes).
