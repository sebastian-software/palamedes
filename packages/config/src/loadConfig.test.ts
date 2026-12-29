import fs from "node:fs";
import { mkdtemp, mkdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import os from "node:os";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  catalogMatchesSource,
  catalogResourcePath,
  digestConfig,
  getConfigDependencies,
  loadPalamedesConfig,
  loadPalamedesConfigSync,
  resolveCatalogPath,
  resolveCatalogSourceLocale,
} from "./index";

const tempDirs: string[] = [];
const sharedConfigKeyFixture = new URL(
  "../../../test-fixtures/config-key-parity.yaml",
  import.meta.url,
);
const sharedPathSafetyParityFixture = new URL(
  "../../../test-fixtures/config-path-safety-parity.json",
  import.meta.url,
);

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map(async (dir) => {
      await rm(dir, { recursive: true, force: true });
    }),
  );
});

describe("loadPalamedesConfig", () => {
  it("loads a palamedes.config.ts file from the current directory tree", async () => {
    const fixtureDir = await createTempDir();
    const nestedDir = path.join(fixtureDir, "apps", "web");

    await mkdir(nestedDir, { recursive: true });
    await writeFile(
      path.join(fixtureDir, "palamedes.config.ts"),
      `
        export default {
          locales: ["en", "de"],
          sourceLocale: "en",
          referenceScopes: false,
          catalogs: [
            {
              path: "src/locales/{locale}",
              include: ["src"],
            },
          ],
        }
      `,
    );

    const config = await loadPalamedesConfig({ projectRoot: nestedDir });

    expect(config.rootDir).toBe(fixtureDir);
    expect(config.sourceLocale).toBe("en");
    expect(config.referenceScopes).toBe(false);
    expect(config.catalogs[0]?.path).toBe("src/locales/{locale}");
  });

  it("tracks and reevaluates local dependencies imported by executable configs", async () => {
    const fixtureDir = await createTempDir();
    const configPath = path.join(fixtureDir, "palamedes.config.ts");
    const settingsPath = path.join(fixtureDir, "settings.ts");
    const localesPath = path.join(fixtureDir, "locales.ts");

    await writeFile(
      configPath,
      `
        import { locales } from "./settings"

        export default {
          locales,
          sourceLocale: "en",
          catalogs: [{ path: "locales/{locale}", include: ["src"] }],
        }
      `,
    );
    await writeFile(settingsPath, 'export { locales } from "./locales"\n');
    await writeFile(localesPath, 'export const locales = ["en", "de"]\n');

    const first = loadPalamedesConfigSync({ projectRoot: fixtureDir });
    expect(first.locales).toStrictEqual(["en", "de"]);
    expect(first.configDependencies).toStrictEqual([
      await realpath(configPath),
      await realpath(localesPath),
      await realpath(settingsPath),
    ]);

    await writeFile(localesPath, 'export const locales = ["en", "fr"]\n');
    const second = await loadPalamedesConfig({ projectRoot: fixtureDir });

    expect(second.locales).toStrictEqual(["en", "fr"]);
    expect(second.configDependencies).toStrictEqual([
      await realpath(configPath),
      await realpath(localesPath),
      await realpath(settingsPath),
    ]);
  });

  it("keeps dependency fallback and sorted digests stable across integrations", async () => {
    const fixtureDir = await createTempDir();
    const configPath = path.join(fixtureDir, "palamedes.yaml");
    const dependencyPath = path.join(fixtureDir, "settings.ts");
    await writeFile(configPath, "config\n");
    await writeFile(dependencyPath, "dependency\n");

    const withDependencies = { configPath, configDependencies: [dependencyPath, configPath] };
    const sortedDependencies = { configPath, configDependencies: [configPath, dependencyPath] };

    expect(getConfigDependencies({ configPath })).toStrictEqual([configPath]);
    expect(digestConfig({ configPath })).toBe(
      digestConfig({ configPath, configDependencies: [configPath] }),
    );
    expect(digestConfig(withDependencies)).toBe(digestConfig(sortedDependencies));
  });

  it("reuses stat-validated config digests for settled files and invalidates on edits", async () => {
    const fixtureDir = await createTempDir();
    const configPath = path.join(fixtureDir, "palamedes.yaml");
    const dependencyPath = path.join(fixtureDir, "settings.ts");
    await writeFile(configPath, "locales: [en]\n");
    await writeFile(dependencyPath, 'export const locale = "de";\n');

    const baseNow = Date.now();
    const nowSpy = vi.spyOn(Date, "now");
    const readSpy = vi.spyOn(fs, "readFileSync");
    try {
      // Simulate files settled outside the racy mtime window.
      nowSpy.mockReturnValue(baseNow + 5000);

      const singleFirst = digestConfig({ configPath });
      expect(readSpy).toHaveBeenCalledTimes(1);

      readSpy.mockClear();
      expect(digestConfig({ configPath })).toBe(singleFirst);
      expect(readSpy).not.toHaveBeenCalled();

      const multiConfig = { configPath, configDependencies: [dependencyPath, configPath] };
      const multiFirst = digestConfig(multiConfig);
      expect(readSpy).toHaveBeenCalledTimes(2);

      readSpy.mockClear();
      expect(digestConfig(multiConfig)).toBe(multiFirst);
      expect(readSpy).not.toHaveBeenCalled();

      // Editing a dependency changes its stat fingerprint and invalidates immediately.
      nowSpy.mockRestore();
      await writeFile(dependencyPath, 'export const locale = "fr-FR";\n');
      const multiUpdated = digestConfig(multiConfig);
      expect(multiUpdated).not.toBe(multiFirst);
      expect(readSpy).toHaveBeenCalledTimes(2);

      // Inside the racy mtime window, a same-byte-length overwrite still re-reads and invalidates.
      readSpy.mockClear();
      await writeFile(dependencyPath, 'export const locale = "de-DE";\n');
      const multiSameSize = digestConfig(multiConfig);
      expect(multiSameSize).not.toBe(multiUpdated);
      expect(readSpy).toHaveBeenCalledTimes(2);
    } finally {
      nowSpy.mockRestore();
      readSpy.mockRestore();
    }
  });

  it.skipIf(process.platform !== "win32")(
    "uses native Windows dependency paths for fallback digests",
    async () => {
      const fixtureDir = await createTempDir();
      const configPath = path.join(fixtureDir, "palamedes.yaml");
      await writeFile(configPath, "config\n");

      expect(getConfigDependencies({ configPath })).toStrictEqual([configPath]);
      expect(digestConfig({ configPath })).toBeTypeOf("string");
    },
  );

  it("preserves Windows dependency path spellings for host integrations", () => {
    const configPath = "C:\\workspace\\palamedes.yaml";
    const dependencies = [configPath, "C:\\workspace\\config\\settings.ts"];

    expect(getConfigDependencies({ configPath, configDependencies: dependencies })).toStrictEqual(
      dependencies,
    );
    expect(getConfigDependencies({ configPath })).toStrictEqual([configPath]);
  });

  it("loads a palamedes.yaml file with native field names", async () => {
    const fixtureDir = await createTempDir();

    await writeFile(
      path.join(fixtureDir, "palamedes.yaml"),
      `
        locales: [en, de]
        source-locale: en
        source-reference-root: config
        reference-scopes: false
        catalogs:
          - path: src/locales/{locale}
            format: fcl
            include: [src]
            exclude: [src/generated]
        plugins:
          - "@acme/palamedes-workflows"
          - ["./local-plugin.mjs", { mode: strict }]
      `,
    );

    const config = await loadPalamedesConfig({ projectRoot: fixtureDir });

    expect(config.rootDir).toBe(fixtureDir);
    expect(config.sourceLocale).toBe("en");
    expect(config.sourceReferenceRoot).toBe(fixtureDir);
    expect(config.referenceScopes).toBe(false);
    expect(config.catalogs[0]).toStrictEqual({
      path: "src/locales/{locale}",
      format: "fcl",
      include: ["src"],
      exclude: ["src/generated"],
    });
    expect(config.plugins).toStrictEqual([
      "@acme/palamedes-workflows",
      ["./local-plugin.mjs", { mode: "strict" }],
    ]);
  });

  it("normalizes source lint rules from data configs", async () => {
    const fixtureDir = await createTempDir();
    await writeFile(
      path.join(fixtureDir, "palamedes.yaml"),
      `
        locales: [en]
        source-locale: en
        lint:
          rules:
            placeholder-only: error
            empty-component-only: warning
            prefer-trans-in-jsx: off
            pseudo-plural: warning
        catalogs:
          - path: src/locales/{locale}
            include: [src]
      `,
    );

    const config = await loadPalamedesConfig({ projectRoot: fixtureDir });

    expect(config.lint).toStrictEqual({
      rules: {
        placeholderOnly: "error",
        emptyComponentOnly: "warning",
        preferTransInJsx: "off",
        pseudoPlural: "warning",
      },
    });
  });

  it("loads PO output options from JavaScript and data configs", async () => {
    const jsDir = await createTempDir();
    await writeFile(
      path.join(jsDir, "palamedes.config.ts"),
      `
        export default {
          locales: ["en"],
          sourceLocale: "en",
          catalogs: [{
            path: "src/locales/{locale}",
            include: ["src"],
            po: { lineBreaks: "off" },
          }],
        }
      `,
    );

    const jsConfig = await loadPalamedesConfig({ projectRoot: jsDir });
    expect(jsConfig.catalogs[0]?.po).toStrictEqual({ lineBreaks: "off" });

    const dataDir = await createTempDir();
    await writeFile(
      path.join(dataDir, "palamedes.yaml"),
      `
        locales: [en]
        source-locale: en
        catalogs:
          - path: src/locales/{locale}
            include: [src]
            po:
              line-breaks: "off"
      `,
    );

    const dataConfig = loadPalamedesConfigSync({ projectRoot: dataDir });
    expect(dataConfig.catalogs[0]?.po).toStrictEqual({ lineBreaks: "off" });
  });

  /*
   * The documented spelling is quoted, but a YAML 1.1 parser upstream — or a
   * TOML/JSON config — can hand us a real boolean here. Both must land on
   * "off" rather than tripping the value check.
   */
  it("accepts a boolean false for data-config line breaks", async () => {
    const dataDir = await createTempDir();
    await writeFile(
      path.join(dataDir, "palamedes.json"),
      JSON.stringify({
        locales: ["en"],
        "source-locale": "en",
        catalogs: [
          { path: "src/locales/{locale}", include: ["src"], po: { "line-breaks": false } },
        ],
      }),
    );

    const config = loadPalamedesConfigSync({ projectRoot: dataDir });
    expect(config.catalogs[0]?.po).toStrictEqual({ lineBreaks: "off" });
  });

  it("rejects invalid PO output option combinations", async () => {
    for (const [name, catalog, expected] of [
      [
        "fcl",
        `format: "fcl", po: { lineBreaks: "off" }`,
        /po" can only be used when the catalog format is "po"/,
      ],
      [
        "removed-order-by",
        `po: { orderBy: "collated" }`,
        /unknown key "catalogs\[0\]\.po\.orderBy"/,
      ],
      ["bad-line-breaks", `po: { lineBreaks: "wrap" }`, /lineBreaks" must be "auto" or "off"/],
    ] as const) {
      const fixtureDir = await createTempDir();
      await writeFile(
        path.join(fixtureDir, `palamedes.config.${name}.ts`),
        `
          export default {
            locales: ["en"],
            sourceLocale: "en",
            catalogs: [{ path: "locales/{locale}", include: ["src"], ${catalog} }],
          }
        `,
      );

      await expect(
        loadPalamedesConfig({
          projectRoot: fixtureDir,
          configPath: `palamedes.config.${name}.ts`,
        }),
      ).rejects.toThrow(expected);
    }
  });

  it("rejects camelCase PO option keys in data configs", async () => {
    const fixtureDir = await createTempDir();
    await writeFile(
      path.join(fixtureDir, "palamedes.yaml"),
      `
        locales: [en]
        source-locale: en
        catalogs:
          - path: locales/{locale}
            include: [src]
            po:
              lineBreaks: "off"
      `,
    );

    await expect(loadPalamedesConfig({ projectRoot: fixtureDir })).rejects.toThrow(
      /unknown key "catalogs\[0\]\.po\.lineBreaks".*"catalogs\[0\]\.po\.line-breaks"/,
    );
  });

  it("rejects unknown PO option keys instead of silently dropping them", async () => {
    for (const [filename, content] of [
      [
        "palamedes.yaml",
        `
          locales: [en]
          source-locale: en
          catalogs:
            - path: locales/{locale}
              include: [src]
              po:
                line-break: "off"
        `,
      ],
      [
        "palamedes.config.ts",
        `
          export default {
            locales: ["en"],
            sourceLocale: "en",
            catalogs: [{
              path: "locales/{locale}",
              include: ["src"],
              po: { lineBreak: "off" },
            }],
          }
        `,
      ],
    ]) {
      const fixtureDir = await createTempDir();
      await writeFile(path.join(fixtureDir, filename), content);

      await expect(loadPalamedesConfig({ projectRoot: fixtureDir })).rejects.toThrow(
        /unknown key "catalogs\[0\]\.po\.line-?break"/i,
      );
    }
  });

  it("normalizes and validates MDX data-config options", async () => {
    const fixtureDir = await createTempDir();

    await writeFile(
      path.join(fixtureDir, "palamedes.yaml"),
      `
        locales: [en, de]
        source-locale: en
        mdx:
          framework: solid
          translatable-attributes: [alt, title]
          front-matter-fields: [title, description]
          ignore-directive: no-translate
          include-source-metadata: true
        catalogs:
          - path: src/locales/{locale}
            include: [src]
      `,
    );

    const config = await loadPalamedesConfig({ projectRoot: fixtureDir });

    expect(config.mdx).toStrictEqual({
      framework: "solid",
      translatableAttributes: ["alt", "title"],
      frontMatterFields: ["title", "description"],
      ignoreDirective: "no-translate",
      includeSourceMetadata: true,
    });
  });

  it("preserves shared MDX source metadata in data and JavaScript configs", async () => {
    for (const key of ["include-source-metadata", "include_source_metadata"]) {
      const fixtureDir = await createTempDir();
      await writeFile(
        path.join(fixtureDir, "palamedes.yaml"),
        `
          locales: [en]
          source-locale: en
          mdx:
            ${key}: true
          catalogs:
            - path: locales/{locale}
              include: [src]
        `,
      );

      expect((await loadPalamedesConfig({ projectRoot: fixtureDir })).mdx).toStrictEqual({
        includeSourceMetadata: true,
      });
    }

    const javascriptDir = await createTempDir();
    await writeFile(
      path.join(javascriptDir, "palamedes.config.ts"),
      `export default { ...${JSON.stringify(baseJavaScriptConfig())}, mdx: { includeSourceMetadata: true } }`,
    );

    expect((await loadPalamedesConfig({ projectRoot: javascriptDir })).mdx).toStrictEqual({
      includeSourceMetadata: true,
    });
  });

  it("supports opt-in MDX extract-slugs in data and JavaScript configs", async () => {
    for (const key of ["extract-slugs", "extract_slugs"]) {
      const fixtureDir = await createTempDir();
      await writeFile(
        path.join(fixtureDir, "palamedes.yaml"),
        `
          locales: [en]
          source-locale: en
          mdx:
            ${key}: true
          catalogs:
            - path: locales/{locale}
              include: [src]
        `,
      );

      expect((await loadPalamedesConfig({ projectRoot: fixtureDir })).mdx).toStrictEqual({
        extractSlugs: true,
      });
    }

    const camelDir = await createTempDir();
    const camelPath = path.join(camelDir, "palamedes.yaml");
    await writeFile(
      camelPath,
      `
        locales: [en]
        source-locale: en
        mdx:
          extractSlugs: true
        catalogs:
          - path: locales/{locale}
            include: [src]
      `,
    );
    await expect(loadPalamedesConfig({ projectRoot: camelDir })).rejects.toThrow(
      `Invalid Palamedes config in ${camelPath}: unknown key "mdx.extractSlugs". Data configs use kebab-case: "mdx.extract-slugs".`,
    );

    const javascriptDir = await createTempDir();
    await writeFile(
      path.join(javascriptDir, "palamedes.config.ts"),
      `export default { ...${JSON.stringify(baseJavaScriptConfig())}, mdx: { extractSlugs: true } }`,
    );

    expect((await loadPalamedesConfig({ projectRoot: javascriptDir })).mdx).toStrictEqual({
      extractSlugs: true,
    });
  });

  it("rejects renamed MDX source fallback keys with a migration message", async () => {
    for (const key of ["keep-source-fallbacks", "keep_source_fallbacks", "keepSourceFallbacks"]) {
      for (const skipValidation of [false, true]) {
        const fixtureDir = await createTempDir();
        const configPath = path.join(fixtureDir, "palamedes.yaml");
        await writeFile(
          configPath,
          `
            locales: [en]
            source-locale: en
            mdx:
              ${key}: true
            catalogs:
              - path: locales/{locale}
                include: [src]
          `,
        );

        await expect(
          loadPalamedesConfig({ projectRoot: fixtureDir, skipValidation }),
        ).rejects.toThrow(
          `Invalid Palamedes config in ${configPath}: Palamedes v2 renamed mdx.${key} to mdx.include-source-metadata: it only adds diagnostic source metadata. Rename the key; the v2 default is false.`,
        );
      }
    }

    const javascriptDir = await createTempDir();
    const javascriptPath = path.join(javascriptDir, "palamedes.config.ts");
    await writeFile(
      javascriptPath,
      `export default { ...${JSON.stringify(baseJavaScriptConfig())}, mdx: { keepSourceFallbacks: true } }`,
    );

    await expect(loadPalamedesConfig({ projectRoot: javascriptDir })).rejects.toThrow(
      `Invalid Palamedes config in ${javascriptPath}: Palamedes v2 renamed mdx.keepSourceFallbacks to mdx.includeSourceMetadata: it only adds diagnostic source metadata. Rename the key; the v2 default is false.`,
    );
  });

  it("accepts the shared config-key parity fixture", async () => {
    const fixtureDir = await createTempDir();
    await writeFile(
      path.join(fixtureDir, "palamedes.yaml"),
      await readFile(sharedConfigKeyFixture, "utf8"),
    );

    const config = await loadPalamedesConfig({ projectRoot: fixtureDir });

    expect(config.mdx).toMatchObject({
      framework: "react",
      translatableAttributes: ["alt", "title"],
      frontMatterFields: ["title"],
      transModule: "@palamedes/react/compiled",
      runtimeModule: "@palamedes/runtime",
      ignoreDirective: "palamedes-ignore",
      includeSourceMetadata: true,
      extractSlugs: true,
    });
    expect(config.catalogs[0]).toMatchObject({
      path: "locales/{locale}/messages",
      format: "po",
      include: ["src"],
      exclude: ["**/node_modules/**"],
      po: { lineBreaks: "auto" },
    });
  });

  it("lets data-config inspection skip unknown-key validation", async () => {
    const fixtureDir = await createTempDir();
    await writeFile(
      path.join(fixtureDir, "palamedes.yaml"),
      `
        locales: [en]
        source-locale: en
        partially-authored: true
        catalogs:
          - path: locales/{locale}
            include: [src]
      `,
    );

    expect(() => loadPalamedesConfigSync({ projectRoot: fixtureDir })).toThrow(
      /unknown key "partially-authored"\./,
    );
    expect(() =>
      loadPalamedesConfigSync({ projectRoot: fixtureDir, skipValidation: true }),
    ).not.toThrow();
  });

  it("accepts reserved top-level metadata in data configs", async () => {
    const fixtureDir = await createTempDir();
    await writeFile(
      path.join(fixtureDir, "palamedes.yaml"),
      `
        $schema: https://palamedes.dev/schema.json
        x-defaults: &defaults
          owner: localization
        .editor:
          folding: true
        locales: [en]
        source-locale: en
        catalogs:
          - path: locales/{locale}
            include: [src]
      `,
    );

    await expect(loadPalamedesConfig({ projectRoot: fixtureDir })).resolves.toMatchObject({
      locales: ["en"],
      sourceLocale: "en",
    });
    expect(loadPalamedesConfigSync({ projectRoot: fixtureDir })).toMatchObject({
      locales: ["en"],
      sourceLocale: "en",
    });
  });

  it("rejects unknown keys at every schema-defined level in data and JavaScript configs", async () => {
    const cases = [
      {
        name: "top level",
        data: () => ({ ...baseDataConfig(), "fallbck-locales": ["en"] }),
        javascript: () => ({ ...baseJavaScriptConfig(), fallbackLocale: ["en"] }),
        dataExpected: /unknown key "fallbck-locales"\. Did you mean "fallback-locales"\?/,
        javascriptExpected: /unknown key "fallbackLocale"\. Did you mean "fallbackLocales"\?/,
      },
      {
        name: "mdx",
        data: () => ({ ...baseDataConfig(), mdx: { framework: "react", framwork: "solid" } }),
        javascript: () => ({
          ...baseJavaScriptConfig(),
          mdx: { framework: "react", framwork: "solid" },
        }),
        dataExpected: /unknown key "mdx\.framwork"\. Did you mean "framework"\?/,
        javascriptExpected: /unknown key "mdx\.framwork"\. Did you mean "framework"\?/,
      },
      {
        name: "lint",
        data: () => ({ ...baseDataConfig(), lint: { rule: {} } }),
        javascript: () => ({ ...baseJavaScriptConfig(), lint: { rule: {} } }),
        dataExpected: /unknown key "lint\.rule"\. Did you mean "rules"\?/,
        javascriptExpected: /unknown key "lint\.rule"\. Did you mean "rules"\?/,
      },
      {
        name: "lint rules",
        data: () => ({ ...baseDataConfig(), lint: { rules: { "placeholder-onyl": "error" } } }),
        javascript: () => ({
          ...baseJavaScriptConfig(),
          lint: { rules: { placeholderOnyl: "error" } },
        }),
        dataExpected:
          /unknown key "lint\.rules\.placeholder-onyl"\. Did you mean "placeholder-only"\?/,
        javascriptExpected:
          /unknown key "lint\.rules\.placeholderOnyl"\. Did you mean "placeholderOnly"\?/,
      },
      {
        name: "catalog entry",
        data: () => ({
          ...baseDataConfig(),
          catalogs: [baseDataCatalog(), { ...baseDataCatalog(), fomrat: "po" }],
        }),
        javascript: () => ({
          ...baseJavaScriptConfig(),
          catalogs: [baseJavaScriptCatalog(), { ...baseJavaScriptCatalog(), fomrat: "po" }],
        }),
        dataExpected: /unknown key "catalogs\[1\]\.fomrat"\. Did you mean "format"\?/,
        javascriptExpected: /unknown key "catalogs\[1\]\.fomrat"\. Did you mean "format"\?/,
      },
      {
        name: "catalog PO options",
        data: () => ({
          ...baseDataConfig(),
          catalogs: [{ ...baseDataCatalog(), po: { "line-break": "off" } }],
        }),
        javascript: () => ({
          ...baseJavaScriptConfig(),
          catalogs: [{ ...baseJavaScriptCatalog(), po: { lineBreak: "off" } }],
        }),
        dataExpected: /unknown key "catalogs\[0\]\.po\.line-break"\. Did you mean "line-breaks"\?/,
        javascriptExpected:
          /unknown key "catalogs\[0\]\.po\.lineBreak"\. Did you mean "lineBreaks"\?/,
      },
    ] as const;

    for (const testCase of cases) {
      const dataDir = await createTempDir();
      await writeFile(path.join(dataDir, "palamedes.json"), JSON.stringify(testCase.data()));
      expect(() => loadPalamedesConfigSync({ projectRoot: dataDir })).toThrow(
        testCase.dataExpected,
      );

      const javascriptDir = await createTempDir();
      await writeFile(
        path.join(javascriptDir, "palamedes.config.ts"),
        `export default ${JSON.stringify(testCase.javascript())}`,
      );
      await expect(loadPalamedesConfig({ projectRoot: javascriptDir })).rejects.toThrow(
        testCase.javascriptExpected,
      );
    }
  });

  it("rejects unknown keys without a suggestion when no known key is close", async () => {
    const dataDir = await createTempDir();
    await writeFile(
      path.join(dataDir, "palamedes.yaml"),
      `
        locales: [en]
        source-locale: en
        mystery: true
        catalogs:
          - path: locales/{locale}
            include: [src]
      `,
    );

    expect(() => loadPalamedesConfigSync({ projectRoot: dataDir })).toThrow(
      /unknown key "mystery"\./,
    );
    expect(() => loadPalamedesConfigSync({ projectRoot: dataDir })).toThrow(
      /unknown key "mystery"\.(?! Did you mean)/,
    );

    const javascriptDir = await createTempDir();
    await writeFile(
      path.join(javascriptDir, "palamedes.config.ts"),
      `export default { ...${JSON.stringify(baseJavaScriptConfig())}, mystery: true }`,
    );
    await expect(loadPalamedesConfig({ projectRoot: javascriptDir })).rejects.toThrow(
      /unknown key "mystery"\.(?! Did you mean)/,
    );
  });

  it("keeps data-config spelling diagnostics and shared native options valid", async () => {
    const fixtureDir = await createTempDir();
    await writeFile(
      path.join(fixtureDir, "palamedes.yaml"),
      `
        locales: [en, de]
        source-locale: en
        extract-threads: 2
        extract_cache: false
        fallback-locales:
          de: [en]
        plugins:
          - ["@acme/palamedes-workflows", { custom-option: enabled }]
        catalogs:
          - path: locales/{locale}
            include: [src]
      `,
    );

    const config = loadPalamedesConfigSync({ projectRoot: fixtureDir });
    expect(config.fallbackLocales).toStrictEqual({ de: ["en"] });
    expect(config.plugins).toStrictEqual([
      ["@acme/palamedes-workflows", { "custom-option": "enabled" }],
    ]);

    await writeFile(
      path.join(fixtureDir, "palamedes.config.ts"),
      `export default { ...${JSON.stringify(baseJavaScriptConfig())}, fallbackLocale: ["en"] }`,
    );
    await expect(
      loadPalamedesConfig({ projectRoot: fixtureDir, configPath: "palamedes.config.ts" }),
    ).rejects.toThrow(/unknown key "fallbackLocale"\. Did you mean "fallbackLocales"\?/);

    await writeFile(
      path.join(fixtureDir, "camel.yaml"),
      `
        locales: [en]
        source-locale: en
        pseudoLocale: pseudo
        catalogs:
          - path: locales/{locale}
            include: [src]
      `,
    );
    expect(() =>
      loadPalamedesConfigSync({ projectRoot: fixtureDir, configPath: "camel.yaml" }),
    ).toThrow(/unknown key "pseudoLocale"\. Data configs use kebab-case: "pseudo-locale"\./);
  });

  it("loads a palamedes.yaml file synchronously with the same normalization", async () => {
    const fixtureDir = await createTempDir();

    await writeFile(
      path.join(fixtureDir, "palamedes.yaml"),
      `
        locales: [en, de]
        source-locale: en
        source-reference-root: config
        catalogs:
          - path: src/locales/{locale}
            include: [src]
      `,
    );

    const config = loadPalamedesConfigSync({ projectRoot: fixtureDir });

    expect(config.rootDir).toBe(fixtureDir);
    expect(config.sourceLocale).toBe("en");
    expect(config.sourceReferenceRoot).toBe(fixtureDir);
    expect(config.referenceScopes).toBe(true);
    expect(config.catalogs[0]).toStrictEqual({
      path: "src/locales/{locale}",
      include: ["src"],
    });
  });

  it("rejects the removed ndjson catalog format with an FCL migration hint", async () => {
    const fixtureDir = await createTempDir();

    await writeFile(
      path.join(fixtureDir, "palamedes.yaml"),
      `
        locales: [en, de]
        source-locale: en
        catalogs:
          - path: src/locales/{locale}
            format: ndjson
            include: [src]
      `,
    );

    await expect(loadPalamedesConfig({ projectRoot: fixtureDir })).rejects.toThrow(
      /"catalogs\[0\]\.format" value "ndjson" is no longer supported; use "fcl"/,
    );
  });

  it("loads palamedes.toml as a secondary config format", async () => {
    const fixtureDir = await createTempDir();

    await writeFile(
      path.join(fixtureDir, "palamedes.toml"),
      `
        locales = ["en", "de"]
        source-locale = "en"
        source-reference-root = "config"
        reference_scopes = false

        [[catalogs]]
        path = "src/locales/{locale}"
        include = ["src"]
      `,
    );

    const config = await loadPalamedesConfig({ projectRoot: fixtureDir });

    expect(config.configPath).toBe(path.join(fixtureDir, "palamedes.toml"));
    expect(config.sourceLocale).toBe("en");
    expect(config.sourceReferenceRoot).toBe(fixtureDir);
    expect(config.referenceScopes).toBe(false);
  });

  it("loads palamedes.json as a secondary config format", async () => {
    const fixtureDir = await createTempDir();

    await writeFile(
      path.join(fixtureDir, "palamedes.json"),
      JSON.stringify({
        locales: ["en", "de"],
        "source-locale": "en",
        "source-reference-root": "config",
        catalogs: [
          {
            path: "src/locales/{locale}",
            include: ["src"],
          },
        ],
      }),
    );

    const config = await loadPalamedesConfig({ projectRoot: fixtureDir });

    expect(config.configPath).toBe(path.join(fixtureDir, "palamedes.json"));
    expect(config.sourceLocale).toBe("en");
    expect(config.sourceReferenceRoot).toBe(fixtureDir);
    expect(config.referenceScopes).toBe(true);
  });

  it("loads an explicitly provided config path synchronously", async () => {
    const fixtureDir = await createTempDir();
    const configPath = path.join(fixtureDir, "custom.config.ts");

    await writeFile(
      configPath,
      `
        export default {
          locales: ["en"],
          sourceLocale: "en",
          pseudoLocale: "pseudo",
          catalogs: [
            {
              path: "messages/{locale}",
              include: ["src"],
              exclude: ["src/ignore"],
            },
          ],
        }
      `,
    );

    const config = loadPalamedesConfigSync({
      projectRoot: fixtureDir,
      configPath: "./custom.config.ts",
    });

    expect(config.configPath).toBe(configPath);
    expect(config.pseudoLocale).toBe("pseudo");
    expect(config.catalogs[0]?.exclude).toStrictEqual(["src/ignore"]);
  });

  it("rejects the removed cwd option with the shared migration error", async () => {
    const options = { cwd: process.cwd() } as unknown as Parameters<typeof loadPalamedesConfig>[0];
    const message = /Palamedes v2 renamed cwd to projectRoot/;

    await expect(loadPalamedesConfig(options)).rejects.toThrow(message);
    expect(() => loadPalamedesConfigSync(options)).toThrow(message);
  });

  it("loads an explicitly provided config path", async () => {
    const fixtureDir = await createTempDir();
    const configPath = path.join(fixtureDir, "custom.config.ts");

    await writeFile(
      configPath,
      `
        export default {
          locales: ["en"],
          sourceLocale: "en",
          pseudoLocale: "pseudo",
          catalogs: [
            {
              path: "messages/{locale}",
              include: ["src"],
              exclude: ["src/ignore"],
            },
          ],
        }
      `,
    );

    const config = await loadPalamedesConfig({
      projectRoot: fixtureDir,
      configPath: "./custom.config.ts",
    });

    expect(config.configPath).toBe(configPath);
    expect(config.pseudoLocale).toBe("pseudo");
    expect(config.catalogs[0]?.exclude).toStrictEqual(["src/ignore"]);
  });

  it("uses the nearest git root as the default source reference root", async () => {
    const fixtureDir = await createTempDir();
    const appDir = path.join(fixtureDir, "apps", "web");

    await mkdir(path.join(fixtureDir, ".git"), { recursive: true });
    await mkdir(appDir, { recursive: true });
    await writeFile(
      path.join(appDir, "palamedes.config.ts"),
      `
        export default {
          locales: ["en"],
          sourceLocale: "en",
          catalogs: [
            {
              path: "locales/{locale}/messages",
              include: ["app"],
            },
          ],
        }
      `,
    );

    const config = await loadPalamedesConfig({ projectRoot: appDir });

    expect(config.rootDir).toBe(appDir);
    expect(config.sourceReferenceRoot).toBe(fixtureDir);
  });

  it("supports Lingui-compatible config-root source references", async () => {
    const fixtureDir = await createTempDir();
    const appDir = path.join(fixtureDir, "apps", "web");

    await mkdir(path.join(fixtureDir, ".git"), { recursive: true });
    await mkdir(appDir, { recursive: true });
    await writeFile(
      path.join(appDir, "palamedes.config.ts"),
      `
        export default {
          locales: ["en"],
          sourceLocale: "en",
          sourceReferenceRoot: "lingui",
          catalogs: [
            {
              path: "locales/{locale}/messages",
              include: ["src"],
            },
          ],
        }
      `,
    );

    const config = await loadPalamedesConfig({ projectRoot: appDir });

    expect(config.rootDir).toBe(appDir);
    expect(config.sourceReferenceRoot).toBe(appDir);
  });

  it("fails validation for invalid config shapes", async () => {
    const fixtureDir = await createTempDir();
    await writeFile(
      path.join(fixtureDir, "palamedes.config.js"),
      `
        module.exports = {
          locales: ["de"],
          sourceLocale: "en",
          catalogs: [],
        }
      `,
    );

    await expect(loadPalamedesConfig({ projectRoot: fixtureDir })).rejects.toThrow(
      /"sourceLocale" must be included in "locales"/,
    );
  });

  it("rejects a non-boolean referenceScopes value", async () => {
    const fixtureDir = await createTempDir();
    await writeFile(
      path.join(fixtureDir, "palamedes.config.js"),
      `
        module.exports = {
          locales: ["en"],
          sourceLocale: "en",
          referenceScopes: "false",
          catalogs: [],
        }
      `,
    );

    await expect(loadPalamedesConfig({ projectRoot: fixtureDir })).rejects.toThrow(
      /"referenceScopes" must be a boolean/,
    );
  });

  it("rejects malformed plugin declarations", async () => {
    const fixtureDir = await createTempDir();
    await writeFile(
      path.join(fixtureDir, "palamedes.config.mjs"),
      `
        export default {
          locales: ["en"],
          sourceLocale: "en",
          catalogs: [{ path: "locales/{locale}", include: ["src"] }],
          plugins: [["@acme/plugin"]],
        }
      `,
    );

    await expect(loadPalamedesConfig({ projectRoot: fixtureDir })).rejects.toThrow(
      /"plugins\[0\]" must be a non-empty package specifier or \[specifier, options\]/,
    );
  });

  it("matches the native loader on the shared locale and catalog path safety parity fixture", async () => {
    const parity = JSON.parse(await readFile(sharedPathSafetyParityFixture, "utf8")) as {
      validLocales: string[];
      invalidLocales: string[];
      validCatalogPaths: string[];
      invalidCatalogPaths: string[];
      resourcePathParity: Array<{
        path: string;
        locale: string;
        format: "po" | "fcl";
        expectedRelative: string;
      }>;
    };

    const validLocalesDir = await createTempDir();
    await writeFile(
      path.join(validLocalesDir, "palamedes.json"),
      JSON.stringify({
        locales: parity.validLocales,
        "source-locale": "en",
        catalogs: [{ path: "locales/{locale}", include: ["src"] }],
      }),
    );
    await expect(loadPalamedesConfig({ projectRoot: validLocalesDir })).resolves.toMatchObject({
      locales: parity.validLocales,
    });

    for (const invalidLocale of parity.invalidLocales) {
      const dataDir = await createTempDir();
      await writeFile(
        path.join(dataDir, "palamedes.json"),
        JSON.stringify({
          locales: ["en", invalidLocale],
          "source-locale": "en",
          catalogs: [{ path: "locales/{locale}", include: ["src"] }],
        }),
      );
      await expect(loadPalamedesConfig({ projectRoot: dataDir })).rejects.toThrow(
        /not a valid locale identifier/,
      );
      expect(() =>
        resolveCatalogPath({ rootDir: "/repo" }, "locales/{locale}", invalidLocale),
      ).toThrow(/Invalid locale/);
    }

    for (const validPath of parity.validCatalogPaths) {
      const dataDir = await createTempDir();
      await writeFile(
        path.join(dataDir, "palamedes.json"),
        JSON.stringify({
          locales: ["en"],
          "source-locale": "en",
          catalogs: [{ path: validPath, include: ["src"] }],
        }),
      );
      await expect(loadPalamedesConfig({ projectRoot: dataDir })).resolves.toMatchObject({
        catalogs: [{ path: validPath, include: ["src"] }],
      });
    }

    for (const invalidPath of parity.invalidCatalogPaths) {
      const dataDir = await createTempDir();
      await writeFile(
        path.join(dataDir, "palamedes.json"),
        JSON.stringify({
          locales: ["en"],
          "source-locale": "en",
          catalogs: [{ path: invalidPath, include: ["src"] }],
        }),
      );
      await expect(loadPalamedesConfig({ projectRoot: dataDir })).rejects.toThrow(
        /catalogs\[0\]\.path/,
      );
      expect(() => resolveCatalogPath({ rootDir: "/repo" }, invalidPath, "en")).toThrow(
        /Invalid catalog path/,
      );
    }

    for (const entry of parity.resourcePathParity) {
      expect(
        catalogResourcePath(
          { rootDir: "/repo" },
          { path: entry.path, format: entry.format, include: ["src"] },
          entry.locale,
        ),
      ).toBe(path.resolve("/repo", entry.expectedRelative));
    }
  });

  it("loads and normalizes optional per-catalog source-locale overrides", async () => {
    const yamlDir = await createTempDir();
    await writeFile(
      path.join(yamlDir, "palamedes.yaml"),
      `locales: [en, de, pseudo]
source-locale: en
pseudo-locale: pseudo
catalogs:
  - path: locales/app/{locale}
    include: [src/app]
  - path: locales/blog/{locale}
    source-locale: de
    include: [src/blog]
  - path: locales/notes/{locale}
    source_locale: de
    include: [src/notes]
`,
    );

    const loaded = await loadPalamedesConfig({ projectRoot: yamlDir });
    const loadedSync = loadPalamedesConfigSync({ projectRoot: yamlDir });
    for (const config of [loaded, loadedSync]) {
      expect(config.catalogs[0]?.sourceLocale).toBeUndefined();
      expect(resolveCatalogSourceLocale(config, config.catalogs[0]!)).toBe("en");
      expect(config.catalogs[1]?.sourceLocale).toBe("de");
      expect(resolveCatalogSourceLocale(config, config.catalogs[1]!)).toBe("de");
      expect(config.catalogs[2]?.sourceLocale).toBe("de");
    }

    const jsDir = await createTempDir();
    await writeFile(
      path.join(jsDir, "palamedes.config.mjs"),
      `export default {
        locales: ["en", "de"],
        sourceLocale: "en",
        catalogs: [
          { path: "locales/app/{locale}", include: ["src/app"] },
          { path: "locales/blog/{locale}", sourceLocale: "de", include: ["src/blog"] },
        ],
      };`,
    );
    const jsConfig = await loadPalamedesConfig({ projectRoot: jsDir });
    expect(jsConfig.catalogs[0]?.sourceLocale).toBeUndefined();
    expect(jsConfig.catalogs[1]?.sourceLocale).toBe("de");
  });

  it("rejects invalid per-catalog source-locale configurations", async () => {
    const camelDir = await createTempDir();
    await writeFile(
      path.join(camelDir, "palamedes.yaml"),
      `locales: [en, de]
source-locale: en
catalogs:
  - path: locales/blog/{locale}
    sourceLocale: de
    include: [src/blog]
`,
    );
    await expect(loadPalamedesConfig({ projectRoot: camelDir })).rejects.toThrow(
      /unknown key "catalogs\[0\]\.sourceLocale"\. Data configs use kebab-case: "catalogs\[0\]\.source-locale"\./,
    );

    const unlistedDir = await createTempDir();
    await writeFile(
      path.join(unlistedDir, "palamedes.yaml"),
      `locales: [en, de]
source-locale: en
catalogs:
  - path: locales/blog/{locale}
    source-locale: fr
    include: [src/blog]
`,
    );
    await expect(loadPalamedesConfig({ projectRoot: unlistedDir })).rejects.toThrow(
      /"catalogs\[0\]\.sourceLocale" must be included in "locales"\./,
    );

    const pseudoCatalogDir = await createTempDir();
    await writeFile(
      path.join(pseudoCatalogDir, "palamedes.yaml"),
      `locales: [en, de, pseudo]
source-locale: en
pseudo-locale: pseudo
catalogs:
  - path: locales/blog/{locale}
    source-locale: pseudo
    include: [src/blog]
`,
    );
    await expect(loadPalamedesConfig({ projectRoot: pseudoCatalogDir })).rejects.toThrow(
      /"catalogs\[0\]\.sourceLocale" must not equal "pseudoLocale"\./,
    );

    const pseudoTopDir = await createTempDir();
    await writeFile(
      path.join(pseudoTopDir, "palamedes.yaml"),
      `locales: [en, pseudo]
source-locale: pseudo
pseudo-locale: pseudo
catalogs:
  - path: locales/{locale}
    include: [src]
`,
    );
    await expect(loadPalamedesConfig({ projectRoot: pseudoTopDir })).rejects.toThrow(
      /"sourceLocale" must not equal "pseudoLocale"\./,
    );

    const emptyDir = await createTempDir();
    await writeFile(
      path.join(emptyDir, "palamedes.json"),
      JSON.stringify({
        locales: ["en", "de"],
        "source-locale": "en",
        catalogs: [{ path: "locales/{locale}", "source-locale": "", include: ["src"] }],
      }),
    );
    await expect(loadPalamedesConfig({ projectRoot: emptyDir })).rejects.toThrow(
      /"catalogs\[0\]\.sourceLocale" must be a non-empty string when provided\./,
    );
  });
});

describe("resolveCatalogPath", () => {
  it("replaces every {locale} placeholder", () => {
    // The Rust resolver and the Next loader both replace all occurrences; a
    // path may name the locale in a directory and in the file name.
    expect(resolveCatalogPath({ rootDir: "/repo" }, "locales/{locale}/{locale}", "de")).toBe(
      path.resolve("/repo/locales/de/de"),
    );
  });
});

describe("catalog source matching", () => {
  const config = { rootDir: "/repo" };
  const catalog = { path: "locales/{locale}", include: ["src/**/*.tsx"] };

  it.each(["vue", "svelte"])(
    "includes %s components when a catalog uses a bare source directory",
    async (extension) => {
      const rootDir = await createTempDir();
      await mkdir(path.join(rootDir, "src"));
      const source = path.join(rootDir, `src/View.${extension}`);
      await writeFile(source, "<p>Hello</p>");
      const componentCatalog = { path: "locales/{locale}", include: ["src"] };
      expect(catalogMatchesSource({ rootDir }, componentCatalog, source)).toBe(true);
      expect(
        catalogMatchesSource(
          { rootDir },
          { ...componentCatalog, exclude: [`**/*.${extension}`] },
          source,
        ),
      ).toBe(false);
    },
  );

  it("includes dot-prefixed source paths consistently", () => {
    expect(catalogMatchesSource(config, catalog, "/repo/src/.generated/page.tsx")).toBe(true);
  });

  it("applies the default node_modules exclusion", () => {
    expect(catalogMatchesSource(config, catalog, "/repo/src/node_modules/page.tsx")).toBe(false);
  });

  it("resolves the configured locale path through one implementation", () => {
    expect(catalogResourcePath(config, catalog, "de")).toBe(
      path.resolve(config.rootDir, "locales", "de.po"),
    );
  });

  it("appends storage extensions without truncating dotted names or locales", () => {
    expect(
      catalogResourcePath(
        config,
        { path: "locales/{locale}/messages.v2", include: ["src"] },
        "pt.BR",
      ),
    ).toBe(path.resolve(config.rootDir, "locales/pt.BR/messages.v2.po"));
  });

  it("keeps matching storage extensions and preserves other suffixes", () => {
    expect(
      catalogResourcePath(config, { path: "locales/{locale}/messages.po", include: ["src"] }, "de"),
    ).toBe(path.resolve(config.rootDir, "locales/de/messages.po"));
    expect(
      catalogResourcePath(
        config,
        { path: "locales/{locale}/messages.po", format: "fcl", include: ["src"] },
        "de",
      ),
    ).toBe(path.resolve(config.rootDir, "locales/de/messages.po.fcl"));
  });
});

async function createTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "palamedes-config-"));
  tempDirs.push(dir);
  return dir;
}

function baseDataCatalog(): Record<string, unknown> {
  return { path: "locales/{locale}", include: ["src"] };
}

function baseDataConfig(): Record<string, unknown> {
  return {
    locales: ["en"],
    "source-locale": "en",
    catalogs: [baseDataCatalog()],
  };
}

function baseJavaScriptCatalog(): Record<string, unknown> {
  return { path: "locales/{locale}", include: ["src"] };
}

function baseJavaScriptConfig(): Record<string, unknown> {
  return {
    locales: ["en"],
    sourceLocale: "en",
    catalogs: [baseJavaScriptCatalog()],
  };
}
