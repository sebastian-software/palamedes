import { getI18n, resetI18nRuntime, type I18nInstance } from "@palamedes/runtime";
import type { H3Event } from "h3";
import { afterEach, describe, expect, it, vi } from "vitest";

import { runWithI18n } from "./server";

// The Vite plugin supplies the generated catalogs in a real Nitro build.
vi.mock("@palamedes/runtime/server/bundled", () => ({
  async createBundledServerI18n(options: { locale: string; timeZone?: string }) {
    await Promise.resolve();
    return createTestI18n(options.locale, options.timeZone);
  },
}));

function unusedRenderMessage(): never {
  throw new Error("renderMessage is not used by these tests.");
}

function createTestI18n(locale: string, timeZone = "UTC"): I18nInstance {
  return {
    number: unusedRenderMessage,
    date: unusedRenderMessage,
    locale,
    _: (message: string) => `${locale}[${timeZone}]:${message}`,
    load() {},
    activate() {},
    renderMessage: unusedRenderMessage,
  };
}

afterEach(() => {
  resetI18nRuntime();
});

const eventFor = (path: string) => ({ path }) as H3Event;

/** Two requests meet here, so the second starts before the first resumes. */
function createRendezvous() {
  let arrivals = 0;
  let release!: () => void;
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  return async () => {
    arrivals += 1;
    if (arrivals === 2) release();
    await ready;
  };
}

describe("runWithI18n", () => {
  it("runs the handler with the request policy's locale and options across awaits", async () => {
    const seen = await runWithI18n(eventFor("/api/proof?locale=de"), async () => {
      const before = getI18n()._("Saved");
      await Promise.resolve();
      return [before, getI18n()._("Saved")];
    });

    expect(seen).toEqual(["de[Europe/Berlin]:Saved", "de[Europe/Berlin]:Saved"]);
  });

  it("keeps overlapping handlers on their own locale", async () => {
    const meet = createRendezvous();
    const handler = (path: string) =>
      runWithI18n(eventFor(path), async () => {
        await meet();
        return getI18n().locale;
      });

    await expect(
      Promise.all([handler("/api/proof?locale=de"), handler("/api/proof?locale=en")]),
    ).resolves.toEqual(["de", "en"]);
  });

  it("returns a synchronous handler result", async () => {
    await expect(runWithI18n(eventFor("/api/proof"), () => getI18n().locale)).resolves.toBe("en");
  });
});
