# RBC (Canada)

Exports RBC deposit (chequing/savings) and credit card accounts into `rbc-all-export.json`.


## Usage

Log into `https://www.rbcroyalbank.com` and run [`DOM/rbc-export.js`](./DOM/rbc-export.js) (see [root README](../../../README.md#running-dom-scripts)).

## How the Flow Works

1. **Session cookie auth:** Uses `credentials: "include"` against `https://www1.royalbank.com/sgw5/digital/`.
2. **Account discovery:** Calls `GET product-summary-presentation-service-v3/v3/accountListSummary?timestamp=...` to get `product.productCategory` and `encryptedAccountNumber`.
3. **Branch by account type:**
   - **Deposit (`deposit`):** Calls `transaction-presentation-service-v3-dbb/v3/transactions/pda/account/{enc}?intervalType=DAY&intervalValue=730&type=ALL&txType=pda&useColtOnly=response` (2-year window).
   - **Credit card (`credit`):** Calls both `cc/posted/account/{enc}` and `cc/authorized/account/{enc}`.

## Learnings & Gotchas

- **Encrypted account numbers:** Transaction endpoints reject masked/plain account numbers; always pass `encodeURIComponent(a.encryptedAccountNumber)`.
- **RBC Direct Investing is separate:** Investment/GIC holdings live on the RBC Direct Investing site rather than `/sgw5/digital/`.

## Bank-Specific Recovery Notes

If RBC bumps `/sgw5/digital/...-v3` to `v4` or changes query params, attach via [`src/cdp/README.md`](../../../src/cdp/README.md), log `request.url()` on Account Summary/Transactions, and update `DOM/rbc-export.js` (or add `CDP` to automate Direct Investing).
