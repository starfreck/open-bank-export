const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();
const num = (v) => (v === null || v === undefined || v === "" ? 0 : Number(v));

export function detect(data) {
  return Boolean(data?.identityId && Array.isArray(data.activities));
}

export function normalize(data) {
  const acctTypes = Object.fromEntries(
    (data.accounts || []).map((a) => [a.id, a.unifiedAccountType || a.type || "ACCOUNT"])
  );
  const rows = [];
  for (const a of data.activities || []) {
    if (a.status === "cancelled" || a.status === "rejected") continue;
    const rawAmt = Math.abs(num(a.amount));
    const sign = a.amountSign === "positive" ? 1 : -1;
    const payee = clean(
      a.spendMerchant ||
        a.aftOriginatorName ||
        a.counterPartyName ||
        a.billPayCompanyName ||
        a.billPayPayeeNickname ||
        a.eTransferName ||
        a.title ||
        a.type
    );
    let activityType = sign > 0 ? "DEPOSIT" : "WITHDRAWAL";
    if (a.type === "INTEREST") activityType = "INTEREST";
    else if (a.type === "REFUND" || a.type === "REFERRAL") activityType = "CREDIT";
    else if (a.type === "CREDIT_CARD_PAYMENT") activityType = "TRANSFER_OUT";

    rows.push({
      date: String(a.occurredAt || "").slice(0, 10),
      account: a.accountId || "Wealthsimple",
      accountType: acctTypes[a.accountId] || "ACCOUNT",
      payee,
      description: clean([a.type, a.subType, payee, a.subtitle].filter(Boolean).join(" | ")),
      amount: sign * rawAmt,
      currency: a.currency || "CAD",
      activityType,
      symbol: a.assetSymbol || "",
      quantity: a.assetQuantity || "",
      unitPrice: "",
      fee: num(a.fees),
      status: a.status === "authorized" ? "PENDING" : "POSTED",
      category: clean(a.aftTransactionCategory)
    });
  }
  return rows;
}
