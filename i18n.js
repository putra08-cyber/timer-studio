/* TIMER STUDIO i18n foundation. Load locales/id.js and locales/en.js before this file. */
(function (global) {
  "use strict";
  const STORAGE_KEY = "timerStudioLanguage";
  const SUPPORTED = ["id", "en"];
  const dictionaries = global.TS_LOCALES || {};
  const cleanLanguage = value => SUPPORTED.includes(String(value || "").toLowerCase()) ? String(value).toLowerCase() : "id";
  let language = "id";

  try {
    const stored = global.localStorage.getItem(STORAGE_KEY);
    language = cleanLanguage(stored);
  } catch (_) {
    language = "id";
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
    if (!scope || !scope.querySelectorAll) return;
    scope.querySelectorAll("[data-i18n]").forEach(node => {
      node.textContent = t(node.getAttribute("data-i18n"));
    });
    scope.querySelectorAll("[data-i18n-placeholder]").forEach(node => {
      node.setAttribute("placeholder", t(node.getAttribute("data-i18n-placeholder")));
    });
    scope.querySelectorAll("[data-i18n-title]").forEach(node => {
      node.setAttribute("title", t(node.getAttribute("data-i18n-title")));
    });
    scope.querySelectorAll("[data-i18n-aria-label]").forEach(node => {
      node.setAttribute("aria-label", t(node.getAttribute("data-i18n-aria-label")));
    });
  }

  function setLanguage(value, options) {
    language = cleanLanguage(value);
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
    supportedLanguages: SUPPORTED.slice()
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      document.documentElement.lang = language;
      apply();
    }, { once: true });
  } else {
    document.documentElement.lang = language;
    apply();
  }
})(window);
