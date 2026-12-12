import { getI18n, resetI18nRuntime, type I18nInstance } from "@palamedes/runtime";
import { afterEach, describe, expect, it, vi } from "vitest";

import { recorded, resetNuxtApp } from "../../test/nuxt-app";
import nitroPlugin from "./nitro";
import serverPlugin from "./plugin.server";

// The Vite plugin supplies the generated catalogs in a real application build.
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
  resetNuxtApp();
});

type TestEvent = { path: string; context: Record<string, unknown> };
type ServerSetup = (app: {
  ssrContext: { event: TestEvent };
  runWithContext<Result>(work: () => Result): Result;
}) => Promise<void>;

async function renderRequest(path: string) {
  const event: TestEvent = { path, context: {} };
  const app = {
    ssrContext: { event },
    runWithContext: <Result>(work: () => Result) => work(),
  };
  recorded.app = app;
  await (serverPlugin as unknown as { setup: ServerSetup }).setup(app);
  return event;
}

describe("the Nuxt server plugin", () => {
  it("activates the request's i18n instance and publishes its locale", async () => {
    const event = await renderRequest("/?locale=de");

    expect(getI18n()._("Hello")).toBe("de[Europe/Berlin]:Hello");
    // The client plugin reads the state; the Nitro plugin reads the context.
    expect(recorded.state.get("palamedes.locale")).toBe("de");
    expect(event.context.palamedesLocale).toBe("de");
    expect(recorded.head).toEqual([
      { htmlAttrs: { lang: "de", "data-palamedes-time-zone": "Europe/Berlin" } },
    ]);
  });
});

type RenderResponse = { body: unknown };
type RenderHook = (response: RenderResponse, context: { event: TestEvent }) => Promise<void>;

function renderResponseHook(): RenderHook {
  let hook: RenderHook | undefined;
  const nitroApp = {
    hooks: {
      hook(name: string, callback: RenderHook) {
        if (name === "render:response") hook = callback;
      },
    },
  };
  (nitroPlugin as unknown as (app: typeof nitroApp) => void)(nitroApp);
  if (!hook) throw new Error("The Nitro plugin did not register render:response.");
  return hook;
}

describe("the Nitro plugin", () => {
  const document =
    '<!doctype html><html lang="de"><head><title>Demo</title></head><body></body></html>';

  it("passes rendered documents through catalog delivery", async () => {
    const response: RenderResponse = { body: document };

    await renderResponseHook()(response, {
      event: { path: "/", context: { palamedesLocale: "de" } },
    });

    // A development build has no import map; it receives the catalog error listener.
    expect(response.body).toContain("palamedes:catalogError");
    expect(response.body).toContain("<title>Demo</title>");
  });

  it("leaves responses without a resolved locale alone", async () => {
    const response: RenderResponse = { body: document };

    await renderResponseHook()(response, { event: { path: "/", context: {} } });

    expect(response.body).toBe(document);
  });

  it("leaves bodies that are not HTML documents alone", async () => {
    const hook = renderResponseHook();
    const context = { event: { path: "/", context: { palamedesLocale: "de" } } };
    const fragment: RenderResponse = { body: "<p>partial</p>" };
    const stream: RenderResponse = { body: new ReadableStream() };

    await hook(fragment, context);
    await hook(stream, context);

    expect(fragment.body).toBe("<p>partial</p>");
    expect(stream.body).toBeInstanceOf(ReadableStream);
  });
});
