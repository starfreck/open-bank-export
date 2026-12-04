// Run in DevTools Console while logged into https://secure.scotiabank.com
(async () => {
  const sumRes = await fetch(
    "https://secure.scotiabank.com/my-accounts/api/summary" +
      "?isAccountSummaryPage=true",
    { credentials: "include" }
  );
  if (!sumRes.ok) throw new Error("Summary HTTP " + sumRes.status);
  const summary = await sumRes.json();
  const products = summary?.data?.accounts?.products || [];
  const accounts = {};

  async function pullTx(key, cat) {
    const base =
      "https://secure.scotiabank.com/my-accounts/api/transactions/" +
      "transaction-history/" + encodeURIComponent(key) +
      "?accountType=" + encodeURIComponent(cat) +
      "&fromDate=2018-01-01&sortBy=date&orderSequence=D";
    let cursor = null, pages = [], err = null;
    while (true) {
      const url = cursor
        ? base + "&cursor=" + encodeURIComponent(cursor)
        : base;
      const r = await fetch(url, { credentials: "include" });
      if (!r.ok) { err = "HTTP " + r.status; break; }
      const d = await r.json();
      pages.push(d);
      cursor = d.nextCursorKey || null;
      if (!cursor) break;
    }
    return { pages, err };
  }

  for (const p of products) {
    const label = p.description + " (" + p.displayId + ")";
    let { pages, err } = await pullTx(p.key, p.productCategory);
    if (err === "HTTP 400" && p.productCategory === "DAYTODAY") {
      const dep = await fetch(
        "https://secure.scotiabank.com/my-accounts/api/" +
          "deposit-accounts/" + encodeURIComponent(p.key),
        { credentials: "include" }
      );
      if (dep.ok) {
        const dd = await dep.json();
        const kids = dd?.data?.associatedAccounts || [];
        for (const c of kids) {
          const res = await pullTx(c.key, "DAYTODAY");
          const cLabel = p.description + " - " + c.id;
          accounts[cLabel] = {
            type: c.type,
            productCategory: "DAYTODAY",
            balances: [c.primaryBalance],
            error: res.err,
            pages: res.pages
          };
        }
        err = kids.length ? "expanded_children" : err;
      }
    }
    accounts[label] = {
      type: p.type,
      productCategory: p.productCategory,
      balances: p.primaryBalances,
      error: err,
      pages
    };
  }

  const out = { exportedAt: new Date().toISOString(), accounts };
  const blob = new Blob([JSON.stringify(out, null, 2)], {
    type: "application/json"
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "scotia-all-export.json";
  a.click();
})();
