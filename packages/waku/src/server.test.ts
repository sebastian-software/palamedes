import path from "node:path";
import { Transform } from "node:stream";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createWakuCatalogDeliveryMiddleware } from "./server";

const deliveryOptions = vi.hoisted(() => [] as unknown[]);

vi.mock("@palamedes/vite-plugin/delivery", () => ({
  createViteCatalogDelivery(options: unknown) {
    deliveryOptions.push(options);
    return {
      getLocaleBinding: () => ({ locale: "en" }),
      createDocumentTransform: () =>
        new Transform({
          transform(chunk, _encoding, callback) {
            this.push(chunk);
            callback();
          },
        }),
    };
  },
}));

async function transformHtml(input: string, splitAt: number[], nonce?: string): Promise<string> {
  const bytes = Buffer.from(input, "utf8");
  const chunks: Uint8Array[] = [];
  let offset = 0;
  for (const end of [...splitAt, bytes.length]) {
    chunks.push(bytes.subarray(offset, end));
    offset = end;
  }
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
  const context = {
    req: { raw: new Request("https://example.test/") },
    res: new Response(body, { headers: { "content-type": "text/html; charset=utf-8" } }),
  } as Parameters<ReturnType<typeof createWakuCatalogDeliveryMiddleware>>[0];

  const middleware = createWakuCatalogDeliveryMiddleware({
    clientDirectory: "dist/public",
    resolveLocale: () => "en",
    ...(nonce ? { nonce } : {}),
  });
  await middleware(context, async () => {});
  return context.res.text();
}

async function driftHarness(html: string, development: boolean) {
  // The one-warning-per-process flag lives in module state.
  vi.resetModules();
  const { createWakuCatalogDeliveryMiddleware: create } = await import("./server");
  const middleware = create({
    clientDirectory: "dist/public",
    development,
    resolveLocale: () => "en",
  });
  const context = {
    req: { raw: new Request("https://example.test/") },
    res: new Response(html, { headers: { "content-type": "text/html" } }),
  } as Parameters<typeof middleware>[0];
  await middleware(context, async () => {});
  return context.res;
}

