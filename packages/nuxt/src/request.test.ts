import type { H3Event } from "h3";
import { describe, expect, it, vi } from "vitest";

import { defineRequestI18n } from "./request";
import { resolveRequestI18n } from "./runtime/shared";

const event = { path: "/?locale=de" } as H3Event;

describe("the request policy", () => {
  it("returns the policy unchanged", () => {
    const policy = { resolveLocale: () => "en" };

    expect(defineRequestI18n(policy)).toBe(policy);
  });

  it("resolves the locale and static i18n options", async () => {
    const policy = defineRequestI18n({
      resolveLocale: async () => "de",
      i18nOptions: { timeZone: "Europe/Berlin" },
    });

    await expect(resolveRequestI18n(policy, event)).resolves.toEqual({
      locale: "de",
      i18nOptions: { timeZone: "Europe/Berlin" },
    });
  });

  it("passes the event and the resolved locale to an i18nOptions function", async () => {
    const i18nOptions = vi.fn(() => ({ timeZone: "Asia/Tokyo" }));
    const policy = defineRequestI18n({ resolveLocale: () => "de", i18nOptions });

    const resolved = await resolveRequestI18n(policy, event);

    expect(i18nOptions).toHaveBeenCalledWith(event, "de");
    expect(resolved.i18nOptions).toEqual({ timeZone: "Asia/Tokyo" });
  });

  it("leaves the i18n options undefined when the policy has none", async () => {
    const resolved = await resolveRequestI18n({ resolveLocale: () => "en" }, event);

    expect(resolved).toEqual({ locale: "en", i18nOptions: undefined });
  });
});
