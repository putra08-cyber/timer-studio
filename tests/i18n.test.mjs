import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), "utf8");
const jsFiles = [
  "../app.js", "../dashboard.js", "../settings.js", "../display.js",
  "../remote.js", "../remote-fullscreen.js", "../sidebar.js", "../bantuan.js",
  "../i18n.js", "../locales/id.js", "../locales/en.js"
];
for (const file of jsFiles) {
  new vm.Script(read(file), { filename: file });
}

const storage = new Map([["timerStudioLanguage", "en"]]);
const listeners = new Map();
let observerCallback;
const document = {
  readyState: "loading",
  body: {},
  documentElement: { lang: "" },
  querySelectorAll: () => [],
  createTextNode: (nodeValue) => ({ nodeType: 3, nodeValue }),
  addEventListener: (name, callback) => listeners.set(name, callback)
};
class MutationObserver {
  constructor(callback) { observerCallback = callback; }
  observe() {}
}
class CustomEvent {
  constructor(type, init = {}) { this.type = type; this.detail = init.detail; }
}
const window = {
  TS_LOCALES: {},
  localStorage: {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value)
  },
  console: { warn() {} },
  dispatchEvent: (event) => { window.lastEvent = event; },
  MutationObserver
};
const context = vm.createContext({ window, document, MutationObserver, CustomEvent, console });
vm.runInContext(read("../locales/id.js"), context, { filename: "locales/id.js" });
vm.runInContext(read("../locales/en.js"), context, { filename: "locales/en.js" });
vm.runInContext(read("../i18n.js"), context, { filename: "i18n.js" });
listeners.get("DOMContentLoaded")();

const id = window.TS_LOCALES.id;
const en = window.TS_LOCALES.en;
assert.ok(id && en, "Both dictionaries must load");
assert.deepEqual(Object.keys(id).sort(), Object.keys(en).sort(), "ID and EN keys must match");
assert.equal(window.TSI18n.getLanguage(), "en", "Saved English preference must load");
assert.equal(window.TSI18n.t("common.save"), "Save", "English translation must resolve");
assert.equal(window.TSI18n.t("missing.test"), "missing.test", "Missing key must not return blank");
assert.equal(window.TSI18n.t("dash.msg.presetApplied", { name: "Minimal" }).includes("{name}"), false, "Variables must interpolate");

window.TSI18n.setLanguage("id");
assert.equal(window.TSI18n.t("common.save"), "Simpan", "Language switch must update translations");
assert.equal(storage.get("timerStudioLanguage"), "id", "Language switch must persist");
assert.equal(document.documentElement.lang, "id", "Document language must update");
assert.equal(window.lastEvent.type, "timerstudio:languagechange", "Language change event must dispatch");

const dynamicNode = {
  nodeType: 1,
  attributes: { "data-i18n": "common.help" },
  childNodes: [{ nodeType: 3, nodeValue: "Help" }],
  hasAttribute(key) { return key in this.attributes; },
  getAttribute(key) { return this.attributes[key]; },
  setAttribute(key, value) { this.attributes[key] = value; },
  querySelectorAll() { return []; },
  insertBefore(node) { this.childNodes.unshift(node); }
};
observerCallback([{ addedNodes: [dynamicNode] }]);
assert.equal(dynamicNode.childNodes[0].nodeValue, "Pusat Bantuan", "Newly inserted content must translate");

console.log("TIMER STUDIO i18n tests: PASS");
console.log(`Dictionary entries: ${Object.keys(id).length} ID / ${Object.keys(en).length} EN`);
console.log(`JavaScript syntax checks: ${jsFiles.length} files`);

const pages = ["index.html", "dashboard.html", "settings.html", "display.html", "remote.html", "bantuan.html", "tentang.html"];
const translatedRefs = new Set();
for (const page of pages) {
  const html = read("../" + page);
  assert.ok(html.includes("locales/id.js"), page + " must load Indonesian dictionary");
  assert.ok(html.includes("locales/en.js"), page + " must load English dictionary");
  assert.ok(html.includes("i18n.js"), page + " must load i18n runtime");
  assert.match(html, /<title[^>]*data-i18n="[^"]+"/, page + " title must be translated");
  const idPos = html.indexOf("locales/id.js");
  const enPos = html.indexOf("locales/en.js");
  const runtimePos = html.indexOf("i18n.js");
  assert.ok(idPos < enPos && enPos < runtimePos, page + " must load dictionaries before i18n runtime");
  for (const match of html.matchAll(/data-i18n(?:-placeholder|-title|-aria-label)?=["']([^"']+)["']/g)) translatedRefs.add(match[1]);
}
for (const file of ["../app.js", "../dashboard.js", "../settings.js", "../display.js", "../remote.js", "../remote-fullscreen.js", "../sidebar.js", "../bantuan.js"]) {
  const source = read(file);
  for (const match of source.matchAll(/TSI18n\.t\(["']([^"']+)["']/g)) translatedRefs.add(match[1]);
}
for (const key of translatedRefs) {
  assert.ok(Object.hasOwn(id, key), "Missing Indonesian translation: " + key);
  assert.ok(Object.hasOwn(en, key), "Missing English translation: " + key);
}

const settingsHtml = read("../settings.html");
assert.ok(settingsHtml.includes('<option value="id" data-i18n="settings.language.indonesian">'), "Indonesian option must preserve id and translated label");
assert.ok(settingsHtml.includes('<option value="en" data-i18n="settings.language.english">'), "English option must preserve en and translated label");
const settingsSource = read("../settings.js");
assert.ok(settingsSource.includes('window.TSI18n.setLanguage(prefs.appearance.language||"id")'), "Saved language preference must be applied by Settings");

const remoteSource = read("../remote.js");
assert.ok(remoteSource.includes("setInterval(()=>{if(room)paint()},250)"), "Remote paint interval must remain 250ms");
assert.ok(remoteSource.includes("setInterval(()=>{refresh()},5000)"), "Remote room refresh must remain 5s");
assert.ok(remoteSource.includes("setInterval(()=>{syncClock()},2000)"), "Remote clock calibration must remain 2s");

console.log("HTML pages checked: " + pages.length);
console.log("Translation references checked: " + translatedRefs.size);
console.log("Remote core intervals: PASS");