describe("Waku catalog document delivery", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("stays silent when the bootstrap entry is rewritten", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const response = await driftHarness(
      '<script id="_R_">import("/assets/index-abc.js")</script>',
      false,
    );
    await expect(response.text()).resolves.toContain("document-catalogs-ready-promise");
    expect(warn).not.toHaveBeenCalled();
  });

  it("stays silent for documents without the framework bootstrap", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const development of [false, true]) {
      const response = await driftHarness(
        '<p>import("/assets/index-x.js")</p><script>window.ok = true;</script>',
        development,
      );
      await expect(response.text()).resolves.toContain("window.ok");
    }
    expect(warn).not.toHaveBeenCalled();
  });

  it("warns once per process and keeps serving the page when production output drifts", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.resetModules();
    const { createWakuCatalogDeliveryMiddleware: create } = await import("./server");
    const middleware = create({
      clientDirectory: "dist/public",
      development: false,
      resolveLocale: () => "en",
    });
    const drifted = '<html><script id="_R_">startWaku("/assets/main-abc.js")</script></html>';
    for (let request = 0; request < 3; request += 1) {
      const context = {
        req: { raw: new Request("https://example.test/") },
        res: new Response(drifted, { headers: { "content-type": "text/html" } }),
      } as Parameters<typeof middleware>[0];
      await middleware(context, async () => {});
      await expect(context.res.text()).resolves.toContain("startWaku");
    }
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain("Waku");
  });

  it("warns instead of failing the page when development output drifts", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const response = await driftHarness(
      '<script id="_R_">startWaku("/assets/main-abc.js")</script>',
      true,
    );
    await expect(response.text()).resolves.toContain("startWaku");
    expect(warn).toHaveBeenCalledTimes(1);
    const message = String(warn.mock.calls[0]?.[0]);
    expect(message).toContain("@palamedes/waku");
    expect(message).toContain("entry import");
    expect(message).toContain("flash untranslated");
    expect(message).toContain("please report");
  });

  it("gates Waku 1.0.0-rc.4 development virtual entry bootstrap without warning", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const devBootstrap = `<script id="_R_">globalThis.__WAKU_HYDRATE__ = true;
globalThis.__WAKU_INITIAL_RSC__ = (() => {const e = {};return e;})();import("/@id/__x00__virtual:vite-rsc/entry-browser");
globalThis.__WAKU_ROUTER_PREFETCH__ = (path, callback) => {};
</script>`;
    const response = await driftHarness(devBootstrap, true);
    const output = await response.text();
    expect(output).toContain(
      '(globalThis[Symbol.for("palamedes.document-catalogs-ready-promise")] ? globalThis[Symbol.for("palamedes.document-catalogs-ready-promise")].then(() => import("/@id/__x00__virtual:vite-rsc/entry-browser")) : import("/@id/__x00__virtual:vite-rsc/entry-browser"))',
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it.each([
    "/app/@id/__x00__virtual:vite-rsc/entry-browser",
    "https://cdn.example.test/app/@id/__x00__virtual:vite-rsc/entry-browser",
  ])("gates Waku development virtual entry under the configured asset base: %s", async (source) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const response = await driftHarness(
      `<script id="_R_">import(${JSON.stringify(source)});</script>`,
      true,
    );
    const output = await response.text();
    expect(output).toContain(`.then(() => import(${JSON.stringify(source)}))`);
    expect(warn).not.toHaveBeenCalled();
  });

  it("still warns in production if a development virtual entry appears in the bootstrap", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const response = await driftHarness(
      '<script id="_R_">import("/@id/__x00__virtual:vite-rsc/entry-browser");</script>',
      false,
    );
    await expect(response.text()).resolves.toContain(
      'import("/@id/__x00__virtual:vite-rsc/entry-browser")',
    );
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("defaults clientDirectory to dist/public and forwards manifestName", () => {
    deliveryOptions.length = 0;
    vi.stubEnv("DEV", false);
    createWakuCatalogDeliveryMiddleware({ resolveLocale: () => "en" });
    createWakuCatalogDeliveryMiddleware({
      clientDirectory: "/srv/client",
      manifestName: "custom-manifest.json",
      development: true,
      resolveLocale: () => "en",
    });

    expect(deliveryOptions).toEqual([
      { clientDirectory: path.resolve(process.cwd(), "dist/public"), development: false },
      { clientDirectory: "/srv/client", development: true, manifestName: "custom-manifest.json" },
    ]);
  });

  it("decides the delivery mode from the Vite build, not from the runtime NODE_ENV", async () => {
    // Vite replaces `import.meta.env.DEV` in the server build; a custom server
    // may start that build without NODE_ENV, or a dev server may see it set.
    deliveryOptions.length = 0;
    vi.stubEnv("DEV", false);
    vi.stubEnv("NODE_ENV", undefined);
    createWakuCatalogDeliveryMiddleware({ resolveLocale: () => "en" });
    vi.stubEnv("DEV", true);
    vi.stubEnv("NODE_ENV", "production");
    createWakuCatalogDeliveryMiddleware({ resolveLocale: () => "en" });
    // An explicit option still overrides the build.
    createWakuCatalogDeliveryMiddleware({ development: false, resolveLocale: () => "en" });
    vi.stubEnv("DEV", false);
    createWakuCatalogDeliveryMiddleware({ development: true, resolveLocale: () => "en" });

    expect(
      deliveryOptions.map((options) => (options as { development: boolean }).development),
    ).toEqual([false, true, false, true]);
  });

  it("gates the Waku entry on the readiness promise in a production build without NODE_ENV", async () => {
    vi.stubEnv("DEV", false);
    vi.stubEnv("NODE_ENV", undefined);
    const middleware = createWakuCatalogDeliveryMiddleware({ resolveLocale: () => "en" });
    const context = {
      req: { raw: new Request("https://example.test/") },
      res: new Response(
        '<script id="_R_">import("/assets/index-abc.js").catch((err) => { throw err; });</script>',
        { headers: { "content-type": "text/html" } },
      ),
    };
    await middleware(context, async () => {});

    const output = await context.res.text();
    expect(output).toContain(
      'globalThis[Symbol.for("palamedes.document-catalogs-ready-promise")].then(() => import("/assets/index-abc.js"))',
    );
    expect(output).not.toContain("? globalThis[Symbol.for");
  });

  it("resolves a nonce function once from the request and the middleware context", async () => {
    const nonce = vi.fn(() => "context-nonce");
    const middleware = createWakuCatalogDeliveryMiddleware({ resolveLocale: () => "en", nonce });
    const context = {
      req: { raw: new Request("https://example.test/") },
      res: new Response("<html></html>", { headers: { "content-type": "text/html" } }),
    };

    await middleware(context, async () => {});
    await context.res.text();

    expect(nonce).toHaveBeenCalledTimes(1);
    expect(nonce).toHaveBeenCalledWith(context.req.raw, context);
  });

  it("rewrites a split UTF-8 Waku bootstrap without dropping bytes or the gate", async () => {
    const input = `prefix 😀 <script id="_R_">window.addEventListener('vite:preloadError', function (e) {
var key = 'waku:preload-error-build-id';
var canRetry = false;
if (!canRetry) {
return;
}
globalThis.__WAKU_INITIAL_RSC__ = true;
globalThis[Symbol.for("palamedes.document-catalogs-ready-promise")].then(() => import("/assets/index-abc.js")).catch((err) => {
throw err;
});</script> suffix`;
    const splitPattern = input.indexOf('import("/assets/index-abc.js")') + 10;
    const splitEmoji = Buffer.byteLength("prefix ", "utf8") + 1;
    const output = await transformHtml(input, [splitEmoji, splitPattern, splitPattern + 3]);

    expect(output).toContain("prefix 😀");
    expect(output).toMatch(
      /if \(globalThis\[Symbol\.for\("palamedes\.document-catalogs-ready"\)\] \|\| !globalThis\[Symbol\.for\("palamedes\.document-catalogs-ready-promise"\)\]/u,
    );
    expect(output).toContain("suffix");
  });

  it("rewrites the retry guard even when it streams long before the entry", async () => {
    const input = `<script id="_R_">prefix 😀 if (!canRetry) {\nreturn;\n} ${" ".repeat(1000)} import("/assets/index-abc.js") suffix</script>`;
    const bytes = Buffer.byteLength(input);
    const output = await transformHtml(
      input,
      Array.from({ length: bytes - 1 }, (_, index) => index + 1),
    );
    expect(output).not.toContain("if (!canRetry)");
    expect(output).toContain('if (globalThis[Symbol.for("palamedes.document-catalogs-ready")]');
    expect(output).toContain('.then(() => import("/assets/index-abc.js"))');
    expect(output).toContain("prefix 😀");
  });

  it("does not authorize arbitrary scripts with a host nonce", async () => {
    const input = `<script data-nonce="untrusted" data-label="${"x".repeat(1000)}">console.log("你好")</script>`;
    const bytes = Buffer.byteLength(input);
    const output = await transformHtml(
      input,
      Array.from({ length: bytes - 1 }, (_, index) => index + 1),
      "trusted",
    );
    expect(output).toBe(input);
    expect(output).toContain(`data-label="${"x".repeat(1000)}"`);
    expect(output).toContain('console.log("你好")');
  });

  it("keeps development Waku startup usable when the readiness promise is absent", async () => {
    const input =
      '<script id="_R_">import("/assets/index-dev.js").catch((err) => { throw err; });</script>';
    const middleware = createWakuCatalogDeliveryMiddleware({
      clientDirectory: "dist/public",
      development: true,
      resolveLocale: () => "en",
    });
    const bytes = new TextEncoder().encode(input);
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes);
        controller.close();
      },
    });
    const context = {
      req: { raw: new Request("https://example.test/") },
      res: new Response(body, { headers: { "content-type": "text/html" } }),
    } as Parameters<ReturnType<typeof createWakuCatalogDeliveryMiddleware>>[0];
    await middleware(context, async () => {});

    const output = await context.res.text();
    expect(output).toContain("globalThis[Symbol.for");
    expect(output).toContain("? globalThis[Symbol.for");
  });

  it("preserves ordinary inline scripts and existing framework nonces", async () => {
    const input =
      '<script>const source = "<script>"; const emoji = "😀";</script><script nonce="existing">window.ok = true;</script>';
    const output = await transformHtml(
      input,
      [Buffer.byteLength('<script>const emoji = "', "utf8") + 1],
      "nonce<&",
    );

    expect(output).toBe(input);
    expect(output).toContain('<script nonce="existing">');
    expect(output).toContain('const source = "<script>"; const emoji = "😀"');
  });
  it.each(["/app/assets/index-abc.js", "https://cdn.example.test/app/assets/index-abc.js"])(
    "gates a framework entry under the configured asset base: %s",
    async (source) => {
      const input = `<script id="_R_">import(${JSON.stringify(source)})</script>`;
      const bytes = Buffer.byteLength(input);
      const output = await transformHtml(
        input,
        Array.from({ length: bytes - 1 }, (_, index) => index + 1),
      );
      expect(output).toContain(`.then(() => import(${JSON.stringify(source)}))`);
    },
  );
  it("does not add a nonce to external scripts or application inline code", async () => {
    const input =
      '<script src="https://untrusted.example/script.js"></script><script>window.untrusted=true</script>';
    expect(await transformHtml(input, [12, 65], "trusted")).toBe(input);
  });
  it("preserves application scripts and rendered text resembling the framework bootstrap", async () => {
    const input = `<p>import("/assets/index-content.js")</p><script data-id="_R_">if (!canRetry) { return; } import("/assets/index-app.js")</script>`;
    const bytes = Buffer.byteLength(input);
    expect(
      await transformHtml(
        input,
        Array.from({ length: bytes - 1 }, (_, index) => index + 1),
      ),
    ).toBe(input);
  });

  it("forwards synchronous bootstrap transform errors through the response stream", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {
      throw new Error("waku warn sink failed");
    });
    const response = await driftHarness(
      '<script id="_R_">startWaku("/assets/main-abc.js")</script>',
      false,
    );

    await expect(response.text()).rejects.toThrow("waku warn sink failed");
  });
});
