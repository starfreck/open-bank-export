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
  "symbol",
  "instrumentType",
  "quantity",
  "activityType",
  "unitPrice",
  "currency",
  "fee",
  "tax",
  "amount",
  "fxRate",
  "subtype",
  "notes"
];

const mapRow = (r) => ({
  date: r.date,
  symbol: r.symbol,
  instrumentType: r.symbol ? "EQUITY" : "",
  quantity: r.quantity,
  activityType: r.activityType,
  unitPrice: r.unitPrice,
  currency: r.currency,
  fee: r.fee || 0,
  tax: 0,
  amount: Math.abs(r.amount).toFixed(2),
  fxRate: "",
  subtype: "",
  notes: r.description || r.payee
});

writeCsvResult(headers, rows, mapRow, { ...opts, bankId });
