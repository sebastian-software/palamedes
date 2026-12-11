// `useState` is imported under another name so React hook lint rules do not mistake it.
import { defineNuxtPlugin, tryUseNuxtApp, useHead, useState as nuxtState } from "#app";
import { createServerI18nScope } from "@palamedes/runtime/server";
import { createBundledServerI18n } from "@palamedes/runtime/server/bundled";
import type { H3Event } from "h3";
import request from "#palamedes/request";

import { LOCALE_STATE_KEY, TIME_ZONE_ATTRIBUTE, resolveRequestI18n } from "./shared";

const scope = createServerI18nScope({
  requestKeyProvider: {
    id: Symbol.for("palamedes.nuxt.request"),
    get: () => tryUseNuxtApp()?.ssrContext?.event,
  },
});

export default defineNuxtPlugin({
  name: "palamedes",
  async setup(app) {
    // Nuxt types the event loosely unless Nitro's types are installed next to it.
    const event = app.ssrContext!.event as unknown as H3Event;
    const { locale, i18nOptions } = await resolveRequestI18n(request, event);
    // A fresh instance per request over the shared, immutable server catalog.
    const i18n = await createBundledServerI18n({ ...i18nOptions, locale });
    app.runWithContext(() => {
      scope.activate(i18n);
      // The client plugin reads the locale back from Nuxt's serialized state.
      nuxtState(LOCALE_STATE_KEY, () => locale);
      useHead({
        htmlAttrs: {
          lang: locale,
          ...(i18nOptions?.timeZone ? { [TIME_ZONE_ATTRIBUTE]: i18nOptions.timeZone } : {}),
        },
      });
    });
    // The Nitro plugin adds this locale's catalog import map to the response.
    event.context.palamedesLocale = locale;
  },
});
