/**
 * Capture snippet for the in-app browser (tools.browser.evaluate or
 * tools.onlook.evaluate_in_frame). Returns a JSON string with the pen source.
 *
 * Why: codepen.io answers 403 to plain HTTP clients, but loads fine in a real
 * browser. `textarea#init-data` holds the pen payload; `__item` carries the
 * three editors plus preprocessors and head.
 *
 * Usage:
 *   1. browser.tabs.open({ url: "<pen url>" })
 *   2. browser.evaluate({ tabID, expression: <this file, as one expression> })
 *   3. write the returned value to components_examples/<slug>/capture.json
 */
(() => {
  const out = { html: "", css: "", js: "", head: "", js_library: "", css_pre_processor: "none", js_pre_processor: "none", title: document.title, url: location.href };

  const readInit = () => {
    const ta = document.querySelector("textarea#init-data");
    if (!ta) return null;
    try {
      const data = JSON.parse(ta.value);
      const item = typeof data.__item === "string" ? JSON.parse(data.__item) : data.__item;
      return item || null;
    } catch {
      return null;
    }
  };

  const readEditors = () => {
    const mirrors = [...document.querySelectorAll(".CodeMirror")];
    return mirrors.map((el) => {
      try {
        return (el.CodeMirror && el.CodeMirror.getValue()) || "";
      } catch {
        return "";
      }
    });
  };

  const item = readInit();
  if (item) {
    out.html = item.html || "";
    out.css = item.css || "";
    out.js = item.js || "";
    out.head = item.head || "";
    out.js_library = item.js_library || "";
    out.css_pre_processor = item.css_pre_processor || "none";
    out.js_pre_processor = item.js_pre_processor || "none";
    out.title = item.title || out.title;
  } else {
    const editors = readEditors();
    out.html = editors[0] || "";
    out.css = editors[1] || "";
    out.js = editors[2] || "";
  }

  if (!out.html && !out.css && !out.js) {
    const body = document.body ? document.body.innerHTML : "";
    out.html = body.slice(0, 40000);
    out.warning = "no pen payload found; captured rendered body only";
  }

  return JSON.stringify(out);
})();
