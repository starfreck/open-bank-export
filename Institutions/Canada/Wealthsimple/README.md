# Wealthsimple (Canada)

Exports Wealthsimple accounts (Cash, Credit Card, and investment accounts) and full activity feed via GraphQL into `wealthsimple-all-export.json`.


## Usage

Log into `https://my.wealthsimple.com` and run [`DOM/wealthsimple-export.js`](./DOM/wealthsimple-export.js) (see [root README](../../../README.md#running-dom-scripts)).

## How the Flow Works

1. **Cookie -> Bearer JWT:** Reads `_oauth2_access_v2` from `document.cookie`, runs `decodeURIComponent`, parses `.access_token`, and decodes the JWT payload (`identity_canonical_id || sub`) for `identityId`.
2. **Accounts (`FetchAllAccounts`):** `POST https://my.wealthsimple.com/graphql` with `Authorization: Bearer <token>` and `credentials: "include"`, paginating via `endCursor`.
3. **Activities (`FetchActivityFeedItems`):** Fetches `first: 50` sorted by `OCCURRED_AT_DESC` (`accountScope: OWN`) across all pages.

## Learnings & Gotchas

- **Cookie-only auth fails (`401`):** Wealthsimple requires `Authorization: Bearer <token>` alongside cookies.
- **Introspection is blocked (`403`):** `__schema` queries are disabled; only use verified field names from live app requests.
- **Invalid fields return `UNPROCESSABLE_ENTITY`:** `description`, `nickname`, and `financials` do not exist on `Account`. Use `type`, `status`, `naming { savedNickname defaultNickname { ... } }`, and `custodianAccounts`.
- **Status reconciliation:** Exclude `status: "cancelled"` and `"rejected"` from cash totals; keep `completed` **and** older `INTEREST`/`REFUND`/`REFERRAL` rows with `status: null`. Credit card uses `settled` and `authorized`.

## Bank-Specific Recovery Notes

If GraphQL fields change or `_oauth2_access_v2` becomes `HttpOnly`, attach via [`src/cdp/README.md`](../../../src/cdp/README.md), capture live `/graphql` payloads (since `__schema` is `403`), and patch `DOM/wealthsimple-export.js` or move to `CDP`.
