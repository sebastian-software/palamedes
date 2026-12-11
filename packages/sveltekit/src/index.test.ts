import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { getI18n, resetI18nRuntime, type I18nInstance } from "@palamedes/runtime";
import type { RequestEvent } from "@sveltejs/kit";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createSvelteKitI18n, type CreateSvelteKitI18nOptions } from "./index";

// The Vite plugin supplies the generated catalogs in a real server build.
vi.mock("@palamedes/runtime/server/bundled", () => ({
  async createBundledServerI18n(options: { locale: string; timeZone?: string }) {
    await Promise.resolve();
    if (options.locale === "fr") throw new Error("catalog fr is unavailable");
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

const fixtureDirectories: string[] = [];

afterEach(async () => {
  resetI18nRuntime();
  await Promise.all(
    fixtureDirectories.splice(0).map((directory) => rm(directory, { recursive: true })),
  );
});

/** The part of SvelteKit's request event the adapter and these resolvers read. */
function createEvent(url: string): RequestEvent {
  return { url: new URL(url), request: new Request(url), locals: {} } as unknown as RequestEvent;
}

function localeFromEvent(event: RequestEvent): string {
  return event.url.searchParams.get("locale") ?? "en";
}

const DOCUMENT =
  '<!doctype html><html lang="en"><head><title>Demo</title></head><body></body></html>';

function htmlResponse(body = DOCUMENT): Response {
  return new Response(body, {
    headers: { "content-type": "text/html", "content-length": String(body.length), etag: '"a"' },
  });
}

function createI18n(options: Partial<CreateSvelteKitI18nOptions> = {}) {
  return createSvelteKitI18n({
    resolveLocale: localeFromEvent,
    catalogDelivery: { development: true },
    ...options,
  });
}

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

async function createClientDirectory(): Promise<string> {
  const clientDirectory = await mkdtemp(path.join(os.tmpdir(), "palamedes-sveltekit-client-"));
  fixtureDirectories.push(clientDirectory);
  await writeFile(
    path.join(clientDirectory, "palamedes-split-manifest.json"),
    JSON.stringify({
      locales: ["en", "de"],
      importMaps: { en: "palamedes-importmap.en.json", de: "palamedes-importmap.de.json" },
      chunkImports: {},
    }),
  );
  for (const locale of ["en", "de"]) {
    await writeFile(
      path.join(clientDirectory, `palamedes-importmap.${locale}.json`),
      JSON.stringify({ imports: { "#pmds/root": `/assets/root.${locale}.js` } }),
    );
  }
  return clientDirectory;
}

describe("createSvelteKitI18n", () => {
  it("runs the request inside its i18n scope across awaits", async () => {
    const { handle } = createI18n({ i18nOptions: { timeZone: "Europe/Berlin" } });
    const seen: string[] = [];

    await handle({
      event: createEvent("https://example.test/?locale=de"),
      async resolve() {
        seen.push(getI18n()._("Hello"));
        await Promise.resolve();
        seen.push(getI18n()._("Hello"));
        return new Response("ok");
      },
    });

    expect(seen).toEqual(["de[Europe/Berlin]:Hello", "de[Europe/Berlin]:Hello"]);
  });

  it("keeps overlapping requests on their own locale", async () => {
    const { handle } = createI18n();
    const meet = createRendezvous();
    const render = (url: string) =>
      handle({
        event: createEvent(url),
        async resolve() {
          await meet();
          return new Response(getI18n().locale);
        },
      });

    const [german, english] = await Promise.all([
      render("https://example.test/?locale=de"),
      render("https://example.test/?locale=en"),
    ]);

    expect(await german.text()).toBe("de");
    expect(await english.text()).toBe("en");
  });

  it("passes the event and the resolved locale to an i18nOptions function", async () => {
    const i18nOptions = vi.fn(() => ({ timeZone: "Asia/Tokyo" }));
    const { handle } = createI18n({ i18nOptions });
    const event = createEvent("https://example.test/?locale=de");

    const response = await handle({
      event,
      resolve: async () => new Response(getI18n()._("Hello")),
    });

    expect(i18nOptions).toHaveBeenCalledWith(event, "de");
    expect(await response.text()).toBe("de[Asia/Tokyo]:Hello");
  });

  it("writes the request locale and time zone to the document", async () => {
    const { handle } = createI18n({ i18nOptions: { timeZone: "Europe/Berlin" } });

    const response = await handle({
      event: createEvent("https://example.test/?locale=de"),
      resolve: async () => htmlResponse(),
    });
    const html = await response.text();

    expect(html).toContain('<html data-palamedes-time-zone="Europe/Berlin" lang="de">');
    expect(html).toContain("<title>Demo</title>");
    // The transform changes the body, so the stale validators must go.
    expect(response.headers.get("content-length")).toBeNull();
    expect(response.headers.get("etag")).toBeNull();
    expect(response.headers.get("content-type")).toBe("text/html");
  });

  it("adds the locale's import map to a production document", async () => {
    const clientDirectory = await createClientDirectory();
    const { handle } = createI18n({ catalogDelivery: { clientDirectory, development: false } });

    const response = await handle({
      event: createEvent("https://example.test/?locale=de"),
      resolve: async () => htmlResponse(),
    });
    const html = await response.text();

    expect(html).toContain('<script type="importmap">');
    expect(html).toContain("/assets/root.de.js");
    expect(html).not.toContain("/assets/root.en.js");
    expect(html).toContain('<html lang="de">');
  });

  it("keeps the status of a transformed document", async () => {
    const { handle } = createI18n();

    const response = await handle({
      event: createEvent("https://example.test/missing"),
      resolve: async () =>
        new Response(DOCUMENT, { status: 404, headers: { "content-type": "text/html" } }),
    });

    expect(response.status).toBe(404);
    expect(await response.text()).toContain('<html lang="en">');
  });

  it("returns responses that are not HTML unchanged", async () => {
    const { handle } = createI18n();
    const json = Response.json({ ok: true });

    const response = await handle({
      event: createEvent("https://example.test/api/proof"),
      resolve: async () => json,
    });

    expect(response).toBe(json);
  });

  it("leaves documents alone when the host delivers catalogs itself", async () => {
    const { handle } = createI18n({ catalogDelivery: false });
    const document = htmlResponse();

    const response = await handle({
      event: createEvent("https://example.test/?locale=de"),
      resolve: async () => document,
    });

    expect(response).toBe(document);
  });

  it("rejects the request when the locale's catalog cannot be loaded", async () => {
    const { handle } = createI18n();
    const resolve = vi.fn(async () => new Response("unreachable"));

    await expect(
      handle({ event: createEvent("https://example.test/?locale=fr"), resolve }),
    ).rejects.toThrow("catalog fr is unavailable");
    expect(resolve).not.toHaveBeenCalled();
  });
});
