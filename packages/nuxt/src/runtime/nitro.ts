import { Readable } from "node:stream";

import { createViteCatalogDelivery } from "@palamedes/vite-plugin/delivery";
import type { NitroAppPlugin } from "nitropack";
import bindings from "#palamedes/catalog-bindings";

// Bindings are embedded at build time; deployed output has no build-directory dependency.
const delivery = createViteCatalogDelivery({ clientDirectory: ".", development: !bindings });

const plugin: NitroAppPlugin = (app) => {
  app.hooks.hook("render:response", async (response, { event }) => {
    const locale: unknown = event.context.palamedesLocale;
    if (
      typeof locale !== "string" ||
      typeof response.body !== "string" ||
      !response.body.includes("</head>")
    ) {
      return;
    }
    const binding = bindings?.[locale] ?? null;
    const stream = Readable.from([response.body]).pipe(delivery.createDocumentTransform(binding));
    let html = "";
    for await (const chunk of stream) html += String(chunk);
    response.body = html;
  });
};

export default plugin;
