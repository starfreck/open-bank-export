const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();
const num = (v) => (v === null || v === undefined || v === "" ? 0 : Number(v));

export function detect(data) {
  return Array.isArray(data?.postedTransactions);
}

export function normalize(data) {
  const rows = [];
  const list = [
    ...(data.postedTransactions || []),
    ...(Array.isArray(data.authorizedTransactions)
      ? data.authorizedTransactions
      : data.authorizedTransactions?.data || [])
  ];
  for (const t of list) {
    const isCredit = t.debitCredit === "CREDIT";
    const rawAmt = Math.abs(num(t.signedFinalAmount ?? t.originalAmount));
    const payee = clean(t.merchantName || t.description || "");
    rows.push({
      date: String(t.transactionTimestamp || t.postedDate || "").slice(0, 10),
      account: data.accountId || "PC Mastercard",
      accountType: "CREDIT_CARD",
      payee,
      description: clean([t.type, t.description].filter(Boolean).join(" | ")),
      amount: isCredit ? rawAmt : -rawAmt,
      currency: t.currencyCode || "CAD",
      activityType:
        t.type === "PAYMENT" ? "TRANSFER_IN" : isCredit ? "CREDIT" : "WITHDRAWAL",
      symbol: "",
      quantity: "",
      unitPrice: "",
      fee: 0,
      status: "POSTED",
      category: clean(t.merchantCategoryGroupLabel || "")
    });
  }
  return rows;
}
