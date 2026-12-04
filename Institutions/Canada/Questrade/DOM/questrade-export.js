// Run in DevTools Console on myportal.questrade.com or my.questrade.com
(async () => {
  const now = new Date();
  if (location.hostname === "my.questrade.com") {
    const dd = String(now.getDate()).padStart(2, "0");
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const toDate = dd + "/" + mm + "/" + now.getFullYear();
    const r = await fetch("/clients/api/Activity", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fromDate: "01/01/2018", toDate, userID: "" })
    });
    if (!r.ok) throw new Error("Activity -> " + r.status);
    const data = await r.json();
    const out = { exportedAt: now.toISOString(), ...data };
    const blob = new Blob([JSON.stringify(out, null, 2)], {
      type: "application/json"
    });
    const el = document.createElement("a");
    el.href = URL.createObjectURL(blob);
    el.download = "questrade-export.json";
    el.click();
    return;
  }

  const base = "https://api.questrade.com/";
  const tokens = Object.keys(sessionStorage)
    .filter((k) => k.startsWith("oidc.user:"))
    .map((k) => JSON.parse(sessionStorage.getItem(k) || "{}").access_token)
    .filter(Boolean);

  let lastOk = null;
  async function api(path) {
    const order = lastOk
      ? [lastOk, ...tokens.filter((t) => t !== lastOk)] : tokens;
    for (const tok of order) {
      const r = await fetch(base + path, {
        headers: { Authorization: "Bearer " + tok }
      });
      if (r.ok) { lastOk = tok; return r.json(); }
    }
    throw new Error("No valid token for " + path);
  }

  const accounts = await api(
    "v5/brokerage-accounts?productType=QWP&productType=SD&productType=SDCI"
  );
  const balances = await api(
    "v5/brokerage-accounts-balances?productType=SD&productType=QWP"
    + "&productType=SDCI&productType=SDSM&timeOfDay=current"
    + "&includeAccounts=totalEquity&includeAccounts=cash"
    + "&includeAccounts=buyingPower&includeAccounts=marketValue"
  );
  const positions = await api("v1/positions?sort-by=%2BmarketValue");

  const txAll = [];
  let offset = 0;
  const limit = 100;
  while (true) {
    const d = await api(
      "v3/brokerage-accounts-transactions?limit=" + limit
      + "&offset=" + offset + "&orderBy=%2BTradeDate"
    );
    const batch = d.transactions || d.items || d.data || [];
    txAll.push(...batch);
    console.log("Transactions:", txAll.length);
    if (batch.length < limit) break;
    offset += limit;
  }

  const out = {
    exportedAt: now.toISOString(),
    accounts: accounts.accounts || accounts,
    balances,
    positions: positions.positions || positions,
    transactions: txAll
  };
  const blob = new Blob([JSON.stringify(out, null, 2)], {
    type: "application/json"
  });
  const el = document.createElement("a");
  el.href = URL.createObjectURL(blob);
  el.download = "questrade-export.json";
  el.click();
})();
