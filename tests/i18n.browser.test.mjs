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
  // Match the Indonesian first-visit expectation: production detects language from device timezone.
  const context = await browser.newContext({ timezoneId: "Asia/Jakarta", locale: "id-ID" });
  const page = await context.newPage();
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

  // Verify the Dashboard's key room-management controls exist in the delivered HTML.
  const dashboardResponse = await fetch(baseUrl + "/dashboard.html");
  assert.equal(dashboardResponse.status, 200, "Dashboard document should be served successfully");
  const dashboardMarkup = await dashboardResponse.text();
  for (const id of ["roomGrid", "createRoom", "roomForm", "roomName", "roomDuration", "searchRooms", "activityFilter", "createActivity", "qrModal", "createDisplayPairCode"]) {
    assert.ok(dashboardMarkup.includes('id="' + id + '"') || dashboardMarkup.includes("id=\'" + id + "\'"), "Dashboard should include the " + id + " control");
  }

  // Verify that protected Dashboard access redirects unauthenticated visitors.
  await page.goto(baseUrl + "/dashboard.html", { waitUntil: "domcontentloaded" });
  await page.waitForURL(url => url.pathname.endsWith("/index.html"), { timeout: 5000 });
  assert.ok(new URL(page.url()).pathname.endsWith("/index.html"), "Unauthenticated Dashboard access should return to the home page");

  // Verify that protected Settings access also redirects unauthenticated visitors.
  await page.goto(baseUrl + "/settings.html", { waitUntil: "domcontentloaded" });
  await page.waitForURL(url => url.pathname.endsWith("/index.html"), { timeout: 5000 });
  assert.ok(new URL(page.url()).pathname.endsWith("/index.html"), "Unauthenticated Settings access should return to the home page");

  // Remote is token-gated rather than session-gated. Without a room token,
  // production should stay on the page and explain that the link is incomplete.
  await page.goto(baseUrl + "/remote.html", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => {
    const roomName = document.querySelector("#roomName");
    return roomName && roomName.textContent.trim().length > 0;
  });
  assert.ok(new URL(page.url()).pathname.endsWith("/remote.html"), "Remote without a token should remain on the Remote page");
  assert.notEqual(await page.locator("#roomName").innerText(), "", "Remote should show a missing-token message");

  // Exercise the authentication dialog's local open/close interactions.
  await page.goto(baseUrl + "/index.html", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.TSI18n && document.querySelector("#authOverlay"));
  const authOverlay = page.locator("#authOverlay");
  assert.equal(await authOverlay.getAttribute("aria-hidden"), "true", "Authentication dialog should start closed");
  await page.locator("#loginBtn").click();
  assert.equal(await authOverlay.getAttribute("aria-hidden"), "false", "Login should open the authentication dialog");
  assert.ok(await authOverlay.evaluate(el => el.classList.contains("open")), "Authentication dialog should expose its open state");
  await page.locator("#authClose").click();
  assert.equal(await authOverlay.getAttribute("aria-hidden"), "true", "Close button should dismiss the authentication dialog");
  await page.locator("#signupBtn").click();
  assert.equal(await authOverlay.getAttribute("aria-hidden"), "false", "Signup/login action should open the authentication dialog");
  await page.keyboard.press("Escape");
  assert.equal(await authOverlay.getAttribute("aria-hidden"), "true", "Escape should dismiss the authentication dialog");

  // Verify the lower-page signup CTA opens the same authentication dialog.
  await page.goto(baseUrl + "/index.html", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.querySelector("#ctaSignup") && document.querySelector("#authOverlay"));
  await page.locator("#ctaSignup").click();
  await page.waitForFunction(() => document.querySelector("#authOverlay")?.getAttribute("aria-hidden") === "false");
  assert.ok(await page.locator("#authOverlay").evaluate(el => el.classList.contains("open")), "Bottom signup CTA should open the authentication dialog");
  await page.locator("#authClose").click();
  assert.equal(await page.locator("#authOverlay").getAttribute("aria-hidden"), "true", "Authentication dialog should close after using the bottom signup CTA");

  // Verify the footer brand link returns visitors to the top of the home page.
  await page.goto(baseUrl + "/index.html", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.querySelector("footer .footer-brand"));
  await page.locator("footer .footer-brand").scrollIntoViewIfNeeded();
  assert.ok(await page.locator("footer .footer-brand").isVisible(), "Footer brand link should be visible");
  await page.locator("footer .footer-brand").click();
  await page.waitForFunction(() => window.scrollY < 20, { timeout: 5000 });
  assert.ok(await page.locator("header .brand").count(), "Home page header brand should remain available after returning to the top");

  // Verify desktop header navigation scrolls to each intended home-page section.
  await page.goto(baseUrl + "/index.html", { waitUntil: "domcontentloaded" });
  for (const item of [
    { href: "#features", target: "#features" },
    { href: "#demo", target: "#demo" },
    { href: "#how", target: "#how" }
  ]) {
    const link = page.locator("header .nav-links a[href='" + item.href + "']");
    await link.click();
    await page.waitForFunction(selector => {
      const target = document.querySelector(selector);
      return target && target.getBoundingClientRect().top < window.innerHeight;
    }, item.target, { timeout: 5000 });
    assert.ok(await page.locator(item.target).count(), "Header navigation should provide the " + item.href + " destination");
  }

  // Verify the home-page section anchors resolve to real, visible destinations.
  await page.goto(baseUrl + "/index.html", { waitUntil: "domcontentloaded" });
  for (const selector of ["#features", "#demo", "#how"]) {
    const target = page.locator(selector);
    assert.equal(await target.count(), 1, "Home page should contain exactly one " + selector + " destination");
    await target.scrollIntoViewIfNeeded();
    assert.ok(await target.isVisible(), "Home page destination " + selector + " should be visible after navigation");
  }

  // Exercise the public local demo timer controls in a real browser.
  await page.goto(baseUrl + "/index.html", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.TSI18n && document.querySelector("#demoClock") && document.querySelector("#startPause"));
  await page.locator('[data-min="1"]').click();
  assert.equal(await page.locator("#demoClock").innerText(), "01:00", "One-minute preset should update the demo timer");
  const initialProgressWidth = await page.locator("#progressBar").evaluate(el => el.style.width);
  assert.equal(initialProgressWidth, "100%", "Demo timer should start with a full progress bar");
  await page.locator("#startPause").click();
  await page.waitForFunction(() => document.querySelector("#demoClock")?.textContent !== "01:00", { timeout: 3000 });
  const runningTime = await page.locator("#demoClock").innerText();
  assert.match(runningTime, /^00:(5[0-9])$/, "Demo timer should count down after starting");
  const runningProgressWidth = await page.locator("#progressBar").evaluate(el => el.style.width);
  assert.ok(parseFloat(runningProgressWidth) < 100, "Demo timer progress should decrease while the timer runs");
  assert.ok(parseFloat(runningProgressWidth) > 0, "Demo timer progress should remain above zero before completion");
  await page.locator("#startPause").click();
  const pausedTime = await page.locator("#demoClock").innerText();
  const pausedProgressWidth = await page.locator("#progressBar").evaluate(el => el.style.width);
  await page.waitForTimeout(1200);
  assert.equal(await page.locator("#demoClock").innerText(), pausedTime, "Paused demo timer should stop counting down");
  assert.equal(await page.locator("#progressBar").evaluate(el => el.style.width), pausedProgressWidth, "Paused demo timer progress should remain stable");
  await page.locator("#resetBtn").click();
  assert.equal(await page.locator("#demoClock").innerText(), "01:00", "Reset should restore the selected duration");
  assert.equal(await page.locator("#progressBar").evaluate(el => el.style.width), "100%", "Reset should restore a full demo timer progress bar");
  await page.locator('[data-min="3"]').click();
  assert.equal(await page.locator("#demoClock").innerText(), "03:00", "Changing preset should update the timer duration");
  assert.equal(await page.locator("#statusText").innerText(), "READY TO START", "Reset/preset should return demo timer to ready state in the persisted English language");
  // Verify manual duration input normalization at the supported minimum and maximum.
  await page.locator("#minutes").fill("0");
  await page.locator("#minutes").dispatchEvent("change");
  assert.equal(await page.locator("#minutes").inputValue(), "1", "Manual duration should clamp values below one minute");
  assert.equal(await page.locator("#demoClock").innerText(), "01:00", "Minimum manual duration should set one minute");
  await page.locator("#minutes").fill("240");
  await page.locator("#minutes").dispatchEvent("change");
  assert.equal(await page.locator("#minutes").inputValue(), "180", "Manual duration should clamp values above 180 minutes");
  assert.equal(await page.locator("#demoClock").innerText(), "180:00", "Maximum manual duration should set 180 minutes");
  await page.locator("#minutes").fill("5");
  await page.locator("#minutes").dispatchEvent("change");
  assert.equal(await page.locator("#demoClock").innerText(), "05:00", "Manual duration should restore a valid selected duration");


  // Verify the demo fullscreen control using browser API stubs (no real
  // fullscreen permission or display device is required in headless CI).
  await page.evaluate(() => {
    let active = false;
    Object.defineProperty(document, "fullscreenElement", {
      configurable: true,
      get: () => active ? document.querySelector("#demo") : null
    });
    document.querySelector("#demo").requestFullscreen = async () => { active = true; };
    document.exitFullscreen = async () => { active = false; };
  });
  await page.locator("#fullscreenBtn").click();
  await page.waitForFunction(() => Boolean(document.fullscreenElement));
  assert.equal(await page.evaluate(() => document.fullscreenElement?.id), "demo", "Fullscreen control should enter demo fullscreen");
  await page.locator("#fullscreenBtn").click();
  await page.waitForFunction(() => !document.fullscreenElement);
  assert.equal(await page.evaluate(() => document.fullscreenElement), null, "Fullscreen control should exit demo fullscreen");

  // Verify mobile navigation opens, closes after choosing a section,
  // and responds to Escape without changing the production navigation code.
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileNav = page.locator("#mobileNav");
  await page.locator("#menuBtn").click();
  assert.ok(await mobileNav.evaluate(el => el.classList.contains("open")), "Mobile navigation should open from its menu button");
  await mobileNav.locator('a[href="#demo"]').click();
  assert.equal(await mobileNav.evaluate(el => el.classList.contains("open")), false, "Selecting a mobile navigation link should close the menu");
  await page.locator("#menuBtn").click();
  assert.ok(await mobileNav.evaluate(el => el.classList.contains("open")), "Mobile navigation should reopen");
  await page.keyboard.press("Escape");
  assert.equal(await mobileNav.evaluate(el => el.classList.contains("open")), false, "Escape should close mobile navigation");

  // Verify the home-page hero calls to action navigate to their intended
  // sections through the production smooth-scroll handlers.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(baseUrl + "/index.html", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.querySelector("#tryBtn") && document.querySelector("#learnBtn"));
  await page.locator("#tryBtn").click();
  await page.waitForFunction(() => window.scrollY > 0 && document.querySelector("#demo").getBoundingClientRect().top < window.innerHeight, { timeout: 5000 });
  assert.ok(await page.locator("#demo").count(), "Try demo CTA should target the demo section");
  await page.locator("#learnBtn").click();
  await page.waitForFunction(() => document.querySelector("#features").getBoundingClientRect().top < window.innerHeight, { timeout: 5000 });
  assert.ok(await page.locator("#features").count(), "Explore features CTA should target the features section");

  // Exercise the Display live-preview boot and incoming configuration message.
  await page.goto(baseUrl + "/display.html?preview=1", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.querySelector("#clock")?.textContent === "10:00");
  assert.equal(await page.locator("#name").innerText(), "Timer room name", "Display preview should use the translated default room name");
  await page.evaluate(() => window.postMessage({
    type: "TIMER_STUDIO_LIVE_PREVIEW",
    config: {
      name: "Uji Display",
      duration: 2,
      remaining: 120,
      activityName: "Tes Preview",
      displayConfig: { showActivity: false, showRoomName: false, showProgress: false, digitColor: "#ffcc00", style: "circle", font: "orbitron" }
    }
  }, location.origin));
  await page.waitForFunction(() => document.querySelector("#clock")?.textContent === "02:00");
  assert.equal(await page.locator("#name").isVisible(), false, "Display preview should apply room-name visibility");
  assert.equal(await page.locator("#activityCaption").isVisible(), false, "Display preview should apply activity visibility");
  assert.equal(await page.locator(".track").isVisible(), false, "Display preview should apply progress visibility");
  assert.equal(await page.locator(".stage").evaluate(el => el.style.getPropertyValue("--digit-color")), "#ffcc00", "Display preview should apply digit color");
  assert.equal(await page.locator(".stage").getAttribute("data-timer-style"), "circle", "Display preview should apply timer style");
  assert.equal(await page.locator(".stage").getAttribute("data-timer-font"), "orbitron", "Display preview should apply timer font");

  // Exercise real Display initialization with a locally stored room (no Supabase
  // account/token required). This path runs the production theme and audio UI.
  await page.addInitScript(() => {
    localStorage.setItem("timerstudio.rooms.browser-test-room", JSON.stringify([{
      id: "browser-test-room",
      name: "Browser Test Room",
      duration: 10,
      remaining: 600,
      status: "paused",
      endsAt: null,
      displayConfig: {}
    }]));
    localStorage.setItem("timerstudio.display.theme.browser-test-room", JSON.stringify({
      theme: "ocean",
      size: "huge",
      progress: false
    }));
  });
  await page.goto(baseUrl + "/display.html?room=browser-test-room", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.querySelector("#clock")?.textContent === "10:00");
  const displayThemeState = await page.locator(".stage").evaluate(stage => ({
    theme: stage.dataset.theme,
    size: stage.dataset.size,
    progress: stage.dataset.progress,
    trackDisplay: getComputedStyle(stage.querySelector(".track")).display,
    clockFontSize: getComputedStyle(stage.querySelector("#clock")).fontSize
  }));
  assert.equal(displayThemeState.theme, "ocean", "Display should restore the saved theme");
  assert.equal(displayThemeState.size, "huge", "Display should restore the saved digit size");
  assert.equal(displayThemeState.progress, "off", "Display should restore the saved progress setting");
  assert.equal(displayThemeState.trackDisplay, "none", "Disabled progress should be hidden by the real Display CSS");

  // The local-room fixture has no pairing token, so production correctly keeps
  // the Display stage behind the pairing screen. Reveal it to simulate pairing.
  const displayStage = page.locator(".stage");
  assert.equal(await displayStage.evaluate(stage => stage.hidden), true, "Unpaired Display should remain behind the pairing screen");
  await displayStage.evaluate(stage => { stage.hidden = false; });
  await page.locator("#pairingScreen").evaluate(screen => { screen.hidden = true; });

  // Verify that a cross-tab settings update is applied by the production storage listener.
  await page.evaluate(() => {
    const key = "timerstudio.display.theme.browser-test-room";
    const value = JSON.stringify({ theme: "forest", size: "large", progress: true });
    localStorage.setItem(key, value);
    window.dispatchEvent(new StorageEvent("storage", { key, newValue: value }));
  });
  const updatedDisplayState = await page.locator(".stage").evaluate(stage => ({
    theme: stage.dataset.theme,
    size: stage.dataset.size,
    progress: stage.dataset.progress,
    trackDisplay: getComputedStyle(stage.querySelector(".track")).display
  }));
  assert.equal(updatedDisplayState.theme, "forest", "Display should apply a changed theme from storage");
  assert.equal(updatedDisplayState.size, "large", "Display should apply a changed digit size from storage");
  assert.equal(updatedDisplayState.progress, "on", "Display should restore enabled progress");
  assert.notEqual(updatedDisplayState.trackDisplay, "none", "Enabled progress should be visible");

  // Exercise the real theme form and confirm it persists settings and applies
  // them to the live Display, not merely to a manually dispatched storage event.
  await page.locator("#themePanel").evaluate(panel => { panel.hidden = false; panel.style.setProperty("display", "grid", "important"); });
  await page.locator("#themeSelect").selectOption("ocean");
  await page.locator("#sizeSelect").selectOption("huge");
  await page.locator("#progressToggle").uncheck();
  await page.locator("#saveTheme").click();
  const savedTheme = await page.evaluate(() => JSON.parse(localStorage.getItem("timerstudio.display.theme.browser-test-room")));
  assert.deepEqual(savedTheme, { theme: "ocean", size: "huge", progress: false }, "Theme form should persist selected settings");
  assert.equal(await displayStage.getAttribute("data-theme"), "ocean");
  assert.equal(await displayStage.getAttribute("data-size"), "huge");
  assert.equal(await page.locator(".track").isVisible(), false, "Saved progress OFF should hide the progress bar");

  const soundToggle = page.locator("#notificationSoundToggle");
  assert.equal(await soundToggle.isVisible(), true, "Paired Display should expose the audio control");

  // Audio control state is testable in headless Chromium; actual audible output
  // still requires a real audio device and is intentionally not claimed here.
  assert.equal(await soundToggle.getAttribute("aria-pressed"), "false");
  await soundToggle.click();
  assert.equal(await soundToggle.getAttribute("aria-pressed"), "true", "Audio control should enable notification sound");
  await soundToggle.click();
  assert.equal(await soundToggle.getAttribute("aria-pressed"), "false", "Audio control should disable notification sound");

  // Verify paired Display theme settings apply through the production storage listener.
  const settingsKey = "timerstudio.display.theme.browser-test-room";
  const visualSettings = { theme: "forest", size: "large", progress: false };
  await page.evaluate(({ key, value }) => {
    const serialized = JSON.stringify(value);
    localStorage.setItem(key, serialized);
    window.dispatchEvent(new StorageEvent("storage", { key, newValue: serialized }));
  }, { key: settingsKey, value: visualSettings });
  const appliedSettings = await page.locator(".stage").evaluate(stage => ({
    theme: stage.dataset.theme,
    size: stage.dataset.size,
    progress: stage.dataset.progress,
    trackDisplay: getComputedStyle(stage.querySelector(".track")).display
  }));
  assert.equal(appliedSettings.theme, "forest", "Display should apply configured theme");
  assert.equal(appliedSettings.size, "large", "Display should apply configured digit size");
  assert.equal(appliedSettings.progress, "off", "Display should apply configured progress setting");
  assert.equal(appliedSettings.trackDisplay, "none", "Display should hide progress when configured OFF");

  // Verify the actual Display countdown advances for a locally stored running room.
  await page.addInitScript(() => {
    const endsAt = Date.now() + 30_000;
    localStorage.setItem("timerstudio.rooms.browser-running-room", JSON.stringify([{
      id: "browser-running-room",
      name: "Running Countdown Test",
      duration: 1,
      remaining: 30,
      status: "running",
      endsAt,
      displayConfig: {}
    }]));
  });
  await page.goto(baseUrl + "/display.html?room=browser-running-room", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.querySelector("#clock")?.textContent === "00:30");
  await page.waitForTimeout(1400);
  const runningDisplayTime = await page.locator("#clock").innerText();
  assert.match(runningDisplayTime, /^00:(2[0-9])$/, "Running Display should count down from its endsAt timestamp");
  assert.equal(await page.locator("#name").innerText(), "Running Countdown Test", "Display should load the locally stored running room");

  // Verify a paused Display room holds its remaining time instead of counting down.
  await page.addInitScript(() => {
    localStorage.setItem("timerstudio.rooms.browser-paused-room", JSON.stringify([{
      id: "browser-paused-room",
      name: "Paused Countdown Test",
      duration: 1,
      remaining: 45,
      status: "paused",
      endsAt: null,
      displayConfig: {}
    }]));
  });
  await page.goto(baseUrl + "/display.html?room=browser-paused-room", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.querySelector("#clock")?.textContent === "00:45");
  await page.waitForTimeout(1400);
  assert.equal(await page.locator("#clock").innerText(), "00:45", "Paused Display should preserve remaining time without counting down");
  assert.match(await page.locator("#state").innerText(), /active|paused|aktif|dijeda/i, "Paused Display should show a non-running active state");

  // Verify a finished Display room remains at zero and reports the finished state.
  // Use an isolated browser context so earlier init scripts/storage fixtures cannot leak into this case.
  const finishedContext = await browser.newContext();
  const finishedPage = await finishedContext.newPage();
  await finishedPage.addInitScript(() => {
    localStorage.setItem("timerstudio.rooms.browser-finished-room", JSON.stringify([{
      id: "browser-finished-room",
      name: "Finished Countdown Test",
      duration: 1,
      remaining: 0,
      status: "finished",
      endsAt: null,
      displayConfig: {}
    }]));
  });
  await finishedPage.goto(baseUrl + "/display.html?room=browser-finished-room", { waitUntil: "domcontentloaded" });
  await finishedPage.waitForFunction(() => document.querySelector("#clock")?.textContent === "00:00");
  assert.equal(await finishedPage.locator("#name").innerText(), "Finished Countdown Test", "Display should load the locally stored finished room");
  await finishedPage.waitForFunction(() => /finished|selesai|time is up|waktu habis/i.test(document.querySelector("#state")?.textContent || ""), { timeout: 3000 });
  const finishedState = await finishedPage.locator("#state").innerText();
  const finishedDiagnostics = await finishedPage.evaluate(() => ({
    roomKeys: Object.keys(localStorage).filter(key => key.startsWith("timerstudio.rooms.")),
    roomRecords: Object.keys(localStorage).filter(key => key.startsWith("timerstudio.rooms.")).map(key => ({ key, value: localStorage.getItem(key) })),
    language: document.documentElement.lang,
    clock: document.querySelector("#clock")?.textContent,
    state: document.querySelector("#state")?.textContent
  }));
  assert.match(finishedState, /finished|selesai|time is up|waktu habis/i, "Finished Display should report the finished state in the active language; diagnostics: " + JSON.stringify(finishedDiagnostics));
  await finishedPage.waitForTimeout(1400);
  assert.equal(await finishedPage.locator("#clock").innerText(), "00:00", "Finished Display should remain at zero");
  await finishedContext.close();

  // Check Display fit-to-viewport behavior across representative portrait and landscape sizes.
  for (const viewport of [
    { name: "phone portrait", width: 390, height: 844 },
    { name: "phone landscape", width: 844, height: 390 },
    { name: "tablet portrait", width: 768, height: 1024 },
    { name: "desktop landscape", width: 1440, height: 900 }
  ]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.waitForTimeout(100);
    const layout = await page.evaluate(() => {
      const stage = document.querySelector(".stage");
      const timer = document.querySelector(".stage .timer");
      const rect = timer.getBoundingClientRect();
      return {
        viewportWidth: innerWidth,
        viewportHeight: innerHeight,
        documentWidth: document.documentElement.scrollWidth,
        documentHeight: document.documentElement.scrollHeight,
        timerLeft: rect.left,
        timerRight: rect.right,
        timerTop: rect.top,
        timerBottom: rect.bottom,
        stageHeight: stage.getBoundingClientRect().height,
        stageTop: stage.getBoundingClientRect().top,
        timerHeight: rect.height,
        timerCss: { display: getComputedStyle(timer).display, flex: getComputedStyle(timer).flex, minHeight: getComputedStyle(timer).minHeight, height: getComputedStyle(timer).height, position: getComputedStyle(timer).position },
        children: Array.from(timer.children).map(el => ({ id: el.id, className: el.className, top: el.getBoundingClientRect().top, bottom: el.getBoundingClientRect().bottom, height: el.getBoundingClientRect().height, display: getComputedStyle(el).display }))
      };
    });
    assert.ok(layout.documentWidth <= layout.viewportWidth, viewport.name + " should not scroll horizontally");
    assert.ok(layout.documentHeight <= layout.viewportHeight, viewport.name + " should not scroll vertically");
    assert.ok(layout.timerLeft >= -1 && layout.timerRight <= layout.viewportWidth + 1, viewport.name + " timer card should fit horizontally");
    assert.ok(layout.timerTop >= -1 && layout.timerBottom <= layout.stageHeight + 1, viewport.name + " timer card should fit vertically: " + JSON.stringify(layout));
  }


  // Exercise authenticated Dashboard room CRUD against an isolated in-memory
  // Supabase-compatible mock. No production account or database is contacted.
  const dashboardContext = await browser.newContext();
  const dashboardPage = await dashboardContext.newPage();
  const dashboardErrors = [];
  dashboardPage.on("pageerror", error => dashboardErrors.push(error.message));
  await dashboardPage.route("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2", route => route.fulfill({
    status: 200,
    contentType: "application/javascript",
    body: `
      (() => {
        const store = { timer_rooms: [], activities: [], user_preferences: [], user_profiles: [] };
        const user = { id: "ci-dashboard-user", email: "ci@example.test", user_metadata: { full_name: "CI Dashboard" } };
        class Query {
          constructor(table) { this.table=table; this.op="select"; this.filters=[]; this.payload=null; this.returnRows=false; }
          select() { this.returnRows=true; return this; }
          eq(k,v) { this.filters.push([k,v]); return this; }
          order() { return this; }
          maybeSingle() { const rows=this.rows(); return Promise.resolve({data:rows[0]||null,error:null}); }
          insert(value) { this.op="insert"; this.payload=value; return this; }
          upsert(value) { this.op="upsert"; this.payload=value; return this; }
          delete() { this.op="delete"; return this; }
          rows() { return (store[this.table]||[]).filter(row=>this.filters.every(([k,v])=>row[k]===v)); }
          single() { const rows=this.apply(); return Promise.resolve({data:rows[0]||null,error:null}); }
          apply() {
            const rows=store[this.table]||(store[this.table]=[]);
            if(this.op==="insert") { const values=Array.isArray(this.payload)?this.payload:[this.payload]; rows.push(...values.map(v=>({...v,created_at:v.created_at||new Date().toISOString()}))); return values; }
            if(this.op==="upsert") { const values=Array.isArray(this.payload)?this.payload:[this.payload]; for(const v of values){const i=rows.findIndex(x=>x.id&&x.id===v.id||x.user_id&&x.user_id===v.user_id);if(i>=0)rows[i]={...rows[i],...v};else rows.push({...v});} return values; }
            if(this.op==="delete") { const matched=this.rows(); store[this.table]=rows.filter(row=>!matched.includes(row)); return matched; }
            return this.rows();
          }
          then(resolve,reject) { try { resolve(Promise.resolve({data:this.apply(),error:null})); } catch(e) { reject(e); } }
        }
        window.__dashboardMockStore=store;
        window.supabase={createClient:()=>({
          auth:{getSession:async()=>({data:{session:{user}},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:async()=>({error:null})},
          from:(table)=>new Query(table),
          rpc:async(name,args)=> name==="get_or_create_timer_room_access_tokens"?({data:[{display_token:"ci-display-token",remote_token:"ci-remote-token"}],error:null}):({data:0,error:null}),
          channel:()=>({on(){return this},subscribe(){return this}})
        })};
      })();
    `
  }));
  await dashboardPage.route("https://unpkg.com/@supabase/supabase-js@2", route => route.fulfill({status:200,contentType:"application/javascript",body:""}));
  await dashboardPage.route("https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js", route => route.fulfill({status:200,contentType:"application/javascript",body:""}));
  await dashboardPage.goto(baseUrl + "/dashboard.html", { waitUntil: "domcontentloaded" });
  await dashboardPage.waitForFunction(() => Boolean(window.__dashboardMockStore && document.querySelector("#roomGrid .room-card[data-id]")), { timeout: 12000 });
  await dashboardPage.locator("#createRoom").click();
  await dashboardPage.waitForFunction(() => document.querySelector("#createModal")?.classList.contains("open"));
  await dashboardPage.locator("#roomName").fill("CI CRUD Room");
  await dashboardPage.locator("#roomDuration").fill("7");
  await dashboardPage.locator("#roomForm button[type=submit]").click();
  await dashboardPage.waitForFunction(() => Array.from(document.querySelectorAll("#roomGrid .room-card .room-name")).some(el => el.textContent === "CI CRUD Room"));
  let crudRecord = await dashboardPage.evaluate(() => window.__dashboardMockStore.timer_rooms.find(row => row.name === "CI CRUD Room"));
  assert.ok(crudRecord, "Dashboard create should persist a new room through Supabase upsert");
  assert.equal(crudRecord.duration_seconds, 420, "Created room should persist the selected duration");
  const crudCard = dashboardPage.locator("#roomGrid .room-card").filter({ has: dashboardPage.locator(".room-name", { hasText: "CI CRUD Room" }) });
  await crudCard.locator("[data-room-duration]").fill("9");
  await crudCard.locator("[data-room-duration]").dispatchEvent("change");
  await crudCard.locator('[data-act="save-preset"]').click();
  await dashboardPage.waitForFunction(() => window.__dashboardMockStore.timer_rooms.some(row => row.name === "CI CRUD Room" && row.duration_seconds === 540));
  crudRecord = await dashboardPage.evaluate(() => window.__dashboardMockStore.timer_rooms.find(row => row.name === "CI CRUD Room"));
  assert.ok(crudRecord, "Dashboard room settings should update the room in Supabase");
  assert.equal(crudRecord.duration_seconds, 540, "Updated room duration should persist");
  const updatedCard = dashboardPage.locator("#roomGrid .room-card").filter({ has: dashboardPage.locator(".room-name", { hasText: "CI CRUD Room" }) });
  await updatedCard.locator('[data-act="delete"]').click();
  await dashboardPage.locator("#confirmDeleteRoom").click();
  await dashboardPage.waitForFunction(() => !Array.from(document.querySelectorAll("#roomGrid .room-card .room-name")).some(el => el.textContent === "CI CRUD Room Updated"));
  assert.equal(await dashboardPage.evaluate(() => window.__dashboardMockStore.timer_rooms.some(row => row.name === "CI CRUD Room")), false, "Dashboard delete should remove the room from Supabase");
  assert.deepEqual(dashboardErrors, [], "Authenticated Dashboard CRUD should not emit uncaught JavaScript errors");
  await dashboardContext.close();

  assert.deepEqual(pageErrors, [], "Browser pages should not emit uncaught JavaScript errors");
  console.log("Browser i18n smoke tests: PASS");
  console.log("Pages visited: " + routes.join(", "));
  console.log("Language switch, dynamic node translation, reload persistence, and runtime boot: PASS");
  console.log("Uncaught page errors: 0");
  console.log("Demo timer preset, start, pause, reset: PASS");
} finally {
  if (browser) await browser.close();
  server.kill();
}
