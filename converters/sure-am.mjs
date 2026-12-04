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

const headers = ["Date", "Name", "Amount", "Currency", "Category", "Notes"];
const mapRow = (r) => ({
  Date: r.date,
  Name: r.payee || r.description || r.activityType || "Transaction",
  Amount: r.amount.toFixed(2),
  Currency: r.currency,
  Category: r.category,
  Notes: r.description
});

writeCsvResult(headers, rows, mapRow, { ...opts, bankId });
