// Run in DevTools Console while logged into https://www.rbcroyalbank.com (portal redirects to www1.royalbank.com)
(async () => {
  const base = "https://www1.royalbank.com/sgw5/digital/";
  const sumRes = await fetch(
    base + "product-summary-presentation-service-v3/v3/" +
      "accountListSummary?timestamp=" + Date.now(),
    { credentials: "include" }
  );
  if (!sumRes.ok) throw new Error("Summary HTTP " + sumRes.status);
  const summary = await sumRes.json();
  const accounts = {};

  async function getJson(path) {
    const r = await fetch(base + path, { credentials: "include" });
    return r.ok ? r.json() : { error: "HTTP " + r.status };
  }

  for (const [group, val] of Object.entries(summary)) {
    const list = val?.accounts;
    if (!Array.isArray(list)) continue;
    for (const a of list) {
      const enc = encodeURIComponent(a.encryptedAccountNumber || "");
      const name = (a.product?.productName || group) +
        " (" + (a.accountNumber || a.accountId) + ")";
      const cat = a.product?.productCategory || group;
      let tx = {};
      if (enc && /deposit/i.test(cat)) {
        tx.pda = await getJson(
          "transaction-presentation-service-v3-dbb/v3/transactions/" +
            "pda/account/" + enc + "?intervalType=DAY&intervalValue=730" +
            "&type=ALL&txType=pda&useColtOnly=response&timestamp=" +
            Date.now()
        );
      } else if (enc && /credit/i.test(cat)) {
        tx.posted = await getJson(
          "transaction-presentation-service-v3-dbb/v3/transactions/" +
            "cc/posted/account/" + enc +
            "?billingStatus=posted&txType=postedCreditCard&timestamp=" +
            Date.now()
        );
        tx.pending = await getJson(
          "transaction-presentation-service-v3-dbb/v3/transactions/" +
            "cc/authorized/account/" + enc +
            "?billingStatus=pending&txType=authorizedCreditCard&timestamp=" +
            Date.now()
        );
      }
      accounts[name] = {
        group,
        productCategory: cat,
        balance: a.accountBalance || a.availableBalance,
        tx
      };
    }
  }

  const out = { exportedAt: new Date().toISOString(), accounts };
  const blob = new Blob([JSON.stringify(out, null, 2)], {
    type: "application/json"
  });
  const el = document.createElement("a");
  el.href = URL.createObjectURL(blob);
  el.download = "rbc-all-export.json";
  el.click();
})();
