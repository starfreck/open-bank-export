const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();
const num = (v) => (v === null || v === undefined || v === "" ? 0 : Number(v));

export function detect(data) {
  if (!data?.accounts || typeof data.accounts !== "object") return false;
  const first = Object.values(data.accounts)[0];
  return Boolean(first && Array.isArray(first.pages));
}

export function normalize(data) {
  const rows = [];
  for (const [acct, info] of Object.entries(data.accounts || {})) {
    for (const page of info.pages || []) {
      const payload = page.data;
      const list = Array.isArray(payload)
        ? payload
        : [...(payload?.settled || []), ...(payload?.pending || [])];
      for (const t of list) {
        const amtObj = t.transactionAmount || {};
        const rawAmt = Math.abs(num(amtObj.amount ?? t.amount));
        const isCredit = /CREDIT/i.test(t.transactionType || "");
        const desc = clean(t.cleanDescription || t.description || "");
        rows.push({
          date: String(t.transactionDate || t.postedDate || "").slice(0, 10),
          account: acct,
          accountType: info.productCategory || "BANK",
          payee: desc,
          description: clean([desc, t.subDescription].filter(Boolean).join(" | ")),
          amount: isCredit ? rawAmt : -rawAmt,
          currency: amtObj.currencyCode || "CAD",
          activityType: isCredit
            ? /PAYMENT/i.test(desc)
              ? "TRANSFER_IN"
              : "DEPOSIT"
            : "WITHDRAWAL",
          symbol: "",
          quantity: "",
          unitPrice: "",
          fee: 0,
          status: /PENDING/i.test(t.status || "") ? "PENDING" : "POSTED",
          category: clean(t.category || "")
        });
      }
    }
  }
  return rows;
}
