const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();
const num = (v) => (v === null || v === undefined || v === "" ? 0 : Number(v));

export function detect(data) {
  if (!data?.accounts || typeof data.accounts !== "object") return false;
  const first = Object.values(data.accounts)[0];
  return Boolean(first && first.tx !== undefined);
}

export function normalize(data) {
  const rows = [];
  for (const [acct, info] of Object.entries(data.accounts || {})) {
    const pda = info.tx?.pda?.transactionList || [];
    const cc = [
      ...(info.tx?.posted?.transactionList || []),
      ...(info.tx?.pending?.transactionList || [])
    ];
    for (const t of [...pda, ...cc]) {
      const rawAmt = Math.abs(num(t.amount));
      const isCredit = /CR|CREDIT/i.test(t.creditDebitIndicator || "");
      const desc = clean(t.merchantName || t.description || "");
      rows.push({
        date: String(t.bookingDate || t.postedDate || "").slice(0, 10),
        account: acct,
        accountType: info.productCategory || "BANK",
        payee: desc,
        description: clean(t.description || desc),
        amount: isCredit ? rawAmt : -rawAmt,
        currency: t.currency || t.transactionAmountCurrency || "CAD",
        activityType: isCredit ? "DEPOSIT" : "WITHDRAWAL",
        symbol: "",
        quantity: "",
        unitPrice: "",
        fee: 0,
        status: /PENDING/i.test(t.billingStatus || "") ? "PENDING" : "POSTED",
        category: ""
      });
    }
  }
  return rows;
}
