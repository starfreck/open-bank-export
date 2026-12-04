# Manulife Group Retirement (Canada)

1-step Playwright CDP exporter (`manulife-export.json`) for Manulife Group Retirement, capturing full monthly contribution history, exact fund units, and current unit price.

## Visual Flow

![Manulife 1-Step Playwright CDP Architecture](./diagram/manulife-flow.svg)

Source diagram: [manulife-flow.excalidraw](./diagram/manulife-flow.excalidraw)

## Usage (`CDP`)

1. Launch Chrome/Brave/Chromium with CDP enabled (see [`src/cdp/README.md`](../../../src/cdp/README.md) for macOS, Linux direct/Flatpak/Snap, and Windows) and log into Manulife.
2. Run from repo root:
   ```sh
   npm run manulife
   ```
3. Outputs `~/Downloads/manulife-export.json` (`portalData`, `accountBalance`, `contributionSummary`, `transactionSummary`).

## How the Flow Works

1. **Attach over CDP:** Connects via `connectChromium()` in [`src/cdp/connect.mjs`](../../cdp/connect.mjs).
2. **Cross-domain SSO auto-navigation:** Automatically clicks `Go` on `id.manulife.ca` -> `Go` on `select-account` -> fetches `portal.manulife.ca` `POST` APIs -> clicks `DETAILS` to jump to `grsmembers.manulife.com`.
3. **Dynamic WebSphere nav resolution:** Reads live `href` attributes for `View My Account Balance`, `Contribution Summary`, and `Transaction Summary` from the DOM instead of hardcoding WebSphere `!ut/p/z1/...` tokens.
4. **JSP iframe scraping:** Waits for `passport/Jsp/...` iframes and loops all `<select name="period">` options in `transactionsummary.jsp`.

## Learnings & Gotchas

- **`portal.manulife.ca` API limits:** All `/membersite/api/*` endpoints require `POST` with `{}` (`GET` returns `200 text/html`), and `transaction-history` stops at ~90 days without fund units.
- **Outer URL vs. iframe URL:** Match `/passport\/Jsp\/TransactionSummary/i` specifically so Playwright targets the inner JSP iframe rather than the outer page.
- **Period dropdown disappears on investment view:** Selecting a fund in `select[name="investment"]` navigates to `transactionsummaryinvestment.jsp`, which removes `select[name="period"]`. Loop `select[name="period"]` on the summary view only.
- **Portfolio tracking note:** Book contributions as deposits + a buy for the exact fund units (`quoteMode: "MANUAL"` or equivalent, `$0.00` cash) and update the manual unit price from `accountBalance`.

## Bank-Specific Recovery Notes

If Manulife changes button labels or migrates off `grsmembers.manulife.com`, inspect `page.url()` and `page.frames()` via [`src/cdp/README.md`](../../../src/cdp/README.md) and update the selectors in `CDP/group-retirement.mjs` (or simplify to `DOM` if `portal.manulife.ca` ever adds full history + units).
