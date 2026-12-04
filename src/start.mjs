import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline/promises";
import { connectChromium } from "./cdp/connect.mjs";
import { normalizeExport } from "./normalize.mjs";

const ROOT = process.cwd();
const CDP_URL = process.env.CDP_URL || "http://127.0.0.1:9222";
const PORT = new URL(CDP_URL).port || "9222";
const PROFILE_DIR =
  process.env.CDP_PROFILE_DIR || path.join(os.homedir(), ".open-bank-export-browser");
const CLOSE_TABS = process.argv.includes("--close");
const CLEAN_SESSION = process.argv.includes("--clean");
const WIPE_PROFILE = process.argv.includes("--wipe-profile");
const CLEAN_PROFILE_ONLY = process.argv.includes("--clean-profile");

function makeDownloadDir() {
  if (process.env.EXPORT_DIR) return process.env.EXPORT_DIR;
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
  return path.join(os.homedir(), "Downloads", `open-bank-export-${stamp}`);
}

const RUN_DIR = makeDownloadDir();
const RAW_DIR = path.join(RUN_DIR, "rawjson");

function findBrowserBin() {
  if (process.env.BROWSER_BIN) return process.env.BROWSER_BIN;
  const candidates =
    process.platform === "darwin"
      ? [
          "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
          "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
          "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"
        ]
      : process.platform === "win32"
        ? [
            "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
            "C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe",
            "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
          ]
        : [
            "google-chrome",
            "brave-browser",
            "chromium",
            "chromium-browser"
          ];

  if (process.platform === "linux") {
    for (const cmd of candidates) {
      try {
        return execFileSync("which", [cmd], { encoding: "utf8" }).trim();
      } catch {}
    }
    throw new Error(
      "No Chromium binary found. Set BROWSER_BIN=/path/to/browser or launch manually on :" + PORT
    );
  }

  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) {
    throw new Error("No Chromium binary found. Set BROWSER_BIN=/path/to/browser");
  }
  return found;
}

async function isCdpUp() {
  try {
    const r = await fetch(CDP_URL + "/json/version");
    return r.ok;
  } catch {
    return false;
  }
}

