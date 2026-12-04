# Converters (Optional)

`open-bank-export` outputs **raw, lossless JSON** directly from each institution's API or DOM. These optional converters transform any exported JSON (Scotiabank, RBC, Wealthsimple, PC Financial, Manulife, or Questrade) into ready-to-import formats.

## Available Converters

| Converter | Target App / Format | Command |
|---|---|---|
| [`wealthfolio.mjs`](./wealthfolio.mjs) | Wealthfolio CSV (`date,symbol,instrumentType,quantity,activityType,unitPrice,currency,fee,tax,amount,fxRate,subtype,notes`) | `node converters/wealthfolio.mjs ~/Downloads/wealthsimple-all-export.json -o out.csv` |
| [`sure-am.mjs`](./sure-am.mjs) | Sure (`sure.am`) CSV (`Date,Name,Amount,Currency,Category,Notes`) | `node converters/sure-am.mjs ~/Downloads/pcfinancial-export.json -o out.csv` |
| [`actual-budget.mjs`](./actual-budget.mjs) | Actual Budget CSV (`Date,Payee,Notes,Amount,Category`) | `node converters/actual-budget.mjs ~/Downloads/pcfinancial-export.json -o out.csv` |
| [`firefly-iii.mjs`](./firefly-iii.mjs) | Firefly III CSV (`date,amount,description,source_account,opposing_account,currency,type`) | `node converters/firefly-iii.mjs ~/Downloads/scotia-all-export.json -o out.csv` |
| [`beancount.py`](./beancount.py) | Beancount plain-text ledger (`.beancount`) | `python3 converters/beancount.py ~/Downloads/rbc-all-export.json -o ledger.beancount` |

## Multi-Account Exports (`--split` & `--account`)

When a single JSON export contains multiple accounts (e.g., Chequing + Credit Card + TFSA):

- `--split <dir>` writes one CSV per account into `<dir>`, prefixed with bank name and account type (e.g., `Wealthsimple-CASH-cash-demo-001.csv`, `Wealthsimple-CREDIT_CARD-cc-demo-002.csv`):
  ```sh
  node converters/wealthfolio.mjs ~/Downloads/wealthsimple-all-export.json --split ./out
  ```
- `--account <filter>` exports only rows matching an account name, ID, or type:
  ```sh
  node converters/actual-budget.mjs ~/Downloads/scotia-all-export.json --account CREDITCARDS -o visa.csv
  ```

All converters also support `--bank <Country>/<Institution>` (to skip auto-detection) and reading from `stdin` / writing to `stdout` if `-o` is omitted. Each institution's raw-to-neutral logic lives in `Institutions<Country>/<Institution>/normalize.mjs`, keeping `converters` 100% bank-agnostic.

## Dummy Fixtures & Tests

Synthetic, anonymized sample fixtures live inside each institution folder (`Institutions<Country>/<Institution>/fixture.json`) and are auto-discovered and tested via:

```sh
npm test
```

Contributions welcome; please keep converters pure (read local JSON or `stdin`, zero network calls, zero hardcoded personal IDs).
