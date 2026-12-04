import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

function discoverFixtures() {
  const instDir = "Institutions";
  const found = [];
  for (const country of fs.readdirSync(instDir).sort()) {
    const cDir = path.join(instDir, country);
    if (!fs.statSync(cDir).isDirectory()) continue;
    for (const bank of fs.readdirSync(cDir).sort()) {
      const fx = path.join(cDir, bank, "fixture.json");
      if (fs.existsSync(fx)) {
        found.push({ bank: `${country}/${bank}`, file: fx });
      }
    }
  }
  return found;
}

const fixtures = discoverFixtures();
assert.ok(fixtures.length >= 6, "Expected fixtures for all institutions");

for (const fx of fixtures) {
  test(`wealthfolio.mjs converts ${fx.bank}`, () => {
    const out = execFileSync(
      "node",
      ["converters/wealthfolio.mjs", fx.file, "--bank", fx.bank],
      { encoding: "utf8" }
    );
    const lines = out.trim().split("\n");
    assert.equal(lines[0], "date,symbol,instrumentType,quantity,activityType,unitPrice,currency,fee,tax,amount,fxRate,subtype,notes");
    assert.ok(lines.length >= 2);
  });

  test(`sure-am.mjs converts ${fx.bank}`, () => {
    const out = execFileSync(
      "node",
      ["converters/sure-am.mjs", fx.file],
      { encoding: "utf8" }
    );
    const lines = out.trim().split("\n");
    assert.equal(lines[0], "Date,Name,Amount,Currency,Category,Notes");
    assert.ok(lines.length >= 2);
  });

  test(`actual-budget.mjs converts ${fx.bank}`, () => {
    const out = execFileSync(
      "node",
      ["converters/actual-budget.mjs", fx.file],
      { encoding: "utf8" }
    );
    const lines = out.trim().split("\n");
    assert.equal(lines[0], "Date,Payee,Notes,Amount,Category");
    assert.ok(lines.length >= 2);
  });

  test(`firefly-iii.mjs converts ${fx.bank}`, () => {
    const out = execFileSync(
      "node",
      ["converters/firefly-iii.mjs", fx.file],
      { encoding: "utf8" }
    );
    const lines = out.trim().split("\n");
    assert.equal(lines[0], "date,amount,description,source_account,opposing_account,currency,type");
    assert.ok(lines.length >= 2);
  });

  test(`beancount.py converts ${fx.bank}`, () => {
    const out = execFileSync(
      "python3",
      ["converters/beancount.py", fx.file],
      { encoding: "utf8" }
    );
    const txHeaders = out.split("\n").filter((l) => /^\d{4}-\d{2}-\d{2} [*!]/.test(l));
    assert.ok(txHeaders.length >= 1);
  });
}

test("wealthfolio.mjs --split writes <Bank>-<AccountType>-<Account>.csv files", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "obe-split-"));
  execFileSync(
    "node",
    ["converters/wealthfolio.mjs", "Institutions/Canada/Wealthsimple/fixture.json", "--split", dir],
    { encoding: "utf8" }
  );
  const files = fs.readdirSync(dir).sort();
  assert.deepEqual(files, [
    "Wealthsimple-CASH-cash-demo-001.csv",
    "Wealthsimple-CREDIT-CARD-cc-demo-002.csv"
  ]);
  fs.rmSync(dir, { recursive: true, force: true });
});
