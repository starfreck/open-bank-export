const num = (v) =>
  v === null || v === undefined || v === "" ? 0 : Number(String(v).replace(/,/g, ""));

export function detect(data) {
  return Array.isArray(data?.transactionSummary);
}

export function normalize(data) {
  const rows = [];
  const seen = new Set();
  for (const p of data.transactionSummary || []) {
    for (const tbl of p.tables || []) {
      for (const r of tbl) {
        if (r.length === 5 && r[2] === "Contribution") {
          const parsed = new Date(r[0]);
          const date = Number.isNaN(parsed.getTime())
            ? r[0]
            : parsed.toISOString().slice(0, 10);
          const amount = num(r[4]);
          const key = `${date}:${amount}`;
          if (seen.has(key)) continue;
          seen.add(key);
          rows.push({
            date,
            account: "Group-Retirement",
            accountType: "GROUP_RETIREMENT",
            payee: "Manulife Contribution",
            description: "Group Retirement Contribution",
            amount,
            currency: "CAD",
            activityType: "DEPOSIT",
            symbol: "",
            quantity: "",
            unitPrice: "",
            fee: 0,
            status: "POSTED",
            category: "Savings"
          });
        }
      }
    }
  }
  return rows;
}
