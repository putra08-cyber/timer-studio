import assert from "node:assert/strict";
import { chromium } from "playwright";
import { spawn } from "node:child_process";

const baseUrl = "http://127.0.0.1:4173";
const server = spawn("npx", ["http-server", ".", "-p", "4173", "-c-1"], { stdio: "ignore" });
let browser;
try {
  // Wait for the HTTP server itself instead of relying on a fixed startup delay.
  const serverDeadline = Date.now() + 20_000;
  let serverReady = false;
  while (Date.now() < serverDeadline) {
    try {
      const response = await fetch(baseUrl + "/");
      if (response.ok) {
        serverReady = true;
        break;
      }
    } catch {
      // The server is still starting.
    }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  assert.ok(serverReady, "Local HTTP server did not become ready within 20 seconds");

  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));

  await page.goto(baseUrl + "/tentang.html", { waitUntil: "domcontentloaded" });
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

  // Visit every public and protected application route. Protected pages may
  // correctly redirect to the home page when CI has no authenticated session;
  // in either case the language runtime and saved language must remain valid.
  const routes = [
    "index.html",
    "dashboard.html",
    "settings.html",
    "display.html",
    "remote.html",
    "bantuan.html",
    "tentang.html"
  ];
  for (const route of routes) {
    await page.goto(baseUrl + "/" + route, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.TSI18n);
    const state = await page.evaluate(() => ({
      language: document.documentElement.lang,
      runtimeLanguage: window.TSI18n.getLanguage(),
      title: document.title,
      loadedDictionaries: Boolean(window.TS_LOCALES?.id && window.TS_LOCALES?.en)
    }));
    assert.equal(state.language, "en", route + " should retain English document language");
    assert.equal(state.runtimeLanguage, "en", route + " should retain English runtime language");
    assert.ok(state.loadedDictionaries, route + " should load both language dictionaries");
    assert.ok(state.title.trim(), route + " should have a non-empty title");
  }

  assert.deepEqual(pageErrors, [], "Browser pages should not emit uncaught JavaScript errors");
  console.log("Browser i18n smoke tests: PASS");
  console.log("Pages visited: " + routes.join(", "));
  console.log("Language switch, dynamic node translation, reload persistence, and runtime boot: PASS");
  console.log("Uncaught page errors: 0");
} finally {
  if (browser) await browser.close();
  server.kill();
}
