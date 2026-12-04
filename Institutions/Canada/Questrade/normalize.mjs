const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();
const num = (v) => (v === null || v === undefined || v === "" ? 0 : Number(v));

export function detect(data) {
  return (
    Array.isArray(data?.transactions) ||
    (!data?.identityId && Array.isArray(data?.activities))
  );
}

export function normalize(data) {
  const acctTypes = Object.fromEntries(
    (data.accounts || []).map((a) => [a.number, a.accountDetailType || a.accountType || "BROKERAGE"])
  );
  const rows = [];
  if (Array.isArray(data.transactions)) {
    for (const t of data.transactions) {
      const amount = num(t.net?.amount);
      let activityType = amount >= 0 ? "DEPOSIT" : "WITHDRAWAL";
      if (/Trades/i.test(t.transactionType || "")) {
        activityType = amount < 0 ? "BUY" : "SELL";
      }
      rows.push({
        date: String(t.transactionDate || "").slice(0, 10),
        account: t.account?.number || "Questrade",
        accountType: acctTypes[t.account?.number] || "BROKERAGE",
        payee: clean(t.description || t.transactionType),
        description: clean(t.description || ""),
        amount,
        currency: t.net?.currencyCode || "CAD",
        activityType,
        symbol: t.symbol || "",
        quantity: t.quantity || "",
        unitPrice: t.price || "",
        fee: num(t.commission),
        status: "POSTED",
        category: ""
      });
    }
    return rows;
  }

  for (const a of data.activities || []) {
    const amount = num(a.netAmount);
    let activityType = amount >= 0 ? "DEPOSIT" : "WITHDRAWAL";
    if (/Buy/i.test(a.action || "")) activityType = "BUY";
    else if (/Sell/i.test(a.action || "")) activityType = "SELL";
    else if (/DIV/i.test(a.action || "")) activityType = "DIVIDEND";
    rows.push({
      date: String(a.transactionDate || "").slice(0, 10),
      account: a.accountNumber || "Questrade",
      accountType: acctTypes[a.accountNumber] || "BROKERAGE",
      payee: clean(a.equitySymbol || a.description || a.action),
      description: clean(a.description || ""),
      amount,
      currency: a.currencyDisplay || "CAD",
      activityType,
      symbol: a.equitySymbol || "",
      quantity: a.quantity || "",
      unitPrice: a.price || "",
      fee: Math.abs(num(a.commission)),
      status: "POSTED",
      category: ""
    });
  }
  return rows;
}
