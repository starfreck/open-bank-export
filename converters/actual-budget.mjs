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

const headers = ["Date", "Payee", "Notes", "Amount", "Category"];
const mapRow = (r) => ({
  Date: r.date,
  Payee: r.payee || r.description || "Unknown",
  Notes: r.description,
  Amount: r.amount.toFixed(2),
  Category: r.category
});

writeCsvResult(headers, rows, mapRow, { ...opts, bankId });
