import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function discoverNormalizers() {
  const instDir = path.join(ROOT, "Institutions");
  const found = [];
  if (!fs.existsSync(instDir)) return found;
  for (const country of fs.readdirSync(instDir)) {
    const cDir = path.join(instDir, country);
    if (!fs.statSync(cDir).isDirectory()) continue;
    for (const bank of fs.readdirSync(cDir)) {
      const normPath = path.join(cDir, bank, "normalize.mjs");
      if (fs.existsSync(normPath)) {
        found.push({ id: `${country}/${bank}`, path: normPath });
      }
    }
  }
  return found.sort((a, b) => a.id.localeCompare(b.id));
}

export async function normalizeExport(data, bankId) {
  if (Array.isArray(data)) {
    return { bankId: bankId || "Export", rows: data };
  }

  if (bankId) {
    const normPath = path.join(ROOT, "Institutions", bankId, "normalize.mjs");
    if (!fs.existsSync(normPath)) {
      throw new Error("Normalizer not found: " + normPath);
    }
    const mod = await import(pathToFileURL(normPath).href);
    return { bankId, rows: mod.normalize(data) };
  }

  for (const entry of discoverNormalizers()) {
    const mod = await import(pathToFileURL(entry.path).href);
    if (typeof mod.detect === "function" && mod.detect(data)) {
      return { bankId: entry.id, rows: mod.normalize(data) };
    }
  }

  throw new Error(
    "Unrecognized export JSON format (pass --bank <Country>/<Institution>)"
  );
}

export function readInputJson(filePath) {
  const raw = filePath
    ? fs.readFileSync(filePath, "utf8")
    : fs.readFileSync(0, "utf8");
  return JSON.parse(raw);
}

export function toCsv(headers, rows) {
  const esc = (v) => {
    const s = String(v ?? "");
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return (
    [
      headers.join(","),
      ...rows.map((r) => headers.map((h) => esc(r[h])).join(","))
    ].join("\n") + "\n"
  );
}

export function writeOutput(text, outPath) {
  if (outPath) fs.writeFileSync(outPath, text, "utf8");
  else process.stdout.write(text);
}

const slug = (s) =>
  String(s || "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export function writeCsvResult(headers, normalizedRows, mapper, opts) {
  let rows = normalizedRows;
  if (opts.account) {
    const re = new RegExp(opts.account, "i");
    rows = rows.filter((r) => re.test(r.account) || re.test(r.accountType || ""));
  }

  if (!opts.split) {
    writeOutput(toCsv(headers, rows.map(mapper)), opts.out);
    return;
  }

  const bankPrefix = slug((opts.bankId || "Bank").split("/").pop());
  const groups = new Map();
  for (const r of rows) {
    const acctType = slug(r.accountType || "ACCOUNT");
    const acctName = slug(r.account || "default");
    const key = `${acctType}::${acctName}`;
    if (!groups.has(key)) groups.set(key, { acctType, acctName, items: [] });
    groups.get(key).items.push(r);
  }

  fs.mkdirSync(opts.split, { recursive: true });
  for (const g of groups.values()) {
    const parts = [bankPrefix, g.acctType];
    if (
      g.acctName &&
      g.acctName.toLowerCase() !== g.acctType.toLowerCase() &&
      !g.acctName.toLowerCase().startsWith(bankPrefix.toLowerCase())
    ) {
      parts.push(g.acctName);
    }
    const file = path.join(opts.split, parts.filter(Boolean).join("-") + ".csv");
    fs.writeFileSync(file, toCsv(headers, g.items.map(mapper)), "utf8");
  }
}

export function parseCliArgs(argv) {
  const args = { input: null, out: null, bank: null, split: null, account: null };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if ((a === "-o" || a === "--out") && argv[i + 1]) args.out = argv[++i];
    else if ((a === "-b" || a === "--bank") && argv[i + 1]) args.bank = argv[++i];
    else if ((a === "-s" || a === "--split") && argv[i + 1]) args.split = argv[++i];
    else if ((a === "-a" || a === "--account") && argv[i + 1]) args.account = argv[++i];
    else if (!a.startsWith("-")) args.input = a;
  }
  return args;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const { input, out, bank } = parseCliArgs(process.argv);
  const { rows } = await normalizeExport(readInputJson(input), bank);
  writeOutput(JSON.stringify(rows, null, 2) + "\n", out);
}
