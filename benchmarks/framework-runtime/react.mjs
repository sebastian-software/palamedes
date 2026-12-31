import { createElement, useLayoutEffect } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { renderToString } from "react-dom/server.browser";
import { createI18n } from "@palamedes/core/compiled";
import { setClientI18n } from "@palamedes/runtime";
import { Trans } from "@palamedes/react/compiled";
import { messages } from "virtual:catalog";

const i18n = createI18n({ locale: "en" });
i18n.load("en", messages);
setClientI18n(i18n);
let root;
let host;
let lastComponent;
function rows(tick) {
  return Array.from({ length: 500 }, (_, index) => {
    const component = createElement("strong");
    if (index === 499) lastComponent = new WeakRef(component);
    return createElement(Trans, {
      key: index,
      id: "row",
      values: { name: `Person ${index}`, count: (tick % 5) + 1 },
      components: { 0: component },
    });
  });
}
function Hydrated({ children, onReady }) {
  useLayoutEffect(onReady, [onReady]);
  return children;
}
globalThis.benchmark = {
  retainedComponent() {
    return lastComponent?.deref() !== undefined;
  },
  mount() {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    flushSync(() => root.render(rows(0)));
  },
  update(tick) {
    flushSync(() => root.render(rows(tick)));
  },
  probe() {
    return { text: host.textContent, tags: host.querySelectorAll("strong").length };
  },
  async hydrate() {
    const html = renderToString(rows(0));
    let hydrateMs = 0;
    // The first pass warms up the hydration path; the second one is reported.
    for (let pass = 0; pass < 2; pass += 1) {
      const container = document.createElement("div");
      container.innerHTML = html;
      document.body.append(container);
      const errors = [];
      const start = performance.now();
      const hydrated = await new Promise((resolve) => {
        const instance = hydrateRoot(
          container,
          createElement(Hydrated, { onReady: () => resolve(instance) }, rows(0)),
          { onRecoverableError: (error) => errors.push(error) },
        );
      });
      hydrateMs = performance.now() - start;
      if (errors.length > 0) throw errors[0];
      flushSync(() => hydrated.unmount());
      container.remove();
    }
    const parsed = document.createElement("div");
    parsed.innerHTML = html;
    const walker = document.createTreeWalker(
      parsed,
      NodeFilter.SHOW_TEXT | NodeFilter.SHOW_COMMENT,
    );
    let textAndCommentNodes = 0;
    while (walker.nextNode()) textAndCommentNodes += 1;
    return {
      hydrateMs,
      htmlBytes: new TextEncoder().encode(html).length,
      textAndCommentNodes,
    };
  },
  unmount() {
    flushSync(() => root.unmount());
    host.remove();
    host = undefined;
    root = undefined;
  },
};
