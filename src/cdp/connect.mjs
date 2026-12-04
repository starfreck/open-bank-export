import { chromium } from "playwright-core";

const CDP_URL = process.env.CDP_URL || "http://127.0.0.1:9222";

export async function connectChromium() {
  const browser = await chromium.connectOverCDP(CDP_URL);
  const context = browser.contexts()[0];
  if (!context) throw new Error("No browser context found on CDP");
  return { browser, context };
}

export async function findOrOpenPage(context, matchRe, fallbackUrl) {
  const pages = context.pages();
  const existing = pages.find((p) => matchRe.test(p.url()));
  if (existing) return existing;
  if (!fallbackUrl) throw new Error("No matching tab open for " + matchRe);
  const page = await context.newPage();
  await page.goto(fallbackUrl, { waitUntil: "domcontentloaded" });
  return page;
}
