// Imported under another name so React hook lint rules do not mistake it.
import { defineNuxtPlugin, useState as nuxtState } from "#app";
import { createI18n } from "@palamedes/core";
import { initializeClientI18n } from "@palamedes/runtime/internal";

import { LOCALE_STATE_KEY } from "./shared";

export default defineNuxtPlugin({
  name: "palamedes",
  setup() {
    const locale = nuxtState<string>(LOCALE_STATE_KEY).value;
    if (document.documentElement.lang !== locale) {
      throw new Error("Nuxt hydration locale does not match the document catalog.");
    }
    initializeClientI18n(locale, () =>
      createI18n({ locale, timeZone: document.documentElement.dataset.palamedesTimeZone }),
    );
  },
});
