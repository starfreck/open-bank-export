import {
  normalizeExport,
  parseCliArgs,
  readInputJson,
  writeCsvResult
} from "../src/normalize.mjs";

const opts = parseCliArgs(process.argv);
const { bankId, rows } = await normalizeExport(
  readInputJson(opts.input),
  opts.bank
);

const headers = [
  "date",
  "amount",
  "description",
  "source_account",
  "opposing_account",
  "currency",
  "type"
];

const mapRow = (r) => {
  const isTransfer =
    r.activityType === "TRANSFER_IN" || r.activityType === "TRANSFER_OUT";
  return {
    date: r.date,
    amount: r.amount.toFixed(2),
    description: r.description || r.payee,
    source_account: r.account,
    opposing_account: r.payee || "Unknown",
    currency: r.currency,
    type: isTransfer ? "transfer" : r.amount >= 0 ? "deposit" : "withdrawal"
  };
};

writeCsvResult(headers, rows, mapRow, { ...opts, bankId });