async function ensureBrowser() {
  if (await isCdpUp()) {
    console.log("Attached to existing CDP browser at", CDP_URL);
    return;
  }
  const bin = findBrowserBin();
  console.log("Launching browser:", bin);
  const child = spawn(
    bin,
    ["--remote-debugging-port=" + PORT, "--user-data-dir=" + PROFILE_DIR],
    { detached: true, stdio: "ignore" }
  );
  child.unref();

  for (let i = 0; i < 30; i++) {
    if (await isCdpUp()) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("Timed out waiting for CDP at " + CDP_URL);
}

async function waitCdpDown() {
  for (let i = 0; i < 25 && (await isCdpUp()); i++) {
    await new Promise((r) => setTimeout(r, 200));
  }
}

async function wipeProfile(activeBrowser, activeCdp) {
  if (activeCdp) {
    await activeCdp.send("Browser.close").catch(() => {});
    await activeBrowser?.close().catch(() => {});
    await waitCdpDown();
  } else if (await isCdpUp()) {
    const { browser: b } = await connectChromium();
    const sess = await b.newBrowserCDPSession();
    await sess.send("Browser.close").catch(() => {});
    await b.close().catch(() => {});
    await waitCdpDown();
  }
  fs.rmSync(PROFILE_DIR, { recursive: true, force: true });
  console.log("Removed browser profile:", PROFILE_DIR);
}

if (CLEAN_PROFILE_ONLY) {
  await wipeProfile();
  process.exit(0);
}

const cfgPath = fs.existsSync(path.join(ROOT, "config", "banks.json"))
  ? path.join(ROOT, "config", "banks.json")
  : path.join(ROOT, "config", "banks.example.json");
const rawEntries = JSON.parse(fs.readFileSync(cfgPath, "utf8")).filter(
  (e) => e.enabled !== false
);

const banks = rawEntries.map((entry) => {
  const bankDir = path.join(ROOT, "Institutions", entry.country, entry.bank);
  const manifest = JSON.parse(
    fs.readFileSync(path.join(bankDir, "manifest.json"), "utf8")
  );
  const method = (entry.method || entry.mode || "DOM").toUpperCase();
  const methodDir = path.join(bankDir, method);
  const scripts = fs.existsSync(methodDir)
    ? fs
        .readdirSync(methodDir)
        .filter((f) => /\.(m?js)$/.test(f))
        .sort()
        .map((f) => path.join(methodDir, f))
    : [];
  return { ...entry, method, url: manifest.url, match: manifest.match, scripts };
});

if (!banks.length) {
  console.log("No entries in", path.basename(cfgPath));
  process.exit(0);
}

await ensureBrowser();
const { browser, context } = await connectChromium();

let cdp = null;
try {
  for (const b of banks) {
    const re = new RegExp(b.match, "i");
    let page = context.pages().find((p) => re.test(p.url()));
    if (!page) {
      page = await context.newPage();
      await page.goto(b.url, { waitUntil: "domcontentloaded" }).catch(() => {});
    }
    console.log(`Opened [${b.country}/${b.bank}] -> ${b.url}`);
  }

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  await rl.question("\nLog into all opened bank tabs (complete 2FA), then press ENTER to export... ");
  rl.close();

  fs.mkdirSync(RAW_DIR, { recursive: true });
  console.log(`\nSaving raw JSONs to: ${RAW_DIR}`);

  cdp = await browser.newBrowserCDPSession();
  await cdp.send("Browser.setDownloadBehavior", {
    behavior: "allow",
    downloadPath: RAW_DIR,
    eventsEnabled: true
  });

  async function runDomScript(page, code) {
    let guid = null;
    let filename = null;
    let doneResolve, doneReject;
    const downloadDone = new Promise((res, rej) => {
      doneResolve = res;
      doneReject = rej;
    });

    const onBegin = (e) => {
      if (!guid) {
        guid = e.guid;
        filename = e.suggestedFilename;
      }
    };
    const onProgress = (e) => {
      if (guid && e.guid !== guid) return;
      if (e.state === "completed") doneResolve();
      else if (e.state === "canceled") doneReject(new Error("Download canceled"));
    };

    cdp.on("Browser.downloadWillBegin", onBegin);
    cdp.on("Browser.downloadProgress", onProgress);
    try {
      const captured = await page.evaluate(async (script) => {
        const origClick = HTMLAnchorElement.prototype.click;
        const origCreate = URL.createObjectURL;
        const blobs = new Map();
        URL.createObjectURL = (obj) => {
          const u = origCreate.call(URL, obj);
          blobs.set(u, obj);
          return u;
        };
        let result = null;
        let pending = null;
        HTMLAnchorElement.prototype.click = function () {
          if (this.download && blobs.has(this.href)) {
            const blob = blobs.get(this.href);
            const name = this.download;
            pending = blob.text().then((text) => {
              result = { filename: name, text };
            });
            return;
          }
          return origClick.apply(this, arguments);
        };
        try {
          await (0, eval)(script);
          if (pending) await pending;
          return result;
        } finally {
          HTMLAnchorElement.prototype.click = origClick;
          URL.createObjectURL = origCreate;
        }
      }, code);

      if (captured) {
        const dest = path.join(RAW_DIR, path.basename(captured.filename));
        fs.writeFileSync(dest, captured.text, "utf8");
        return dest;
      }

      const timer = setTimeout(() => doneReject(new Error("Timed out waiting for download")), 90000);
      try {
        await downloadDone;
      } finally {
        clearTimeout(timer);
      }
      if (!filename) throw new Error("Download filename missing");
      return path.join(RAW_DIR, filename);
    } finally {
      cdp.off("Browser.downloadWillBegin", onBegin);
      cdp.off("Browser.downloadProgress", onProgress);
    }
  }

  const succeededPages = new Set();
  const fileToBank = new Map();

  for (const b of banks) {
    const label = `${b.country}/${b.bank} (${b.method})`;
    if (!b.scripts.length) {
      console.error(`SKIP ${label}: no scripts in ${b.method}/`);
      continue;
    }

    const beforeFiles = new Set(fs.readdirSync(RAW_DIR));
    const re = new RegExp(b.match, "i");
    let bankOk = true;
    for (const scriptPath of b.scripts) {
      const name = path.basename(scriptPath);
      console.log(`\nRunning ${label} -> ${name}...`);
      try {
        if (b.method === "CDP") {
          execFileSync(process.execPath, [scriptPath], {
            stdio: "inherit",
            env: { ...process.env, EXPORT_DIR: RAW_DIR }
          });
          continue;
        }

        const page = context.pages().find((p) => re.test(p.url()));
        if (!page) throw new Error("No open tab matching " + b.match);

        const dest = await runDomScript(page, fs.readFileSync(scriptPath, "utf8"));
        console.log(`Saved: ${dest}`);
      } catch (err) {
        bankOk = false;
        console.error(`FAIL ${label} (${name}):`, err.message);
      }
    }
    for (const f of fs.readdirSync(RAW_DIR)) {
      if (f.endsWith(".json") && !beforeFiles.has(f)) {
        fileToBank.set(path.join(RAW_DIR, f), path.join(b.country, b.bank));
      }
    }
    if (bankOk) {
      const page = context.pages().find((p) => re.test(p.url()));
      if (page) succeededPages.add(page);
    }
  }

  if (CLEAN_SESSION) {
    await context.clearCookies().catch(() => {});
    await context.clearPermissions().catch(() => {});
    for (const p of succeededPages) await p.close().catch(() => {});
    console.log(`\nCleared cookies and closed ${succeededPages.size} exported tab(s).`);
  } else if (CLOSE_TABS) {
    for (const p of succeededPages) await p.close().catch(() => {});
    console.log(`\nClosed ${succeededPages.size} succeeded tab(s) (failed tabs left open).`);
  }

  const exportedJsons = fs
    .readdirSync(RAW_DIR)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => path.join(RAW_DIR, f));

  if (exportedJsons.length) {
    const convFiles = fs
      .readdirSync(path.join(ROOT, "converters"))
      .filter((f) => /\.(mjs|py)$/.test(f))
      .sort();

    console.log("\nConvert exported JSON files?");
    console.log("  [0] Do not convert (default)");
    convFiles.forEach((f, idx) => {
      console.log(`  [${idx + 1}] ${f.replace(/\.(mjs|py)$/, "")}`);
    });
    console.log("  [a] All converters");

    const rlConv = readline.createInterface({ input: process.stdin, output: process.stdout });
    const choice = (await rlConv.question("Choose (0, numbers comma-separated, or a) [0]: ")).trim().toLowerCase();
    rlConv.close();

    let selected = [];
    if (choice === "a" || choice === "all") {
      selected = convFiles;
    } else if (choice && choice !== "0") {
      for (const part of choice.split(/[,\s]+/).filter(Boolean)) {
        const n = Number(part);
        const byNum = Number.isInteger(n) && n >= 1 && n <= convFiles.length ? convFiles[n - 1] : null;
        const byName = convFiles.find((f) => f.replace(/\.(mjs|py)$/, "").toLowerCase() === part);
        const hit = byNum || byName;
        if (hit && !selected.includes(hit)) selected.push(hit);
      }
    }

    for (const convFile of selected) {
      const convName = convFile.replace(/\.(mjs|py)$/, "");
      const convRoot = path.join(RUN_DIR, convName);
      console.log(`\nConverting with ${convFile} -> ${convRoot}`);
      for (const jsonPath of exportedJsons) {
        try {
          let bankRel = fileToBank.get(jsonPath);
          if (!bankRel) {
            const { bankId } = await normalizeExport(JSON.parse(fs.readFileSync(jsonPath, "utf8")));
            bankRel = bankId || "Other";
          }
          const outDir = path.join(convRoot, bankRel);
          fs.mkdirSync(outDir, { recursive: true });
          if (convFile.endsWith(".py")) {
            const pyBin = process.platform === "win32" ? "python" : "python3";
            const outFile = path.join(outDir, path.basename(jsonPath, ".json") + ".beancount");
            execFileSync(pyBin, [path.join(ROOT, "converters", convFile), jsonPath, "-o", outFile], {
              stdio: "inherit"
            });
            console.log(`Wrote ${outFile}`);
          } else {
            execFileSync(process.execPath, [path.join(ROOT, "converters", convFile), jsonPath, "--split", outDir], {
              stdio: "inherit"
            });
          }
        } catch (err) {
          console.error(`FAIL convert ${path.basename(jsonPath)} (${convFile}):`, err.message);
        }
      }
    }
  }
} finally {
  if (WIPE_PROFILE) {
    await wipeProfile(browser, cdp);
  } else {
    await browser.close();
  }
}
