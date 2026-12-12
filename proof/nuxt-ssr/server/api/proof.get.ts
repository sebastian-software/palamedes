import { setTimeout } from "node:timers/promises";
import { defineEventHandler, getQuery } from "h3";
import { t } from "@palamedes/core/macro";
import { runWithI18n } from "@palamedes/nuxt/server";
import { getI18n } from "@palamedes/runtime";

export default defineEventHandler((event) =>
  runWithI18n(event, async () => {
    const locale = getI18n().locale;
    await setTimeout(Math.min(40, Math.max(0, Number(getQuery(event).delay) || 0)));
    return {
      locale,
      before: locale,
      after: getI18n().locale,
      message: t`Server query confirmed locale ${locale}.`,
    };
  }),
);
