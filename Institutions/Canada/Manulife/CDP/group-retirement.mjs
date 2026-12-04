import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { connectChromium } from "../../../../src/cdp/connect.mjs";

const OUT_DIR = process.env.EXPORT_DIR || path.join(os.homedir(), "Downloads");
const OUT_PATH = path.join(OUT_DIR, "manulife-export.json");

async function getNavUrl(page, textRe) {
  const href = await page.locator("a", { hasText: textRe }).first().getAttribute("href");
  if (!href) throw new Error("Nav link not found: " + textRe);
  return new URL(href, page.url()).href;
}

async function scrapeTables(target) {
  return target.evaluate(() =>
    [...document.querySelectorAll("table")]
      .map((t) =>
        [...t.querySelectorAll("tr")]
          .map((tr) =>
            [...tr.querySelectorAll("th,td")].map((c) =>
              c.innerText.replace(/\u00a0/g, " ").trim()
            )
          )
          .filter((r) => r.some(Boolean))
      )
      .filter((rows) => rows.length > 0)
  );
}

const { browser, context } = await connectChromium();

try {
  let page =
    context.pages().find((p) => /grsmembers\.manulife\.com/.test(p.url()))
    || context.pages().find((p) => /portal\.manulife\.ca/.test(p.url()))
    || context.pages().find((p) => /id\.manulife\.ca/.test(p.url()));

  if (!page) {
    throw new Error("Log into Manulife in your Chromium browser first");
  }

  if (/id\.manulife\.ca/.test(page.url())) {
    await Promise.all([
      page.waitForURL(/portal\.manulife\.ca|grsmembers\.manulife\.com/, {
        timeout: 20000
      }),
      page.locator("a, button", { hasText: /^Go$/ }).first().click()
    ]);
  }

  if (/select-account/.test(page.url())) {
    await Promise.all([
      page.waitForURL(/membersite|grsmembers/, { timeout: 20000 }),
      page.locator("a, button", { hasText: /^Go$/ }).first().click()
    ]);
  }

  let portalData = null;
  if (/portal\.manulife\.ca/.test(page.url())) {
    await page.waitForLoadState("domcontentloaded");
    portalData = await page.evaluate(async () => {
      const base = "/apps/groupretirement/membersite/api/";
      const post = async (p) => {
        const r = await fetch(base + p, {
          method: "POST",
          credentials: "include",
          headers: {
            Accept: "application/json, text/plain, */*",
            "Content-Type": "application/json"
          },
          body: "{}"
        });
        return r.ok ? r.json() : { error: r.status };
      };
      return {
        userInfo: await post("user-info"),
        assetBalance: await post("asset-balance"),
        retirementBalance: await post("retirement-balance"),
        txHistory: await post("transaction-history")
      };
    });

    const detailsBtn = page.locator("a, button", { hasText: /DETAILS/i }).first();
    await detailsBtn.waitFor({ state: "visible", timeout: 15000 });
    const [popup] = await Promise.all([
      context.waitForEvent("page", { timeout: 10000 }).catch(() => null),
      detailsBtn.click()
    ]);
    page = popup || page;
    await page.waitForURL(/grsmembers\.manulife\.com/, { timeout: 20000 });
  }

  const grsPage = page;
  await grsPage.waitForLoadState("domcontentloaded");
  await grsPage.waitForTimeout(1500);

  const balanceUrl = await getNavUrl(grsPage, /^View My Account Balance$/i);
  const contribUrl = await getNavUrl(grsPage, /^Contribution Summary$/i);
  const txUrl = await getNavUrl(grsPage, /^Transaction Summary$/i);

  const waitJspFrame = async (urlRe) => {
    for (let i = 0; i < 30; i++) {
      const f = grsPage.frames().find((fr) => urlRe.test(fr.url()));
      if (f) return f;
      await grsPage.waitForTimeout(500);
    }
    throw new Error("JSP iframe not found: " + urlRe);
  };

  // 1. Account Balance
  await grsPage.goto(balanceUrl, { waitUntil: "domcontentloaded" });
  await grsPage.waitForTimeout(2000);
  const accountBalance = await scrapeTables(grsPage);

  // 2. Contribution Summary
  await grsPage.goto(contribUrl, { waitUntil: "domcontentloaded" });
  const contribFrame = await waitJspFrame(/passport\/Jsp\/ContributionLimit/i);
  await contribFrame.waitForLoadState("domcontentloaded");
  await grsPage.waitForTimeout(1000);
  const contributionSummary = await scrapeTables(contribFrame);

  // 3. Transaction Summary across all periods
  await grsPage.goto(txUrl, { waitUntil: "domcontentloaded" });
  const getFrame = () =>
    grsPage.frames().find((fr) => /passport\/Jsp\/TransactionSummary/i.test(fr.url()));

  await waitJspFrame(/passport\/Jsp\/TransactionSummary/i);
  await getFrame().waitForSelector('select[name="period"]', { timeout: 15000 });
  const periods = await getFrame().evaluate(() =>
    [...document.querySelector('select[name="period"]').options].map((o) => ({
      value: o.value,
      text: o.text.trim()
    }))
  );

  const transactionSummary = [];
  for (const per of periods) {
    await getFrame().waitForSelector('select[name="period"]');
    await getFrame().selectOption('select[name="period"]', { label: per.text });
    await grsPage.waitForTimeout(1500);
    const tables = await scrapeTables(getFrame());
    transactionSummary.push({ period: per.text, tables });
  }

  const out = {
    exportedAt: new Date().toISOString(),
    portalData,
    accountBalance,
    contributionSummary,
    transactionSummary
  };
  fs.writeFileSync(OUT_PATH, JSON.stringify(out, null, 2));
  console.log("Saved:", OUT_PATH);
} finally {
  await browser.close();
}
