/* TIMER STUDIO i18n foundation. Load locales/id.js and locales/en.js before this file. */
(function (global) {
  "use strict";
  const STORAGE_KEY = "timerStudioLanguage";
  const SUPPORTED = ["id", "en"];
  const dictionaries = global.TS_LOCALES || {};
  const cleanLanguage = value => SUPPORTED.includes(String(value || "").toLowerCase()) ? String(value).toLowerCase() : "id";
  function detectVisitorLanguage() {
    // Static hosting has no trustworthy server-side country header.
    // Use the visitor's device timezone as the primary country/region signal,
    // then the browser's regional language as a fallback.
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      const indonesiaTimezones = ["Asia/Jakarta", "Asia/Pontianak", "Asia/Makassar", "Asia/Jayapura"];
      if (indonesiaTimezones.includes(timezone)) return "id";
      if (timezone) return "en";
    } catch (_) {}

    try {
      const locales = Array.isArray(global.navigator?.languages) && global.navigator.languages.length
        ? global.navigator.languages
        : [global.navigator?.language || ""];
      const hasIndonesianRegion = locales.some(locale => /^id(?:-|$)/i.test(String(locale)));
      return hasIndonesianRegion ? "id" : "en";
    } catch (_) {
      return "en";
    }
  }

  let language = detectVisitorLanguage();
  let hasExplicitLanguage = false;
  try {
    const stored = global.localStorage.getItem(STORAGE_KEY);
    if (stored !== null && stored !== "") {
      language = cleanLanguage(stored);
      hasExplicitLanguage = true;
    }
  } catch (_) {
    // If storage is unavailable, use automatic detection for this session.
  }

  function lookup(dictionary, key) {
    if (!dictionary || !Object.prototype.hasOwnProperty.call(dictionary, key)) return "";
    const value = dictionary[key];
    return typeof value === "string" ? value.trim() : "";
  }

  function t(key, variables) {
    const idText = lookup(dictionaries.id, key);
    const activeText = language === "id" ? idText : lookup(dictionaries[language], key);
    let result = activeText || idText;
    if (!result) {
      if (global.console && typeof global.console.warn === "function") {
        global.console.warn("[TIMER STUDIO i18n] Missing dictionary key:", key);
      }
      result = String(key || "Teks belum tersedia");
    }
    if (variables && typeof variables === "object") {
      Object.keys(variables).forEach(name => {
        result = result.split("{" + name + "}").join(String(variables[name]));
      });
    }
    return result;
  }

  function apply(root) {
    const scope = root || document;
    if (!scope) return;
    const selectors = [
      ["data-i18n", node => { /* Text is updated below so nested icons remain intact. */ }],
      ["data-i18n-placeholder", node => { node.setAttribute("placeholder", t(node.getAttribute("data-i18n-placeholder"))); }],
      ["data-i18n-title", node => { node.setAttribute("title", t(node.getAttribute("data-i18n-title"))); }],
      ["data-i18n-aria-label", node => { node.setAttribute("aria-label", t(node.getAttribute("data-i18n-aria-label"))); }]
    ];
    selectors.forEach(([attribute, update]) => {
      if (scope.nodeType === 1 && scope.hasAttribute(attribute)) update(scope);
      if (typeof scope.querySelectorAll === "function") {
        scope.querySelectorAll("[" + attribute + "]").forEach(update);
      }
    });
    const textNodes = [];
    if (scope.nodeType === 1 && scope.hasAttribute("data-i18n")) textNodes.push(scope);
    if (typeof scope.querySelectorAll === "function") {
      scope.querySelectorAll("[data-i18n]").forEach(node => textNodes.push(node));
    }
    textNodes.forEach(node => {
      const key = node.getAttribute("data-i18n");
      const directText = Array.from(node.childNodes).find(child => child.nodeType === 3 && child.nodeValue.trim());
      if (directText) directText.nodeValue = t(key);
      else node.insertBefore(document.createTextNode(t(key)), node.firstChild);
    });
  }

  function observeDynamicContent() {
    if (!global.MutationObserver || !document.body) return;
    const observer = new MutationObserver(records => {
      records.forEach(record => {
        record.addedNodes.forEach(node => {
          if (node.nodeType === 1) apply(node);
        });
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  function setLanguage(value, options) {
    language = cleanLanguage(value);
    hasExplicitLanguage = true;
    try {
      global.localStorage.setItem(STORAGE_KEY, language);
    } catch (_) {
      /* Storage may be unavailable; the current page still uses the selected language. */
    }
    document.documentElement.lang = language;
    apply();
    global.dispatchEvent(new CustomEvent("timerstudio:languagechange", { detail: { language } }));
    return language;
  }

  global.TSI18n = Object.freeze({
    t,
    apply,
    setLanguage,
    getLanguage: () => language,
    storageKey: STORAGE_KEY,
    supportedLanguages: SUPPORTED.slice(),
    isLanguageManuallySelected: () => hasExplicitLanguage,
    detectVisitorLanguage
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      document.documentElement.lang = language;
      apply();
      observeDynamicContent();
    }, { once: true });
  } else {
    document.documentElement.lang = language;
    apply();
    observeDynamicContent();
  }
})(window);
