import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import react from "@vitejs/plugin-react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { build, createServer, type Rollup, type ViteDevServer } from "vite";

import { createI18n, defineCompiledCatalog } from "@palamedes/core";
import { defineLocaleControls } from "@palamedes/core/locale";
import {
  createSvelteKitReroute,
  createTanStackRewrite,
  defineRoute,
  expandLocalizedRoutes,
  type RouteManifest,
  type RouteManifestData,
} from "@palamedes/core/routes";
import { resetI18nRuntime, setServerI18nGetter } from "@palamedes/runtime";

import { palamedes } from "./index";

const fixtureDirectories: string[] = [];
let activeServer: ViteDevServer | undefined;

afterEach(async () => {
  resetI18nRuntime();
  await activeServer?.close();
  activeServer = undefined;
  await Promise.all(
    fixtureDirectories
      .splice(0)
      .map((directory) => rm(directory, { force: true, recursive: true })),
  );
});

describe("Palamedes Vite localized routes (`palamedes:routes`) and MDX slugs", () => {
  it("imposes strictly zero overhead when an app does not import palamedes:routes", async () => {
    const root = await createRouteFixture({
      // Deliberately invalid URL Slug: if route manifest compilation ran eagerly,
      // this build would fail with `[route-slug-invalid]`.
      extraDePo: '\nmsgctxt "URL Slug"\nmsgid "broken"\nmsgstr "invalid/slug"\n',
      extraEnPo: '\nmsgctxt "URL Slug"\nmsgid "broken"\nmsgstr ""\n',
    });

    await writeFile(
      path.join(root, "src/entry.ts"),
      'import { t } from "@palamedes/core/macro";\nexport function greeting() { return t`Welcome to our storefront`; }\n',
    );

    const output = (await build({
      configFile: false,
      logLevel: "silent",
      root,
      plugins: [palamedes({ configPath: path.join(root, "palamedes.yaml"), mdx: false })],
      build: {
        write: false,
        rollupOptions: {
          external: [/^@palamedes\//u],
          input: path.join(root, "src/entry.ts"),
        },
      },
    })) as Rollup.RollupOutput;

    const allChunkCode = output.output
      .filter((item): item is Rollup.OutputChunk => item.type === "chunk")
      .map((chunk) => chunk.code)
      .join("\n");

    expect(allChunkCode).not.toContain("createRouteManifest");
    expect(allChunkCode).not.toContain("routeManifestData");
    expect(allChunkCode).not.toContain("segmentsByLocale");
    expect(allChunkCode).not.toContain("@palamedes/core/routes");
    expect(allChunkCode).not.toContain("palamedes:routes");
  });

  it("compiles palamedes:routes lazily with zero UI strings and integrates with router and SEO helpers", async () => {
    const root = await createRouteFixture({ mixedSourceCatalog: true });

    await writeFile(
      path.join(root, "src/routes-entry.ts"),
      'import routeManifest, { routeManifestData } from "palamedes:routes";\n' +
        "export { routeManifest, routeManifestData };\n" +
        "export default routeManifest;\n",
    );

    const outDir = path.join(root, "dist-routes");
    const output = (await build({
      configFile: false,
      logLevel: "silent",
      root,
      plugins: [palamedes({ configPath: path.join(root, "palamedes.yaml"), mdx: false })],
      build: {
        outDir,
        minify: false,
        ssr: path.join(root, "src/routes-entry.ts"),
        rollupOptions: {
          external: [/^@palamedes\//u],
          output: {
            format: "esm",
            entryFileNames: "routes-entry.mjs",
          },
        },
      },
    })) as Rollup.RollupOutput;

    const entryChunk = output.output.find(
      (item): item is Rollup.OutputChunk =>
        item.type === "chunk" && item.fileName === "routes-entry.mjs",
    );
    expect(entryChunk).toBeDefined();
    expect(entryChunk!.code).toContain("@palamedes/core/routes");
    expect(entryChunk!.code).toContain("createRouteManifest");
    expect(entryChunk!.code).toContain("routeManifestData");
    // Zero UI strings or ICU formatters in the emitted route manifest module.
    expect(entryChunk!.code).not.toContain("Welcome to our storefront");
    expect(entryChunk!.code).not.toContain("Willkommen in unserem Shop");
    expect(entryChunk!.code).not.toContain("Intl.");

    const builtModule = (await import(
      `${pathToFileURL(path.join(outDir, "routes-entry.mjs")).href}?t=${Date.now()}`
    )) as {
      default: RouteManifest<"en" | "de">;
      routeManifest: RouteManifest<"en" | "de">;
      routeManifestData: RouteManifestData<"en" | "de">;
    };

    expect(builtModule.default).toBe(builtModule.routeManifest);
    expect(builtModule.routeManifestData).toEqual({
      locales: ["en", "de"],
      sourceLocale: "en",
      segmentsByLocale: {
        en: { about: "about", impressum: "imprint", products: "products" },
        de: { about: "ueber-uns", impressum: "impressum", products: "produkte" },
      },
    });

    const manifest = builtModule.routeManifest;
    const controls = defineLocaleControls({
      locales: ["en", "de"] as const,
      defaultLocale: "en",
      protocol: "https",
    });

    // End-to-end TanStack Router/Start rewrite
    const tanstack = createTanStackRewrite(manifest, controls);
    expect(
      (tanstack.input({ url: new URL("https://example.com/de/produkte/widget") }) as URL).pathname,
    ).toBe("/de/products/widget");
    expect(
      (tanstack.output({ url: new URL("https://example.com/de/products/widget") }) as URL).pathname,
    ).toBe("/de/produkte/widget");

    // End-to-end SvelteKit reroute
    const reroute = createSvelteKitReroute(manifest, controls);
    expect(reroute({ url: new URL("https://example.com/de/produkte/widget") })).toBe(
      "/products/widget",
    );
    expect(reroute({ url: new URL("https://example.com/en/imprint") })).toBe("/impressum");

    // End-to-end static route config expansion (React Router `app/routes.ts`)
    const expanded = expandLocalizedRoutes(manifest, [
      { id: "product", path: defineRoute("/products/:slug"), file: "routes/product.tsx" },
      { id: "legal", path: defineRoute("/impressum"), file: "routes/legal.tsx" },
    ]);
    expect(expanded.map((entry) => ({ id: entry.id, path: entry.path }))).toEqual([
      { id: "en:product", path: "/en/products/:slug" },
      { id: "en:legal", path: "/en/imprint" },
      { id: "de:product", path: "/de/produkte/:slug" },
      { id: "de:legal", path: "/de/impressum" },
    ]);

    // End-to-end SEO links & mismatch suggestions using per-page `alternates()`
    const pathnames = manifest.alternates("/products/widget");
    expect(pathnames).toEqual({
      en: "/products/widget",
      de: "/produkte/widget",
    });
    expect(
      controls.seoLinks({
        locale: "de",
        pathname: "/produkte/widget",
        pathnames,
      }),
    ).toEqual([
      { rel: "canonical", href: "/de/produkte/widget" },
      { rel: "alternate", hrefLang: "en", href: "/en/products/widget" },
      { rel: "alternate", hrefLang: "de", href: "/de/produkte/widget" },
      { rel: "alternate", hrefLang: "x-default", href: "/en/products/widget" },
    ]);
    expect(
      controls.suggest({
        currentLocale: "en",
        acceptLanguageHeader: "de-DE,de;q=0.9",
        pathname: "/en/products/widget",
        pathnames,
      }),
    ).toMatchObject({
      recommendedLocale: "de",
      recommendedUrl: "/de/produkte/widget",
    });
  });

  it("fails the build with structured diagnostics when palamedes:routes compiles invalid or colliding slugs", async () => {
    const root = await createRouteFixture({
      extraEnPo:
        '\nmsgctxt "URL Slug"\nmsgid "goods"\nmsgstr ""\n\nmsgctxt "URL Slug"\nmsgid "broken"\nmsgstr ""\n',
      extraDePo:
        '\nmsgctxt "URL Slug"\nmsgid "goods"\nmsgstr "Produkte"\n\nmsgctxt "URL Slug"\nmsgid "broken"\nmsgstr "bad/slug"\n',
    });

    await writeFile(
      path.join(root, "src/routes-entry.ts"),
      'export { default } from "palamedes:routes";\n',
    );

    await expect(
      build({
        configFile: false,
        logLevel: "silent",
        root,
        plugins: [palamedes({ configPath: path.join(root, "palamedes.yaml"), mdx: false })],
        build: {
          write: false,
          rollupOptions: {
            external: [/^@palamedes\//u],
            input: path.join(root, "src/routes-entry.ts"),
          },
        },
      }),
    ).rejects.toThrow(
      /route-slug-invalid.*route-slug-collision|route-slug-collision.*route-slug-invalid/su,
    );
  });

  it("forwards mdx.extractSlugs from palamedes.yaml for explicit frontmatter and filename-stem fallback slugs", async () => {
    const root = await createRouteFixture({
      mdxExtractSlugs: true,
      extraEnPo:
        '\nmsgctxt "URL Slug"\nmsgid "getting-started"\nmsgstr ""\n\nmsgctxt "URL Slug"\nmsgid "installation"\nmsgstr ""\n\nmsgid "Getting Started"\nmsgstr ""\n\nmsgid "Install Guide"\nmsgstr ""\n',
      extraDePo:
        '\nmsgctxt "URL Slug"\nmsgid "getting-started"\nmsgstr "erste-schritte"\n\nmsgctxt "URL Slug"\nmsgid "installation"\nmsgstr "einrichtung"\n\nmsgid "Getting Started"\nmsgstr "Erste Schritte"\n\nmsgid "Install Guide"\nmsgstr "Einrichtungsanleitung"\n',
    });

    await mkdir(path.join(root, "src/docs/installation"), { recursive: true });
    await writeFile(
      path.join(root, "src/docs/start.mdx"),
      "---\nslug: getting-started\n---\n\n# Getting Started\n",
    );
    await writeFile(path.join(root, "src/docs/installation/index.mdx"), "# Install Guide\n");
    await writeFile(
      path.join(root, "src/entry.ts"),
      'import { frontmatter as explicitFrontmatter, getTranslatedFrontmatter as getExplicitTranslated } from "./docs/start.mdx";\n' +
        'import { frontmatter as fallbackFrontmatter, getTranslatedFrontmatter as getFallbackTranslated } from "./docs/installation/index.mdx";\n' +
        'import routeManifest from "palamedes:routes";\n' +
        "export { explicitFrontmatter, getExplicitTranslated, fallbackFrontmatter, getFallbackTranslated, routeManifest };\n",
    );

    const outDir = path.join(root, "dist-mdx");
    await build({
      configFile: false,
      logLevel: "silent",
      root,
      plugins: [palamedes({ configPath: path.join(root, "palamedes.yaml") }), react()],
      build: {
        outDir,
        minify: false,
        ssr: path.join(root, "src/entry.ts"),
        rollupOptions: {
          external: [/^@palamedes\//u, /^react(?:\/|$)/u],
          output: {
            format: "esm",
            entryFileNames: "mdx-entry.mjs",
          },
        },
      },
    });

    const built = (await import(
      `${pathToFileURL(path.join(outDir, "mdx-entry.mjs")).href}?t=${Date.now()}`
    )) as {
      explicitFrontmatter: Record<string, string>;
      getExplicitTranslated: () => Record<string, string>;
      fallbackFrontmatter: Record<string, string>;
      getFallbackTranslated: () => Record<string, string>;
      routeManifest: RouteManifest<"en" | "de">;
    };

    expect(built.explicitFrontmatter.slug).toBe("getting-started");
    expect(built.fallbackFrontmatter.slug).toBe("installation");
    expect(built.routeManifest.localizePath("/docs/getting-started", "de")).toBe(
      "/docs/erste-schritte",
    );
    expect(built.routeManifest.localizePath("/docs/installation", "de")).toBe("/docs/einrichtung");

    // Execute getTranslatedFrontmatter() against compiled DE catalog IDs via getI18n()
    const { compileCatalogArtifact } = await import("@palamedes/core-node");
    const artifact = compileCatalogArtifact(
      {
        rootDir: root,
        locales: ["en", "de"],
        sourceLocale: "en",
        catalogs: [{ path: "locales/{locale}", include: ["src"] }],
      },
      path.join(root, "locales/de.po"),
    );
    const i18n = createI18n({ locale: "de" });
    i18n.load("de", defineCompiledCatalog(artifact.messages));
    setServerI18nGetter(() => i18n);

    expect(built.getExplicitTranslated().slug).toBe("erste-schritte");
    expect(built.getFallbackTranslated().slug).toBe("einrichtung");
  });

  it("supports enabling mdx.extractSlugs through the Vite plugin mdx option", async () => {
    const root = await createRouteFixture({
      mdxExtractSlugs: false,
      extraEnPo: '\nmsgctxt "URL Slug"\nmsgid "pricing"\nmsgstr ""\n\nmsgid "Pricing"\nmsgstr ""\n',
      extraDePo:
        '\nmsgctxt "URL Slug"\nmsgid "pricing"\nmsgstr "preise"\n\nmsgid "Pricing"\nmsgstr "Preise"\n',
    });

    await writeFile(path.join(root, "src/pricing.mdx"), "# Pricing\n");
    const output = (await build({
      configFile: false,
      logLevel: "silent",
      root,
      plugins: [
        palamedes({
          configPath: path.join(root, "palamedes.yaml"),
          mdx: { extractSlugs: true },
        }),
        react(),
      ],
      build: {
        write: false,
        ssr: path.join(root, "src/pricing.mdx"),
        rollupOptions: {
          external: [/^@palamedes\//u, /^react(?:\/|$)/u],
        },
      },
    })) as Rollup.RollupOutput;

    const chunk = output.output.find((item): item is Rollup.OutputChunk => item.type === "chunk");
    expect(chunk?.code).toContain('"slug": "pricing"');
    expect(chunk?.code).toContain("getTranslatedFrontmatter");
  });

  it("invalidates palamedes:routes in dev mode only when loaded in Vite's module graph", async () => {
    const root = await createRouteFixture();
    const dePoPath = path.join(root, "locales/de.po");

    activeServer = await createServer({
      configFile: false,
      envFile: false,
      logLevel: "silent",
      root,
      cacheDir: path.join(root, ".vite"),
      plugins: [
        palamedes({ configPath: path.join(root, "palamedes.yaml"), mdx: false }),
        {
          name: "external-palamedes",
          resolveId(id) {
            if (id.startsWith("@palamedes/")) return { id, external: true };
          },
        },
      ],
      optimizeDeps: { noDiscovery: true },
      server: {
        middlewareMode: true,
        hmr: false,
        watch: {
          usePolling: true,
          interval: 20,
          awaitWriteFinish: { stabilityThreshold: 50, pollInterval: 10 },
        },
      },
    });

    // Before loading `palamedes:routes`, editing `de.po` must not load or compile it.
    expect(activeServer.moduleGraph.getModuleById("\0palamedes:routes")).toBeUndefined();
    await writeFile(
      dePoPath,
      'msgid ""\nmsgstr ""\n"Language: de\\n"\n\n' +
        'msgid "Welcome to our storefront"\nmsgstr "Willkommen"\n\n' +
        'msgctxt "URL Slug"\nmsgid "products"\nmsgstr "produkte"\n\n' +
        'msgctxt "URL Slug"\nmsgid "about"\nmsgstr "ueber-uns"\n',
    );
    expect(activeServer.moduleGraph.getModuleById("\0palamedes:routes")).toBeUndefined();

    // Now load `palamedes:routes` into Vite's module graph.
    const initial = await activeServer.transformRequest("palamedes:routes");
    expect(initial?.code).toContain('"products":"produkte"');

    const routesModule = activeServer.moduleGraph.getModuleById("\0palamedes:routes");
    if (!routesModule) {
      throw new Error("Expected \\0palamedes:routes to be registered in Vite's module graph");
    }

    activeServer.watcher.add(dePoPath);
    await expect
      .poll(() => activeServer?.watcher.getWatched()[path.join(root, "locales")], {
        timeout: 5000,
      })
      .toContain("de.po");

    const previousInvalidation = routesModule.lastInvalidationTimestamp;
    await writeFile(
      dePoPath,
      'msgid ""\nmsgstr ""\n"Language: de\\n"\n\n' +
        'msgid "Welcome to our storefront"\nmsgstr "Willkommen"\n\n' +
        'msgctxt "URL Slug"\nmsgid "products"\nmsgstr "artikel"\n\n' +
        'msgctxt "URL Slug"\nmsgid "about"\nmsgstr "ueber-uns"\n',
    );

    await expect
      .poll(() => routesModule.lastInvalidationTimestamp, { timeout: 5000 })
      .toBeGreaterThan(previousInvalidation);

    const updated = await activeServer.transformRequest("palamedes:routes");
    expect(updated?.code).toContain('"products":"artikel"');
    expect(updated?.code).not.toContain('"products":"produkte"');
  }, 15_000);

  it("hotUpdate skips invalidation when palamedes:routes is not loaded and invalidates when loaded", async () => {
    const root = await createRouteFixture();
    const dePoPath = path.join(root, "locales/de.po");
    const plugins = palamedes({ configPath: path.join(root, "palamedes.yaml"), mdx: false });
    const routesPlugin = plugins.find((plugin) => plugin.name === "palamedes:routes");
    expect(routesPlugin).toBeDefined();

    const hotUpdate = routesPlugin?.hotUpdate;
    if (typeof hotUpdate !== "function") {
      throw new TypeError("Expected palamedes:routes plugin to define a hotUpdate hook");
    }

    const invalidateEmpty = vi.fn();
    const emptyEnv = {
      moduleGraph: {
        getModuleById: vi.fn(() => {}),
        invalidateModule: invalidateEmpty,
      },
    };
    const emptyResult = await hotUpdate.call(
      { environment: emptyEnv } as never,
      {
        file: dePoPath,
        type: "update",
        timestamp: 100,
        modules: [],
        server: { environments: { client: emptyEnv } },
      } as never,
    );
    expect(emptyResult).toBeUndefined();
    expect(invalidateEmpty).not.toHaveBeenCalled();

    const fakeRoutesModule = { id: "\0palamedes:routes" };
    const invalidateLoaded = vi.fn();
    const loadedEnv = {
      moduleGraph: {
        getModuleById: vi.fn((id: string) =>
          id === "\0palamedes:routes" ? fakeRoutesModule : undefined,
        ),
        invalidateModule: invalidateLoaded,
      },
    };
    const loadedResult = await hotUpdate.call(
      { environment: loadedEnv } as never,
      {
        file: dePoPath,
        type: "update",
        timestamp: 200,
        modules: [],
        server: { environments: { client: loadedEnv } },
      } as never,
    );
    expect(invalidateLoaded).toHaveBeenCalledTimes(1);
    expect(invalidateLoaded).toHaveBeenCalledWith(fakeRoutesModule, expect.any(Set), 200, true);
    expect(loadedResult).toEqual([fakeRoutesModule]);
  });
});

async function createRouteFixture(
  options: {
    extraEnPo?: string;
    extraDePo?: string;
    mixedSourceCatalog?: boolean;
    mdxExtractSlugs?: boolean;
  } = {},
): Promise<string> {
  const root = await realpath(await mkdtemp(path.join(os.tmpdir(), "palamedes-vite-routes-")));
  fixtureDirectories.push(root);
  await mkdir(path.join(root, "src"), { recursive: true });
  await mkdir(path.join(root, "locales"), { recursive: true });
  await writeFile(path.join(root, "package.json"), '{"type":"module"}\n');

  const workspaceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
  const scopeDir = path.join(root, "node_modules", "@palamedes");
  await mkdir(scopeDir, { recursive: true });
  for (const pkg of ["core", "runtime", "react"]) {
    await symlink(
      path.join(workspaceRoot, "packages", pkg),
      path.join(scopeDir, pkg),
      process.platform === "win32" ? "junction" : "dir",
    );
  }
  await symlink(
    path.join(workspaceRoot, "node_modules", "react"),
    path.join(root, "node_modules", "react"),
    process.platform === "win32" ? "junction" : "dir",
  );

  const catalogs = [
    "  - path: locales/{locale}\n    include: [src]",
    ...(options.mixedSourceCatalog
      ? ["  - path: locales/legal/{locale}\n    source-locale: de\n    include: [src/legal]"]
      : []),
  ].join("\n");

  const mdxSection = options.mdxExtractSlugs ? "mdx:\n  extract-slugs: true\n" : "";

  await writeFile(
    path.join(root, "palamedes.yaml"),
    `locales: [en, de]\nsource-locale: en\n${mdxSection}catalogs:\n${catalogs}\n`,
  );

  await writeFile(
    path.join(root, "locales/en.po"),
    `msgid ""\nmsgstr ""\n"Language: en\\n"\n\n` +
      `msgid "Welcome to our storefront"\nmsgstr ""\n\n` +
      `msgctxt "URL Slug"\nmsgid "products"\nmsgstr ""\n\n` +
      `msgctxt "URL Slug"\nmsgid "about"\nmsgstr ""\n${options.extraEnPo ?? ""}`,
  );

  await writeFile(
    path.join(root, "locales/de.po"),
    `msgid ""\nmsgstr ""\n"Language: de\\n"\n\n` +
      `msgid "Welcome to our storefront"\nmsgstr "Willkommen in unserem Shop"\n\n` +
      `msgctxt "URL Slug"\nmsgid "products"\nmsgstr "produkte"\n\n` +
      `msgctxt "URL Slug"\nmsgid "about"\nmsgstr "ueber-uns"\n${options.extraDePo ?? ""}`,
  );

  if (options.mixedSourceCatalog) {
    await mkdir(path.join(root, "locales/legal"), { recursive: true });
    await writeFile(
      path.join(root, "locales/legal/de.po"),
      'msgid ""\nmsgstr ""\n"Language: de\\n"\n\n' +
        'msgctxt "URL Slug"\nmsgid "impressum"\nmsgstr ""\n',
    );
    await writeFile(
      path.join(root, "locales/legal/en.po"),
      'msgid ""\nmsgstr ""\n"Language: en\\n"\n\n' +
        'msgctxt "URL Slug"\nmsgid "impressum"\nmsgstr "imprint"\n',
    );
  }

  return root;
}
