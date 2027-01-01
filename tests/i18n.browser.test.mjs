import assert from "node:assert/strict";
import { chromium } from "playwright";
import { spawn } from "node:child_process";

const server = spawn("npx", ["http-server", ".", "-p", "4173", "-c-1"], { stdio: "ignore" });
await new Promise((resolve) => setTimeout(resolve, 1200));
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:4173/tentang.html", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.TSI18n && window.TSI18n.getLanguage());
  assert.equal(await page.locator(".about-tagline").innerText(), "Buat. Sesuaikan. Kendalikan.");
  await page.evaluate(() => window.TSI18n.setLanguage("en"));
  await page.waitForFunction(() => document.documentElement.lang === "en");
  assert.equal(await page.locator(".about-tagline").innerText(), "Create. Customize. Control.");
  assert.match(await page.title(), /About|Timer Studio/);

  await page.evaluate(() => {
    const node = document.createElement("p");
    node.dataset.i18n = "about.tagline";
    node.textContent = "fallback";
    document.body.appendChild(node);
  });
  await page.waitForFunction(() => document.querySelector("body > p[data-i18n]")?.textContent === "Create. Customize. Control.");

  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.TSI18n && window.TSI18n.getLanguage() === "en");
  assert.equal(await page.locator(".about-tagline").innerText(), "Create. Customize. Control.");

  for (const route of ["bantuan.html", "display.html", "remote.html"]) {
    await page.goto("http://127.0.0.1:4173/" + route, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.TSI18n);
    const language = await page.evaluate(() => document.documentElement.lang);
    assert.equal(language, "en", route + " should retain selected language");
  }
  console.log("Browser i18n smoke tests: PASS");
  console.log("Pages checked: tentang, bantuan, display, remote");
  console.log("Language switch, dynamic node translation, and reload persistence: PASS");
} finally {
  await browser.close();
  server.kill();
}
