/**
 * @palamedes/vite-plugin
 *
 * Vite plugin for Palamedes using OXC-based macro transformation.
 * No Babel required!
 */

import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";
import path from "node:path";
import * as viteModule from "vite";
import type { Plugin, ResolvedConfig, ViteDevServer } from "vite";
import {
  loadPalamedesConfig,
  catalogMatchesSource,
  createPalamedesSourceFilter,
  resolvePalamedesConfigPath,
  resolvePalamedesProjectRoot,
  catalogResourcePath,
  resolveCatalogSourceLocale,
  getConfigDependencies,
  type PalamedesCatalogConfig,
  type PalamedesFilterPattern,
  type PalamedesSourceFilter,
  type LoadedPalamedesConfig,
  type PalamedesMdxConfig,
} from "@palamedes/config";
import {
  analyzeMdxNative,
  assertNoRemovedPalamedesOptions,
  compileCatalogArtifactAsync,
  compileCatalogArtifactSelectedAsync,
  compileCatalogModuleAsync,
  compileRouteManifest,
  renderCatalogModule,
  type CatalogArtifactConfig,
} from "@palamedes/core-node";
import {
  createCatalogLoaderResult,
  createMissingErrorMessage,
  transformPalamedesMacros,
} from "@palamedes/transform";
import {
  PALAMEDES_BUNDLER_TRANSFORM_INCLUDE,
  PALAMEDES_MACRO_PACKAGES,
  mdxFrameworkFor,
  resolveMacroRuntimeModule,
} from "@palamedes/transform";

/**
 * UI framework the plugin compiles for. It selects the component contract for
 * generated MDX modules. The Stable plugin owns this type; the Preview
 * transform package accepts the same union.
 */
export type PalamedesFramework = "react" | "solid" | "none";

const PO_FILE_REGEX = /(\.po|\.fcl|\?palamedes)$/;
const MDX_FILE_REGEX = /\.mdx$/i;
const COMPONENT_FILE_REGEX = /\.(vue|svelte)$/i;
const COMPONENT_SUBREQUEST_PARAMS = ["vue", "svelte", "raw", "url"] as const;
const PALAMEDES_MACRO_PACKAGE_SET: ReadonlySet<string> = new Set(PALAMEDES_MACRO_PACKAGES);
const MAX_CANONICAL_PATH_CACHE_SIZE = 4096;
const MDX_HOOK_ID_REGEX = /\.mdx(?:\?.*)?$/i;
const VIRTUAL_MACRO_ERROR_PREFIX = "\0palamedes:macro-error:";
const VIRTUAL_MESSAGES_PREFIX = "virtual:palamedes-messages/";
const VIRTUAL_SERVER_CATALOGS = "virtual:palamedes/server-catalogs";
const RESOLVED_SERVER_CATALOGS = "\0palamedes:server-catalogs";
const VIRTUAL_ROUTES = "palamedes:routes";
const RESOLVED_ROUTES = "\0palamedes:routes";
const NODE_I18N = "@palamedes/runtime/node";
const BUNDLED_NODE_I18N = "@palamedes/runtime/server/bundled";
const RESOLVED_MESSAGES_PREFIX = "\0palamedes:messages/";
const REACT_CATALOG_HMR = "virtual:palamedes/react-catalog-hmr";
const RESOLVED_REACT_CATALOG_HMR = "\0palamedes:react-catalog-hmr";
const REACT_SNAPSHOT_PREFIX = "virtual:palamedes/react-catalog-snapshot/";
const RESOLVED_REACT_SNAPSHOT_PREFIX = "\0palamedes:react-catalog-snapshot/";
const BARE_MESSAGES_PREFIX = "#pmds/";
const SPLIT_MANIFEST_NAME = "palamedes-split-manifest.json";
const RENDERED_CATALOG_IMPORT =
  'import{defineCompiledCatalog as __palamedesDefineCompiledCatalog}from"@palamedes/core/compiled";';
const RENDERED_CATALOG_EXPORT = "\nexport const messages=__palamedesDefineCompiledCatalog(";
const RENDERED_CATALOG_SUFFIX = ");export default { messages };";

/*
 * Rewrite the native renderer's module source into a dependency-free message
 * asset for import-map delivery: no imports (the aggregator re-brands on
 * receive), plus a `locale` export so the aggregator learns which locale the
 * import map delivered. The exact-string operations are deliberately strict —
 * if the native output shape changes, emitting fails loudly instead of
 * shipping broken assets. The shape is pinned by @palamedes/transform's
 * catalogLoader tests.
 */
function bareMessageAsset(rendered: string, locale: string): string {
  const trimmed = rendered.trimEnd();
  const exportIndex = trimmed.indexOf(RENDERED_CATALOG_EXPORT);
  if (
    !trimmed.startsWith(RENDERED_CATALOG_IMPORT) ||
    !trimmed.endsWith(RENDERED_CATALOG_SUFFIX) ||
    exportIndex < RENDERED_CATALOG_IMPORT.length ||
    exportIndex !== trimmed.lastIndexOf(RENDERED_CATALOG_EXPORT)
  ) {
    throw new Error(
      "Palamedes catalog delivery: the native catalog module shape changed; cannot derive a bare message asset.",
    );
  }
  const declarations = trimmed.slice(RENDERED_CATALOG_IMPORT.length, exportIndex);
  const literal = trimmed.slice(
    exportIndex + RENDERED_CATALOG_EXPORT.length,
    trimmed.length - RENDERED_CATALOG_SUFFIX.length,
  );
  return `export const locale=${JSON.stringify(locale)};${declarations}export const messages=(${literal});`;
}

/*
 * The union of several sidecars' selected messages, or null when two of them
 * disagree on a message ID. Those sidecars then keep separate assets, so
 * grouping never decides which value wins.
 */
function mergeSelections(selections: Record<string, string>[]): Record<string, string> | null {
  const union: Record<string, string> = {};
  for (const selected of selections) {
    for (const [id, message] of Object.entries(selected)) {
      if (Object.hasOwn(union, id) && union[id] !== message) return null;
      union[id] = message;
    }
  }
  return union;
}

/*
 * A single sidecar keeps its own key as the asset name. A group is named
 * after its member keys, which stay stable when Rollup re-hashes the chunk.
 */
function messageGroupName(keys: string[]): string {
  if (keys.length === 1) return keys[0]!;
  return createHash("sha256").update(keys.join("\n")).digest("hex").slice(0, 12);
}
const MISSING_CONFIG_ERROR_PREFIX = "Could not find a Palamedes config.";
// Server packages that must stay in Vite's module graph. The runtime and
// plugin entrypoints import `virtual:` catalog modules, which Node cannot
// resolve; the React Router adapter loads them through the runtime. The Waku
// adapter must share the bundled `waku/router/server` instance whose request
// store Waku's router populates. Entries for packages an application does not
// install have no effect.
const SERVER_GRAPH_PACKAGES = [
  "@palamedes/runtime",
  "@palamedes/vite-plugin",
  "@palamedes/react-router",
  "@palamedes/waku",
];
// Pure-ESM client runtime packages whose imports are synthesized by macro
// lowering and generated virtual catalog sidecars (for example
// `@palamedes/core/compiled`, `@palamedes/runtime/internal`,
// `@palamedes/react/compiled`, and `@palamedes/solid/compiled`). Vite's initial
// dependency scanner only inspects raw source files before transforms run, so
// pre-bundling these packages discovers them lazily during the first page load
// and triggers full-page reloads. Excluding the package roots lets Vite serve
// their small prebuilt ESM modules directly on the first request without reload
// churn and preserves one shared runtime module instance.
const CLIENT_RUNTIME_PACKAGES = [
  "@palamedes/core",
  "@palamedes/runtime",
  "@palamedes/react",
  "@palamedes/remix",
  "@palamedes/solid",
];
const CLIENT_OPTIMIZE_DEPS_EXCLUDE = [...PALAMEDES_MACRO_PACKAGES, ...CLIENT_RUNTIME_PACKAGES];

type EnvironmentAwarePluginContext = {
  environment?: {
    name?: string;
    config?: { consumer?: string };
  };
};

const ROUTE_FACADE_VERSION = "v2";

type RouteFacadeChunk = {
  code: string;
  fileName: string;
  exports: readonly string[];
};

function routeFacadeSource(relative: string, exports: readonly string[]): string {
  const renderedExports = exports
    .map((name, index) => {
      const value = `__export${index}`;
      const failedExport =
        name === "default"
          ? "function(){throw failure}"
          : name === "meta" || name === "links"
            ? "()=>[]"
            : "undefined";
      return `const ${value}=failure?${failedExport}:route[${JSON.stringify(name)}];export{${value} as ${name}};`;
    })
    .join("\n");
  return `/*palamedes-route-facade:${ROUTE_FACADE_VERSION}*/let route,failure;try{route=await import(${JSON.stringify(relative)})}catch(error){if(!globalThis[Symbol.for("palamedes.document-catalogs-ready")])throw error;failure=error}\n${renderedExports}`;
}

function routeAssetSource(code: string): string {
  // The original chunk is moved to a content-addressed asset without its
  // Rollup chunk map. Do not leave a sourceMappingURL pointing at the old
  // facade filename.
  return code.replace(/\r?\n?\/\/[#@]\s*sourceMappingURL=.*$/u, "");
}

function createRouteFacade(chunk: RouteFacadeChunk): {
  assetFileName: string;
  assetSource: string;
  facadeSource: string;
} {
  const hash = createHash("sha256").update(chunk.code).digest("hex").slice(0, 12);
  const assetFileName = `${path.posix.dirname(chunk.fileName)}/palamedes-route-${hash}.js`;
  const relative = `./${path.posix.basename(assetFileName)}`;
  const facadeSource = routeFacadeSource(relative, chunk.exports);
  return { assetFileName, assetSource: routeAssetSource(chunk.code), facadeSource };
}

function serializeRouteManifestJson(value: unknown): string {
  return JSON.stringify(value)
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("&", "\\u0026")
    .replaceAll("\u2028", "\\u2028")
    .replaceAll("\u2029", "\\u2029");
}

function isServerEnvironment(context: unknown, ssr = false, legacyBuildSsr = false): boolean {
  const environment = (context as EnvironmentAwarePluginContext).environment;
  // Use the root build.ssr flag only for a hook without an environment
  // context. Vite environments can include both clients and servers in one
  // build.
  return (
    ssr ||
    environment?.config?.consumer === "server" ||
    environment?.name === "ssr" ||
    (environment === undefined && legacyBuildSsr)
  );
}

function assertImportMapBase(base: string): void {
  if (base.startsWith("/") || URL.canParse(base)) {
    return;
  }

  throw new Error(
    `Palamedes catalog delivery uses an import map and requires Vite's resolved base to be root-relative (for example "/app/") or an absolute URL. Relative base ${JSON.stringify(base)} resolves import-map entries against each document URL and breaks on nested routes. Set Vite base to "/" or an absolute deployment path/URL.`,
  );
}

function sameMessageSet(previous: readonly string[], next: readonly string[]): boolean {
  const before = new Set(previous);
  const after = new Set(next);
  return before.size === after.size && [...after].every((id) => before.has(id));
}

function stripQuery(id: string): string {
  return id.split("?")[0] ?? id;
}

function catalogLocaleForResource(
  config: LoadedPalamedesConfig,
  resourcePath: string,
  resolveCanonicalPath: (value: string) => string = canonicalPath,
): string {
  const canonicalResourcePath = resolveCanonicalPath(resourcePath);
  return (
    config.locales.find((locale) =>
      config.catalogs.some(
        (catalog) =>
          resolveCanonicalPath(catalogResourcePath(config, catalog, locale)) ===
          canonicalResourcePath,
      ),
    ) ?? path.basename(resourcePath, path.extname(resourcePath))
  );
}

function canonicalPath(value: string): string {
  const pathImplementation = isWindowsPath(value) ? path.win32 : path;
  try {
    return realpathSync.native(value);
  } catch {
    return pathImplementation.resolve(value);
  }
}

function isWindowsPath(value: string): boolean {
  return /^[A-Za-z]:[\\/]/.test(value) || value.startsWith("\\\\");
}

function canonicalRelativePath(
  rootDir: string,
  sourceId: string,
  resolveCanonicalPath: (value: string) => string = canonicalPath,
): string {
  const canonicalRootDir = resolveCanonicalPath(rootDir);
  const canonicalSourceId = resolveCanonicalPath(sourceId);
  const usesWindowsPaths = isWindowsPath(canonicalRootDir) || isWindowsPath(canonicalSourceId);
  const pathImplementation = usesWindowsPaths ? path.win32 : path;

  // Windows returns a traversal path for UNC locations on the same server but
  // different shares. Compare roots before deriving a relative identity so a
  // share boundary cannot make the sidecar key depend on checkout depth.
  if (
    usesWindowsPaths &&
    path.win32.parse(canonicalRootDir).root.toLowerCase() !==
      path.win32.parse(canonicalSourceId).root.toLowerCase()
  ) {
    throw new Error(
      `Palamedes catalog delivery cannot derive a reproducible message module key for ${sourceId}: it is on a different filesystem volume than the Palamedes config directory ${rootDir}. Keep translated source files on the same volume as the Palamedes config file.`,
    );
  }
  const relativePath = pathImplementation.relative(canonicalRootDir, canonicalSourceId);

  // There is no checkout-independent relative identity across filesystem
  // volumes, so refusing catalog delivery is safer than baking a machine path
  // into sidecar keys and emitted chunk content.
  if (pathImplementation.isAbsolute(relativePath)) {
    throw new Error(
      `Palamedes catalog delivery cannot derive a reproducible message module key for ${sourceId}: it is on a different filesystem volume than the Palamedes config directory ${rootDir}. Keep translated source files on the same volume as the Palamedes config file.`,
    );
  }

  return (relativePath || ".").replaceAll("\\", "/");
}

function resolveLocaleChain(
  cfg: LoadedPalamedesConfig,
  locale: string,
  sourceLocale: string = cfg.sourceLocale,
): string[] {
  const chain = [locale];
  const { fallbackLocales } = cfg;
  if (Array.isArray(fallbackLocales)) {
    for (const fallback of fallbackLocales) {
      if (fallback !== locale && !chain.includes(fallback)) {
        chain.push(fallback);
      }
    }
  } else if (fallbackLocales && typeof fallbackLocales === "object") {
    const specific = Object.hasOwn(fallbackLocales, locale) ? fallbackLocales[locale] : undefined;
    if (Array.isArray(specific)) {
      for (const fallback of specific) {
        if (fallback !== locale && !chain.includes(fallback)) {
          chain.push(fallback);
        }
      }
    }
    const defaults = Object.hasOwn(fallbackLocales, "default")
      ? fallbackLocales.default
      : undefined;
    if (Array.isArray(defaults)) {
      for (const fallback of defaults) {
        if (fallback !== locale && !chain.includes(fallback)) {
          chain.push(fallback);
        }
      }
    }
  }
  if (sourceLocale && !chain.includes(sourceLocale)) {
    chain.push(sourceLocale);
  }
  return chain;
}

function affectedForCatalogFiles(
  cfg: LoadedPalamedesConfig,
  changedFiles: Iterable<string>,
  resolveCanonicalPath: (value: string) => string = canonicalPath,
): { locales: string[]; catalogs: PalamedesCatalogConfig[] } {
  const canonicalChanged = new Set([...changedFiles].map(resolveCanonicalPath));
  const directLocalesByCatalog = new Map<PalamedesCatalogConfig, Set<string>>();
  const matchedCatalogs = new Set<PalamedesCatalogConfig>();

  for (const catalog of cfg.catalogs) {
    for (const locale of cfg.locales) {
      if (canonicalChanged.has(resolveCanonicalPath(catalogResourcePath(cfg, catalog, locale)))) {
        let locales = directLocalesByCatalog.get(catalog);
        if (!locales) {
          locales = new Set<string>();
          directLocalesByCatalog.set(catalog, locales);
        }
        locales.add(locale);
        matchedCatalogs.add(catalog);
      }
    }
  }

  if (
    directLocalesByCatalog.size === 0 ||
    (cfg.fallbackLocales !== undefined &&
      !Array.isArray(cfg.fallbackLocales) &&
      typeof cfg.fallbackLocales !== "object")
  ) {
    return { locales: [...cfg.locales], catalogs: [...cfg.catalogs] };
  }

  const affectedLocales = cfg.locales.filter((locale) => {
    for (const [catalog, directLocales] of directLocalesByCatalog) {
      if (directLocales.has(locale)) {
        return true;
      }
      const catalogSourceLocale = resolveCatalogSourceLocale(cfg, catalog);
      if (
        resolveLocaleChain(cfg, locale, catalogSourceLocale).some((fallback) =>
          directLocales.has(fallback),
        )
      ) {
        return true;
      }
    }
    return false;
  });

  return { locales: affectedLocales, catalogs: [...matchedCatalogs] };
}

function missingEntryId(entry: unknown): string | undefined {
  if (!entry || typeof entry !== "object") return undefined;
  if ("compiledId" in entry && typeof entry.compiledId === "string") return entry.compiledId;
  if ("id" in entry && typeof entry.id === "string") return entry.id;
  return undefined;
}

function catalogArtifactConfig(
  cfg: LoadedPalamedesConfig,
  catalogs: PalamedesCatalogConfig[] = cfg.catalogs,
): CatalogArtifactConfig {
  return {
    rootDir: cfg.rootDir,
    locales: cfg.locales,
    sourceLocale: cfg.sourceLocale,
    fallbackLocales: cfg.fallbackLocales,
    pseudoLocale: cfg.pseudoLocale,
    catalogs: catalogs.map((catalog) => ({
      path: catalog.path,
      include: catalog.include,
      ...(catalog.exclude ? { exclude: catalog.exclude } : {}),
      ...(catalog.format ? { format: catalog.format } : {}),
      ...(catalog.sourceLocale ? { sourceLocale: catalog.sourceLocale } : {}),
    })),
  };
}

export type PalamedesPluginOptions = {
  /**
   * Files to transform: a glob, a RegExp, or an array of both. Relative globs
   * resolve from `projectRoot`; RegExps test the absolute file path.
   * @default JavaScript, TypeScript, Vue, and Svelte component files
   */
  include?: PalamedesFilterPattern;

  /**
   * Files to skip, with the same pattern rules as `include`.
   * @default /node_modules/
   */
  exclude?: PalamedesFilterPattern;

  /**
   * Enable .po file compilation loader.
   * @default true
   */
  enablePoLoader?: boolean;

  /**
   * Path to a Palamedes config file. Relative paths resolve from
   * `projectRoot`. If not provided, Palamedes searches for a config from
   * `projectRoot` upward.
   */
  configPath?: string;

  /**
   * Project directory used for config discovery, a relative `configPath`, and
   * relative `include`/`exclude` globs. Relative values resolve from the
   * current working directory.
   * @default Vite's resolved `root`, or the current working directory outside Vite
   */
  projectRoot?: string;

  /**
   * Skip validation of the config file.
   */
  skipValidation?: boolean;

  /**
   * If true, fail compilation on missing translations.
   * @default false
   */
  failOnMissing?: boolean;

  /**
   * UI framework this app compiles for. Selects the component contract for
   * generated MDX modules. Use `"none"` for a project that is neither React
   * nor Solid.
   * @default "react"
   */
  framework?: PalamedesFramework;

  /**
   * Advanced override for the module the macro transform imports. Generated
   * MDX modules are not affected;
   * configure those through `mdx.runtimeModule`.
   * @default "@palamedes/runtime"
   */
  runtimeModule?: string;

  /**
   * Include authored source messages as diagnostic source metadata.
   * Defaults to `false` in every environment. Set to `true` to retain
   * authored source text for diagnostics.
   * V2 runtime misses throw; this metadata never provides replacement output.
   */
  includeSourceMetadata?: boolean;

  /**
   * Override MDX analysis options from the Palamedes config, or disable MDX.
   * @default configuration `mdx` values with React framework defaults
   */
  mdx?: PalamedesMdxConfig | false;

  /**
   * Build target of every module this plugin sees. `"auto"` reads the Vite
   * environment (or `build.ssr` for a hook without one). Set `"server"` for
   * bundlers without Vite environments, such as tsdown or Rolldown building a
   * Node backend; there every build would otherwise count as a browser build.
   * @default "auto"
   */
  environment?: "auto" | "server";

  /**
   * Experimental React development updates that preserve Fast Refresh state.
   * Development loads one complete active-locale snapshot; production keeps
   * normal fragments. Solid and hosts without React refresh boundaries keep
   * reload-based catalog delivery.
   * @default false
   */
  experimentalReactCatalogHmr?: boolean;

  /** Experimental tracked Solid catalog updates in development. @default false */
  experimentalSolidCatalogHmr?: boolean;
};

/**
 * Create the Palamedes Vite plugin
 */
export function palamedes(options: PalamedesPluginOptions = {}): Plugin[] {
  assertNoRemovedPalamedesOptions(options, [
    "failOnCompileError",
    "keepSourceFallbacks",
    "experimentalGraphSplitting",
    "cwd",
  ]);
  const {
    include = [PALAMEDES_BUNDLER_TRANSFORM_INCLUDE, COMPONENT_FILE_REGEX],
    exclude = /node_modules/,
    enablePoLoader = true,
    failOnMissing = false,
    framework = "react",
    runtimeModule,
    includeSourceMetadata,
    mdx: mdxOverride,
    environment = "auto",
    experimentalReactCatalogHmr = false,
    experimentalSolidCatalogHmr = false,
    configPath,
    projectRoot: explicitProjectRoot,
    skipValidation,
  } = options;
  const macroRuntimeModule = resolveMacroRuntimeModule(runtimeModule);
  if (experimentalReactCatalogHmr && framework !== "react") {
    throw new Error('experimentalReactCatalogHmr requires framework: "react".');
  }
  if (experimentalSolidCatalogHmr && framework !== "solid") {
    throw new Error('experimentalSolidCatalogHmr requires framework: "solid".');
  }
  const experimentalCatalogHmr = experimentalReactCatalogHmr || experimentalSolidCatalogHmr;
  if (environment !== "auto" && environment !== "server") {
    throw new Error(
      `Palamedes environment must be "auto" or "server", received ${JSON.stringify(environment)}.`,
    );
  }
  const isServer = (context: unknown, ssr = false, legacy = false) =>
    environment === "server" || isServerEnvironment(context, ssr, legacy);
  const transformIncludes: ReadonlyArray<string | RegExp> =
    include == null
      ? []
      : typeof include === "string" || include instanceof RegExp
        ? [include]
        : include;
  // Vite replaces this with its resolved root in configResolved. Bundlers
  // without that hook keep the current working directory.
  let projectRoot = resolvePalamedesProjectRoot(explicitProjectRoot);
  const graphSplitting = true;
  let resolvedIncludeSourceMetadata = includeSourceMetadata ?? false;
  let stripNonEssentialProps = true;
  let isBuildCommand = false;
  let resolvedBase = "/";
  let legacyBuildSsr = false;

  // Initialize lazily
  let config: LoadedPalamedesConfig | null = null;
  let configDependencies = new Set<string>();
  let filter: PalamedesSourceFilter | null = null;
  let mdxFilter: PalamedesSourceFilter | null = null;
  const mdxModuleIds = new Set<string>();
  const routeManifestWatchFiles = new Set<string>();
  const canonicalPathCache = new Map<string, string>();

  function cachedCanonicalPath(value: string): string {
    const cached = canonicalPathCache.get(value);
    if (cached !== undefined) {
      return cached;
    }
    const resolved = canonicalPath(value);
    if (canonicalPathCache.size >= MAX_CANONICAL_PATH_CACHE_SIZE) {
      canonicalPathCache.delete(canonicalPathCache.keys().next().value!);
    }
    canonicalPathCache.set(value, resolved);
    return resolved;
  }

  /*
   * Message sidecar registry for automatic catalog delivery, keyed by a
   * short hash of the canonical source path relative to the Palamedes root.
   * Entries are written when a module is transformed and read when the bundler
   * loads the sidecar it imports, so population always precedes the read
   * within one build. Entries are overwritten on re-transform and deliberately
   * never cleared: a stale entry for an untouched module keeps dev-server
   * requests working across config reloads.
   */
  const sidecarModules = new Map<string, { sourceId: string; compiledIds: string[] }>();

  async function sidecarKey(sourceId: string): Promise<string> {
    const cfg = await getConfigLazy();
    const modulePath = canonicalRelativePath(cfg.rootDir, sourceId, cachedCanonicalPath);
    return createHash("sha256").update(modulePath).digest("hex").slice(0, 12);
  }

  /*
   * Register a module's message set and append the import of its generated
   * sidecar. Appending keeps native source maps valid; imports hoist anyway.
   * Both the macro transform and MDX compilation route through here, so MDX
   * content splits exactly like `t`/`Trans` call sites do.
   */
  function withSidecarImport(
    code: string,
    sourceId: string,
    compiledIds: string[],
  ): string | Promise<string> {
    if (!graphSplitting || compiledIds.length === 0) {
      return code;
    }
    const epoch = reactCatalogEpoch;
    return sidecarKey(sourceId).then((key) => {
      if (experimentalCatalogHmr && epoch !== reactCatalogEpoch) return code;
      registerSidecar(key, sourceId, compiledIds);
      return `${code}\nimport "${VIRTUAL_MESSAGES_PREFIX}${key}";\n`;
    });
  }

  let devServer: ViteDevServer | undefined;
  let reactCatalogGeneration = 0;
  let reactCatalogEpoch = 0;
  let reactCatalogRestarting = false;
  type ReactCatalogSnapshot = { code: string; ids: string[] };
  let reactCatalogSnapshots = new Map<string, Promise<ReactCatalogSnapshot>>();
  let solidCatalogError = false;
  const pendingFailedCatalogFiles = new Set<string>();
  let lastReactCatalogUpdate = "";
  let lastReactReload = "";
  let reactCatalogUpdate = Promise.resolve();

  async function compileReactCatalogSnapshot(
    cfg: LoadedPalamedesConfig,
    locale: string,
    addWatchFile: (file: string) => void = () => {},
    warn: (message: string) => void = (message) => devServer?.config?.logger.warn(message),
  ): Promise<ReactCatalogSnapshot> {
    const artifacts = await Promise.all(
      cfg.catalogs.map((catalog) =>
        compileCatalogArtifactAsync(
          catalogArtifactConfig(cfg, [catalog]),
          catalogResourcePath(cfg, catalog, locale),
        ),
      ),
    );
    const messages: Record<string, string> = {};
    for (const artifact of artifacts) {
      artifact.watchFiles.forEach(addWatchFile);
      const validated = createCatalogLoaderResult(artifact, {
        locale,
        pseudoLocale: cfg.pseudoLocale,
        failOnMissing,
        missingFailureHint:
          "You see this error because `failOnMissing=true` in Vite plugin configuration.",
      });
      validated.warnings.forEach(warn);
      for (const [id, message] of Object.entries(artifact.messages)) {
        if (Object.hasOwn(messages, id) && messages[id] !== message) {
          throw new Error(
            `Experimental ${experimentalReactCatalogHmr ? "React" : "Solid"} catalog HMR cannot combine conflicting ${locale} values for compiled message ID "${id}" across catalogs. Use distinct messages/contexts or disable experimental${experimentalReactCatalogHmr ? "React" : "Solid"}CatalogHmr for scoped fragment delivery.`,
          );
        }
        messages[id] = message;
      }
    }
    return { code: renderCatalogModule(messages), ids: Object.keys(messages) };
  }

  type SidecarEntry = { sourceId: string; compiledIds: string[] };
  type SelectedCatalogArtifact = Awaited<ReturnType<typeof compileCatalogArtifactSelectedAsync>>;
  type MissingArtifactEntry = SelectedCatalogArtifact["missing"][number];

  // Duplicate compiled IDs warn once per locale and ID, however many
  // sidecars or rebuilds meet them.
  const warnedDuplicateIds = new Set<string>();

  // `warn` is required rather than optional: an omitted channel would
  // silently disable the `failOnMissing` gate below along with the warning,
  // and every caller has a plugin context that provides one.
  //
  // Each `(catalog, locale)` compiles once for the union of `compiledIds`
  // referenced by matching sidecars, then each sidecar slices its own IDs in
  // JS. This avoids O(sidecars * locales) serial N-API roundtrips while
  // preserving per-sidecar missing-translation attribution, catalog override
  // precedence, and deterministic warning/error ordering.
  async function compileBatchedSidecarLocales(
    cfg: LoadedPalamedesConfig,
    entries: readonly SidecarEntry[],
    locales: readonly string[],
    context: { addWatchFile?: (file: string) => void; warn: (message: string) => void },
  ): Promise<Map<string, Map<SidecarEntry, Record<string, string>>>> {
    const resultsByLocale = new Map<string, Map<SidecarEntry, Record<string, string>>>(
      locales.map((locale) => [locale, new Map()]),
    );
    if (entries.length === 0 || locales.length === 0) {
      return resultsByLocale;
    }

    const uniqueEntries = [...new Set(entries)];
    const entryCatalogIndices = new Map<SidecarEntry, number[]>();
    const catalogEntries = new Map<number, SidecarEntry[]>();
    for (const entry of uniqueEntries) {
      const matchedIndices: number[] = [];
      for (const [catalogIndex, catalog] of cfg.catalogs.entries()) {
        if (catalogMatchesSource(cfg, catalog, entry.sourceId)) {
          matchedIndices.push(catalogIndex);
          let bucket = catalogEntries.get(catalogIndex);
          if (!bucket) {
            bucket = [];
            catalogEntries.set(catalogIndex, bucket);
          }
          bucket.push(entry);
        }
      }
      if (matchedIndices.length === 0) {
        throw new Error(
          `Palamedes message source ${entry.sourceId} is not included in a configured catalog.`,
        );
      }
      entryCatalogIndices.set(entry, matchedIndices);
    }

    const activeCatalogIndices = [...catalogEntries.keys()].sort((a, b) => a - b);
    const artifactResults = new Map<string, SelectedCatalogArtifact>();
    await Promise.all(
      activeCatalogIndices.flatMap((catalogIndex) => {
        const catalog = cfg.catalogs[catalogIndex]!;
        const artifactConfig = catalogArtifactConfig(cfg, [catalog]);
        const unionIds = [
          ...new Set(catalogEntries.get(catalogIndex)!.flatMap((entry) => entry.compiledIds)),
        ].sort();
        return locales.map(async (locale) => {
          const resourcePath = catalogResourcePath(cfg, catalog, locale);
          const result = await compileCatalogArtifactSelectedAsync(
            artifactConfig,
            resourcePath,
            unionIds,
          );
          artifactResults.set(`${catalogIndex}\0${locale}`, result);
        });
      }),
    );

    const missingIndex = new Map<
      string,
      { byId: Map<string, MissingArtifactEntry[]>; unkeyed: MissingArtifactEntry[] }
    >();
    for (const catalogIndex of activeCatalogIndices) {
      for (const locale of locales) {
        const key = `${catalogIndex}\0${locale}`;
        const result = artifactResults.get(key)!;
        result.watchFiles.forEach((file: string) => context.addWatchFile?.(file));
        if (result.missing.length > 0) {
          const byId = new Map<string, MissingArtifactEntry[]>();
          const unkeyed: MissingArtifactEntry[] = [];
          for (const item of result.missing) {
            const id = missingEntryId(item);
            if (id === undefined) {
              unkeyed.push(item);
            } else {
              let list = byId.get(id);
              if (!list) {
                list = [];
                byId.set(id, list);
              }
              list.push(item);
            }
          }
          missingIndex.set(key, { byId, unkeyed });
        }
      }
    }

    for (const locale of locales) {
      const localeSelections = resultsByLocale.get(locale)!;
      for (const entry of uniqueEntries) {
        const uniqueIds = [...new Set(entry.compiledIds)];
        const matchedIndices = entryCatalogIndices.get(entry)!;
        const selected: Record<string, string> = {};
        for (const catalogIndex of matchedIndices) {
          const catalog = cfg.catalogs[catalogIndex]!;
          const resultKey = `${catalogIndex}\0${locale}`;
          const result = artifactResults.get(resultKey)!;
          const indexedMissing = missingIndex.get(resultKey);
          if (indexedMissing) {
            const entryMissing: MissingArtifactEntry[] = [];
            for (const id of uniqueIds) {
              const matched = indexedMissing.byId.get(id);
              if (matched) entryMissing.push(...matched);
            }
            if (indexedMissing.unkeyed.length > 0) {
              entryMissing.push(...indexedMissing.unkeyed);
            }
            if (entryMissing.length > 0) {
              const message =
                `${createMissingErrorMessage(locale, entryMissing)}\n\n` +
                `Referenced by ${entry.sourceId}.`;
              if (failOnMissing) {
                throw new Error(message);
              }
              context.warn(message);
            }
          }
          for (const id of uniqueIds) {
            if (!Object.hasOwn(result.messages, id)) continue;
            const message = result.messages[id]!;
            // Catalogs apply in configuration order and the last one wins, so the
            // result is deterministic; the warning only makes the override visible.
            if (Object.hasOwn(selected, id) && selected[id] !== message) {
              const duplicateKey = `${locale}\0${id}`;
              if (!warnedDuplicateIds.has(duplicateKey)) {
                warnedDuplicateIds.add(duplicateKey);
                context.warn(
                  `Palamedes compiled message ID "${id}" has different ${locale} values in more than one catalog ` +
                    `(seen again in ${catalog.path}); the last catalog in the configuration wins. ` +
                    "Give the messages distinct IDs or make the catalogs agree.",
                );
              }
            }
            selected[id] = message;
          }
        }
        localeSelections.set(entry, selected);
      }
    }
    return resultsByLocale;
  }

  function queueReactCatalogUpdate(file: string, timestamp: number): void {
    const updateKey = `${file}:${timestamp}`;
    if (lastReactCatalogUpdate === updateKey) return;
    lastReactCatalogUpdate = updateKey;
    const epoch = reactCatalogEpoch;
    reactCatalogUpdate = reactCatalogUpdate.then(async () => {
      if (epoch !== reactCatalogEpoch || reactCatalogRestarting) return;
      const server = devServer;
      if (!server) return;
      let ownedGeneration = reactCatalogGeneration;
      let committed = false;
      try {
        const cfg = await getConfigLazy();
        const client = server.environments.client;
        const filesToValidate = new Set(pendingFailedCatalogFiles);
        filesToValidate.add(file);
        const { locales: affectedLocales, catalogs: affectedCatalogs } = affectedForCatalogFiles(
          cfg,
          filesToValidate,
          cachedCanonicalPath,
        );
        const activeSourceEntries = [...sidecarModules.values()].filter(
          (entry) =>
            cfg.catalogs.some((catalog) => catalogMatchesSource(cfg, catalog, entry.sourceId)) &&
            [...(client?.moduleGraph.getModulesByFile(entry.sourceId) ?? [])].some(
              (module) => module.importedModules.size > 0,
            ),
        );
        const affectedSourceEntries = activeSourceEntries.filter((entry) =>
          affectedCatalogs.some((catalog) => catalogMatchesSource(cfg, catalog, entry.sourceId)),
        );
        // Preserve production's source/catalog and selected-ID contract before
        // a complete snapshot can make an unrelated catalog's message visible.
        await compileBatchedSidecarLocales(cfg, affectedSourceEntries, affectedLocales, {
          warn: (message) => server.config?.logger.warn(message),
        });
        // Validate every affected snapshot before changing the browser generation.
        // A broken edit keeps the running UI and its state behind Vite's overlay.
        const snapshots = await Promise.all(
          affectedLocales.map(
            async (locale) => [locale, await compileReactCatalogSnapshot(cfg, locale)] as const,
          ),
        );
        let removedMessages = false;
        for (const [locale, snapshot] of snapshots) {
          const previous = await reactCatalogSnapshots.get(locale)?.catch(() => null);
          const ids = new Set(snapshot.ids);
          removedMessages ||= previous?.ids.some((id) => !ids.has(id)) ?? false;
        }
        if (epoch !== reactCatalogEpoch || reactCatalogGeneration !== ownedGeneration) return;
        reactCatalogGeneration += 1;
        ownedGeneration = reactCatalogGeneration;
        committed = true;
        pendingFailedCatalogFiles.clear();
        const nextSnapshots = new Map(reactCatalogSnapshots);
        for (const [locale, snapshot] of snapshots) {
          nextSnapshots.set(locale, Promise.resolve(snapshot));
        }
        reactCatalogSnapshots = nextSnapshots;
        // Refresh every active source boundary (not only those matched by
        // `affectedCatalogs`) so recovering from a cross-catalog conflict in an
        // unused catalog still sends a Vite HMR update that clears the overlay.
        const sourceModules = new Set(
          activeSourceEntries.flatMap((entry) =>
            [...(client?.moduleGraph.getModulesByFile(entry.sourceId) ?? [])].filter(
              (module) => module.importedModules.size > 0,
            ),
          ),
        );
        for (const devEnvironment of Object.values(server.environments)) {
          for (const [id, module] of devEnvironment.moduleGraph.idToModuleMap) {
            if (
              id.startsWith(RESOLVED_MESSAGES_PREFIX) ||
              id.startsWith(RESOLVED_REACT_SNAPSHOT_PREFIX) ||
              id === RESOLVED_SERVER_CATALOGS ||
              id === RESOLVED_ROUTES
            ) {
              devEnvironment.moduleGraph.invalidateModule(module);
            }
          }
          for (const changedFile of filesToValidate) {
            for (const module of devEnvironment.moduleGraph.getModulesByFile(changedFile) ?? []) {
              devEnvironment.moduleGraph.invalidateModule(module);
            }
          }
        }
        if (removedMessages || (experimentalSolidCatalogHmr && solidCatalogError)) {
          const recoverSolid = experimentalSolidCatalogHmr && solidCatalogError;
          solidCatalogError = false;
          client?.hot.send({ type: "full-reload" });
          if (recoverSolid)
            client?.hot.send({ type: "custom", event: "palamedes:catalog-reload", data: {} });
          return;
        }
        client?.hot.send({
          type: "custom",
          event: "palamedes:catalog-update",
          data: { generation: reactCatalogGeneration },
        });
        // Refresh the application's existing React boundaries instead of
        // remounting its root or introducing subscriptions into getI18n().
        if (experimentalReactCatalogHmr && client) {
          await Promise.all([...sourceModules].map((module) => client.reloadModule(module)));
        }
      } catch (error) {
        if (epoch !== reactCatalogEpoch || reactCatalogGeneration !== ownedGeneration) return;
        if (!committed) pendingFailedCatalogFiles.add(file);
        if (experimentalSolidCatalogHmr) solidCatalogError = true;
        server.environments.client?.hot.send({
          type: "error",
          err: {
            message: error instanceof Error ? error.message : String(error),
            stack: "",
            plugin: experimentalReactCatalogHmr
              ? "palamedes:react-catalog-hmr"
              : "palamedes:solid-catalog-hmr",
            id: file,
          },
        });
      }
    });
  }

  /*
   * The sidecar specifier is derived from the source path only, so it stays
   * the same when a module starts using a different set of messages. Vite
   * would keep serving the cached sidecar and locale fragments, and the
   * browser would keep the modules it already evaluated. When the set
   * changes, invalidate them as HMR updates: the edited module's import
   * analysis, which runs after this transform, then adds a fresh `?t=` to
   * the sidecar import, and the reloaded sidecar does the same for its
   * fragment imports. Every environment is covered because SSR may
   * re-transform the module before the browser requests it.
   */
  function registerSidecar(key: string, sourceId: string, compiledIds: string[]): void {
    const previous = sidecarModules.get(key);
    sidecarModules.set(key, { sourceId, compiledIds });
    if (!devServer || !previous || sameMessageSet(previous.compiledIds, compiledIds)) {
      return;
    }
    if (experimentalCatalogHmr) {
      devServer.environments.client?.hot.send({ type: "full-reload" });
    }
    const sidecarId = `${RESOLVED_MESSAGES_PREFIX}${key}`;
    const isSidecarModule = (id: string) => id === sidecarId || id.startsWith(`${sidecarId}/`);
    const timestamp = Date.now();
    if (devServer.environments) {
      for (const devEnvironment of Object.values(devServer.environments)) {
        const environmentGraph = devEnvironment.moduleGraph;
        for (const [id, module] of environmentGraph.idToModuleMap) {
          if (isSidecarModule(id))
            environmentGraph.invalidateModule(module, new Set(), timestamp, true);
        }
      }
      return;
    }
    const graph = devServer.moduleGraph;
    for (const [id, module] of graph.idToModuleMap) {
      if (isSidecarModule(id)) graph.invalidateModule(module, new Set(), timestamp, true);
    }
  }

  function transformErrorMessage(sourceId: string, error: unknown): string {
    const message = error instanceof Error ? error.message : String(error);
    return `Palamedes transform error in ${sourceId}: ${message}`;
  }

  async function getConfigLazy(): Promise<LoadedPalamedesConfig> {
    if (!config) {
      const epoch = reactCatalogEpoch;
      const resolvedConfigPath = resolvePalamedesConfigPath(projectRoot, configPath);
      const loaded = await loadPalamedesConfig({
        projectRoot,
        ...(resolvedConfigPath ? { configPath: resolvedConfigPath } : {}),
        ...(skipValidation === undefined ? {} : { skipValidation }),
      });
      if (experimentalCatalogHmr && epoch !== reactCatalogEpoch) return getConfigLazy();
      config = loaded;
      configDependencies = new Set(getConfigDependencies(config).map(cachedCanonicalPath));
    }
    return config;
  }

  function isConfigChange(id: string): boolean {
    return configDependencies.has(cachedCanonicalPath(stripQuery(id)));
  }

  function addConfigWatchFiles(
    cfg: LoadedPalamedesConfig,
    addWatchFile: (file: string) => void,
  ): void {
    getConfigDependencies(cfg).forEach(addWatchFile);
  }

  function resetConfig(): void {
    config = null;
    canonicalPathCache.clear();
  }

  function resetConfigOnChange(id: string): void {
    if (isConfigChange(id)) {
      resetConfig();
    }
  }

  function getFilterLazy() {
    if (!filter) {
      filter = createPalamedesSourceFilter(include, exclude, { projectRoot });
    }
    return filter;
  }

  function getMdxFilterLazy() {
    if (!mdxFilter) {
      mdxFilter = createPalamedesSourceFilter(undefined, exclude, { projectRoot });
    }
    return mdxFilter;
  }

  function matchesTransformFilter(id: string): boolean {
    if (mdxOverride !== false && MDX_FILE_REGEX.test(id)) {
      return getMdxFilterLazy()(id);
    }
    return getFilterLazy()(id);
  }

  function hasLoadedRouteManifest(server: ViteDevServer | undefined): boolean {
    if (!server) return false;
    if (server.environments) {
      return Object.values(server.environments).some(
        (devEnvironment) => devEnvironment.moduleGraph.getModuleById(RESOLVED_ROUTES) !== undefined,
      );
    }
    return server.moduleGraph.getModuleById(RESOLVED_ROUTES) !== undefined;
  }

  function invalidateLoadedRouteManifest(
    server: ViteDevServer | undefined,
    timestamp = Date.now(),
    isHmr = false,
  ): boolean {
    if (!server) return false;
    let invalidated = false;
    if (server.environments) {
      for (const devEnvironment of Object.values(server.environments)) {
        const envRoutesModule = devEnvironment.moduleGraph.getModuleById(RESOLVED_ROUTES);
        if (envRoutesModule) {
          devEnvironment.moduleGraph.invalidateModule(envRoutesModule, new Set(), timestamp, isHmr);
          invalidated = true;
        }
      }
      return invalidated;
    }
    const serverRoutesModule = server.moduleGraph.getModuleById(RESOLVED_ROUTES);
    if (serverRoutesModule) {
      server.moduleGraph.invalidateModule(serverRoutesModule, new Set(), timestamp, isHmr);
      return true;
    }
    return false;
  }

  function resolveMdxOptions(cfg: LoadedPalamedesConfig): PalamedesMdxConfig {
    const extractSlugs = mdxOverride
      ? (mdxOverride.extractSlugs ?? cfg.mdx?.extractSlugs)
      : cfg.mdx?.extractSlugs;
    const resolved: PalamedesMdxConfig = {
      ...(mdxFrameworkFor(framework) ? { framework: mdxFrameworkFor(framework) } : {}),
      ...cfg.mdx,
      ...mdxOverride,
      ...(extractSlugs !== undefined ? { extractSlugs } : {}),
    };
    if (resolved.runtimeModule) {
      return resolved;
    }

    return {
      ...resolved,
      runtimeModule: resolveMacroRuntimeModule(),
    };
  }

  function isMissingAutoConfig(error: unknown): boolean {
    return (
      configPath === undefined &&
      error instanceof Error &&
      error.message.startsWith(MISSING_CONFIG_ERROR_PREFIX)
    );
  }

  async function validateMdxTranslations(
    cfg: LoadedPalamedesConfig,
    id: string,
    compiledIds: string[],
    addWatchFile: (file: string) => void,
  ): Promise<void> {
    if (!failOnMissing || compiledIds.length === 0) {
      return;
    }

    const catalogs = cfg.catalogs.filter((catalog) => catalogMatchesSource(cfg, catalog, id));
    if (catalogs.length === 0) {
      throw new Error(
        `Cannot validate MDX translations for ${id}: the file is not included in a configured catalog.`,
      );
    }

    for (const catalog of catalogs) {
      const artifactConfig = catalogArtifactConfig(cfg, [catalog]);
      const catalogSourceLocale = resolveCatalogSourceLocale(cfg, catalog);
      for (const locale of cfg.locales) {
        if (locale === catalogSourceLocale || locale === cfg.pseudoLocale) {
          continue;
        }
        const resourcePath = catalogResourcePath(cfg, catalog, locale);
        const result = await compileCatalogArtifactSelectedAsync(
          artifactConfig,
          resourcePath,
          compiledIds,
        );
        result.watchFiles.forEach(addWatchFile);
        if (result.missing.length > 0) {
          throw new Error(
            `${createMissingErrorMessage(locale, result.missing)}\n\n` +
              "You see this error because `failOnMissing=true` in Vite plugin configuration.",
          );
        }
      }
    }
  }

  const plugins: Plugin[] = [];

  // Plugin 1: Report macro resolution errors
  plugins.push({
    name: "palamedes:report-macro-error",
    enforce: "pre" as const,

    resolveId(id) {
      if (PALAMEDES_MACRO_PACKAGE_SET.has(id)) {
        return `${VIRTUAL_MACRO_ERROR_PREFIX}${id}`;
      }
    },

    resolveDynamicImport(id) {
      if (typeof id === "string" && PALAMEDES_MACRO_PACKAGE_SET.has(id)) {
        throw new Error(
          `The macro you imported from "${id}" cannot be dynamically imported.\n` +
            `Palamedes macros must be statically imported.`,
        );
      }
    },

    load(id) {
      if (!id.startsWith(VIRTUAL_MACRO_ERROR_PREFIX)) {
        return null;
      }

      const macroId = id.slice(VIRTUAL_MACRO_ERROR_PREFIX.length);
      throw new Error(
        `The macro you imported from "${macroId}" is being executed outside the context of compilation.\n` +
          `This indicates that @palamedes/vite-plugin is not transforming the file.\n` +
          `Please ensure the plugin is configured correctly in your vite.config.ts`,
      );
    },
  });

  // Plugin 2: Compile MDX before framework JSX transforms.
  if (mdxOverride !== false) {
    const mdxPlugin: Plugin = {
      name: "palamedes:mdx",
      enforce: "pre" as const,

      async config() {
        let cfg: LoadedPalamedesConfig;
        try {
          cfg = await getConfigLazy();
        } catch (error) {
          if (isMissingAutoConfig(error)) {
            return;
          }
          throw error;
        }
        const mdx = {
          ...resolveMdxOptions(cfg),
          includeSourceMetadata: resolvedIncludeSourceMetadata,
        };
        if ((mdx.framework ?? "react") !== "react") {
          return;
        }
        return {
          build: {
            rollupOptions: {
              moduleTypes: {
                ".mdx": "jsx",
              },
            },
          },
        };
      },

      buildStart() {
        mdxModuleIds.clear();
      },

      watchChange(id, change) {
        const cleanId = stripQuery(id);
        if (change.event === "delete") {
          mdxModuleIds.delete(cleanId);
        }
        if (change.event === "create" || change.event === "delete") {
          canonicalPathCache.clear();
        } else {
          canonicalPathCache.delete(id);
          canonicalPathCache.delete(cleanId);
        }
      },

      async transform(source, id) {
        const cleanId = stripQuery(id);
        if (!MDX_FILE_REGEX.test(cleanId) || !matchesTransformFilter(cleanId)) {
          return null;
        }
        const cfg = await getConfigLazy();
        const mdx = {
          ...resolveMdxOptions(cfg),
          includeSourceMetadata: resolvedIncludeSourceMetadata,
        };
        const result = analyzeMdxNative(source, cleanId, mdx);
        mdxModuleIds.add(cleanId);
        addConfigWatchFiles(cfg, (file) => this.addWatchFile(file));
        await validateMdxTranslations(cfg, cleanId, result.compiledIds, (file) =>
          this.addWatchFile(file),
        );

        if (result.diagnostics.length > 0 || !result.code) {
          const details = result.diagnostics
            .map(
              (diagnostic) =>
                `${cleanId}:${diagnostic.primary.line}:${diagnostic.primary.column}: ${diagnostic.message} (${diagnostic.code})`,
            )
            .join("\n");
          const primary = result.diagnostics[0]?.primary;
          this.error({
            name: "PalamedesMdxError",
            code: "PALAMEDES_MDX",
            id: cleanId,
            message: `Palamedes MDX error:\n${details}`,
            ...(primary
              ? {
                  loc: {
                    file: cleanId,
                    line: primary.line,
                    column: Math.max(0, primary.column - 1),
                  },
                }
              : {}),
          });
        }

        let transformedCode: string;
        try {
          transformedCode = await withSidecarImport(result.code, cleanId, result.compiledIds);
        } catch (error) {
          this.error(transformErrorMessage(cleanId, error));
        }

        return {
          code: transformedCode,
          map: result.map,
          ...((mdx.framework ?? "react") === "react" ? { moduleType: "jsx" as const } : {}),
        };
      },

      handleHotUpdate(context) {
        const cleanId = stripQuery(context.file);
        if (!isConfigChange(cleanId)) {
          return;
        }
        resetConfig();
        const modules = [...mdxModuleIds]
          .map((id) => context.server.moduleGraph.getModuleById(id))
          .filter((module): module is NonNullable<typeof module> => module !== undefined);
        modules.forEach((module) => context.server.moduleGraph.invalidateModule(module));
        return modules;
      },
    };

    const mdxTransformHandler = mdxPlugin.transform;
    if (typeof mdxTransformHandler === "function") {
      mdxPlugin.transform = {
        filter: {
          id: MDX_HOOK_ID_REGEX,
        },
        handler: mdxTransformHandler,
      };
    }
    plugins.push(mdxPlugin);
  }

  // Plugin 3: Transform macros
  const transformPlugin: Plugin = {
    name: "palamedes:transform",
    enforce: "pre" as const,

    // Config invalidation belongs on the transform plugin because it is the
    // only Palamedes plugin present for every supported configuration. In
    // particular, MDX and the eager PO loader can both be disabled while the
    // catalog-delivery message sidecars still read this shared config.
    buildStart() {
      resetConfig();
    },

    configureServer(server) {
      const previousServer = devServer;
      devServer = server;
      if (experimentalCatalogHmr) {
        reactCatalogEpoch += 1;
        reactCatalogGeneration = 0;
        reactCatalogSnapshots = new Map();
        reactCatalogUpdate = Promise.resolve();
        lastReactCatalogUpdate = "";
        if (previousServer) sidecarModules.clear();
        resetConfig();
        reactCatalogRestarting = false;
        solidCatalogError = false;
        pendingFailedCatalogFiles.clear();
      }
    },

    watchChange(id, change) {
      if (change?.event === "create" || change?.event === "delete") {
        canonicalPathCache.clear();
      } else {
        canonicalPathCache.delete(id);
        canonicalPathCache.delete(stripQuery(id));
      }
      resetConfigOnChange(id);
    },

    hotUpdate: {
      order: "pre",
      async handler(context) {
        if (!experimentalCatalogHmr) return;
        if (context.type === "create" || context.type === "delete") {
          canonicalPathCache.clear();
        } else {
          canonicalPathCache.delete(context.file);
          canonicalPathCache.delete(stripQuery(context.file));
        }
        const file = cachedCanonicalPath(context.file);
        const reloadKey = `${file}:${context.timestamp}:${context.type}`;
        if (lastReactReload === reloadKey) return [];
        if (reactCatalogRestarting) return [];
        if (
          isConfigChange(file) ||
          (context.type === "delete" &&
            [...sidecarModules.values()].some(
              (entry) => cachedCanonicalPath(entry.sourceId) === file,
            ))
        ) {
          lastReactReload = reloadKey;
          if (isConfigChange(file)) {
            reactCatalogEpoch += 1;
            reactCatalogRestarting = true;
            try {
              await context.server.restart();
            } finally {
              reactCatalogRestarting = false;
            }
            return [];
          }
          for (const [key, entry] of sidecarModules)
            if (cachedCanonicalPath(entry.sourceId) === file) sidecarModules.delete(key);
          resetConfigOnChange(file);
          context.server.environments.client?.hot.send({ type: "full-reload" });
          return [];
        }
        const cfg = await getConfigLazy();
        const isCatalog = cfg.catalogs.some((catalog) =>
          cfg.locales.some(
            (locale) => cachedCanonicalPath(catalogResourcePath(cfg, catalog, locale)) === file,
          ),
        );
        if (!isCatalog) return;
        queueReactCatalogUpdate(file, context.timestamp);
        return [];
      },
    },

    config(viteConfig, env) {
      // Authored source text is diagnostic metadata only and is omitted by
      // default. A missing compiled message throws whether or not it is kept.
      resolvedIncludeSourceMetadata = includeSourceMetadata ?? false;
      stripNonEssentialProps = env.command === "build";
      isBuildCommand = env.command === "build";

      // Installed packages are externalized by default, unlike workspace links.
      // Keep the server adapter and its virtual catalog imports in Vite's graph.
      // Vite 6+ applies `ssr.noExternal` to the `ssr` environment only; the
      // configEnvironment hook below covers other server environments.
      viteConfig.ssr ??= {};
      if (viteConfig.ssr.noExternal !== true) {
        const existing = viteConfig.ssr.noExternal;
        viteConfig.ssr.noExternal = [
          ...(existing ? (Array.isArray(existing) ? existing : [existing]) : []),
          ...SERVER_GRAPH_PACKAGES,
        ];
      }

      // Exclude macro packages and synthesized pure-ESM runtime packages from
      // Vite's dependency pre-bundler.
      // https://github.com/lingui/js-lingui/issues/1464
      if (!viteConfig.optimizeDeps) {
        viteConfig.optimizeDeps = {};
      }
      viteConfig.optimizeDeps.exclude = viteConfig.optimizeDeps.exclude || [];

      for (const packageId of CLIENT_OPTIMIZE_DEPS_EXCLUDE) {
        if (!viteConfig.optimizeDeps.exclude.includes(packageId)) {
          viteConfig.optimizeDeps.exclude.push(packageId);
        }
      }
    },

    // React Server Component frameworks (Waku, @vitejs/plugin-rsc) run server
    // code in environments such as `rsc`. Those environments do not inherit
    // `ssr.noExternal`, so add the same packages to every server consumer.
    // Client environments beyond `client` receive the same `optimizeDeps.exclude`
    // list. Vite runs this after mapping top-level `ssr.noExternal` and
    // `optimizeDeps` onto `ssr` and `client`, which therefore already contain
    // those entries.
    configEnvironment(name, environmentConfig) {
      const consumer = environmentConfig.consumer ?? (name === "client" ? "client" : "server");
      if (consumer === "client") {
        const existingExclude = environmentConfig.optimizeDeps?.exclude ?? [];
        const missingExclude = CLIENT_OPTIMIZE_DEPS_EXCLUDE.filter(
          (packageName) => !existingExclude.includes(packageName),
        );
        if (missingExclude.length === 0) return;
        return { optimizeDeps: { exclude: missingExclude } };
      }
      const noExternal = environmentConfig.resolve?.noExternal;
      if (noExternal === true) return;
      const existing =
        noExternal === undefined ? [] : Array.isArray(noExternal) ? noExternal : [noExternal];
      const missing = SERVER_GRAPH_PACKAGES.filter(
        (packageName) => !existing.includes(packageName),
      );
      if (missing.length === 0) return;
      return { resolve: { noExternal: missing } };
    },

    // Vite normalizes `base` and applies every plugin's config hook before
    // this lifecycle point. Import maps need that final base so asset URLs
    // retain their separator for non-root and relative deployments.
    configResolved(viteConfig) {
      resolvedBase = viteConfig.base;
      if (explicitProjectRoot === undefined && viteConfig.root) {
        const viteRoot = path.resolve(viteConfig.root);
        if (viteRoot !== projectRoot) {
          projectRoot = viteRoot;
          resetConfig();
          filter = null;
          mdxFilter = null;
        }
      }
      legacyBuildSsr = Boolean(viteConfig.build.ssr);
    },

    transform(code, id) {
      const queryStart = id.indexOf("?");
      const cleanId = queryStart === -1 ? id : id.slice(0, queryStart);
      const isComponentFile = COMPONENT_FILE_REGEX.test(cleanId);

      // Host compilers own component subrequests. Transform only the original
      // component before the Vue or Svelte Vite plugin compiles it.
      if (isComponentFile && queryStart !== -1) {
        const query = new URLSearchParams(id.slice(queryStart + 1));
        if (COMPONENT_SUBREQUEST_PARAMS.some((key) => query.has(key))) {
          return null;
        }
      }

      // Check file extension and filter
      if (!matchesTransformFilter(cleanId)) {
        return null;
      }

      // Quick check: skip if no macro imports
      const hasAnyMacroImport = PALAMEDES_MACRO_PACKAGES.some((macroId) => code.includes(macroId));
      if (!hasAnyMacroImport) {
        return null;
      }

      if (isComponentFile) {
        // Import the runtime getter through the message dependency. This keeps
        // the dependency inside the native-edited script block and preserves
        // its source map, rather than appending JavaScript outside the SFC.
        return sidecarKey(cleanId).then((key) => {
          try {
            const result = transformPalamedesMacros(code, cleanId, {
              runtimeModule: `${VIRTUAL_MESSAGES_PREFIX}${key}`,
              includeSourceMetadata: resolvedIncludeSourceMetadata,
              stripNonEssentialProps,
            });
            if (!result.hasChanged) return null;
            registerSidecar(key, cleanId, result.compiledIds);
            return { code: result.code, map: result.map as any };
          } catch (error) {
            return this.error(transformErrorMessage(cleanId, error));
          }
        });
      }

      try {
        const result = transformPalamedesMacros(code, cleanId, {
          runtimeModule:
            experimentalSolidCatalogHmr && !isBuildCommand && !isServer(this)
              ? "virtual:palamedes/solid-catalog-reactivity"
              : macroRuntimeModule,
          includeSourceMetadata: resolvedIncludeSourceMetadata,
          stripNonEssentialProps,
        });

        if (!result.hasChanged) {
          return null;
        }

        const sidecarCode = withSidecarImport(result.code, cleanId, result.compiledIds);
        if (typeof sidecarCode === "string") {
          return {
            code: sidecarCode,
            map: result.map as any,
          };
        }
        return sidecarCode.then(
          (transformedCode) => ({
            code: transformedCode,
            map: result.map as any,
          }),
          (error) => this.error(transformErrorMessage(cleanId, error)),
        );
      } catch (error) {
        this.error(transformErrorMessage(cleanId, error));
      }
    },
  };

  const transformHandler = transformPlugin.transform;
  if (typeof transformHandler === "function") {
    // The hook filter lets Vite skip files without a Palamedes macro import
    // before the JavaScript hook runs. The handler keeps its ID and source
    // checks for hosts that call it without applying filter metadata.
    transformPlugin.transform = {
      filter: {
        // Hook filters receive the raw ID, whereas the handler applies
        // configured include/exclude patterns after stripping queries.
        // Let query IDs through and leave exclusions to that handler so
        // query text cannot reject a source file (e.g. ?scope=node_modules).
        // Globs resolve from projectRoot only in the handler, so a
        // string include skips the ID prefilter rather than risk
        // different glob semantics in the host's hook filter.
        ...(transformIncludes.length > 0 &&
        transformIncludes.every((pattern) => pattern instanceof RegExp)
          ? {
              id: {
                include: [
                  ...transformIncludes,
                  ...(mdxOverride !== false ? [MDX_FILE_REGEX] : []),
                  /\?/,
                ],
              },
            }
          : {}),
        code: [...PALAMEDES_MACRO_PACKAGES],
      },
      handler: transformHandler,
    };
  }
  plugins.push(transformPlugin);

  if (mdxOverride !== false) {
    let developmentConfig: ResolvedConfig;
    plugins.push({
      name: "palamedes:mdx-react-development",
      apply: "serve",
      enforce: "pre",
      configResolved(resolvedConfig) {
        developmentConfig = resolvedConfig;
      },
      async transform(code, id) {
        const cleanId = stripQuery(id);
        if (!mdxModuleIds.has(cleanId)) return null;
        const cfg = await getConfigLazy();
        const mdx = resolveMdxOptions(cfg);
        if ((mdx.framework ?? "react") !== "react") return null;

        // Run after native macro lowering and before Vite's import analysis.
        // Vite's dev JSX transform filters by extension and skips .mdx even
        // when the previous transform returned moduleType: "jsx".
        if (developmentConfig.oxc === false) return null;
        const configured = developmentConfig.oxc?.jsx;
        const jsx = typeof configured === "object" ? configured : {};
        const oxcResult = await viteModule.transformWithOxc(code, cleanId, {
          lang: "jsx",
          jsx: { runtime: "automatic", ...jsx, development: true, refresh: false },
          sourcemap: true,
        });
        return { code: oxcResult.code, map: oxcResult.map, moduleType: "js" };
      },
    });
  }

  // Plugin 4b: message sidecar modules for automatic catalog delivery.
  // Per message-bearing source file, one per-locale module rendered by the
  // native catalog-module renderer (ADR-004: the single generator, so split
  // artifacts stay on the branded parser-free compiled ABI) plus one
  // aggregator that registers the branded exports with the runtime. The
  // bundler then distributes messages along the module graph.
  if (graphSplitting) {
    plugins.push({
      name: "palamedes:message-sidecars",
      ...(experimentalSolidCatalogHmr ? { enforce: "pre" as const } : {}),

      resolveId(id, importer, resolveOptions) {
        if (
          experimentalSolidCatalogHmr &&
          !isBuildCommand &&
          !isServer(this, resolveOptions?.ssr === true)
        ) {
          if (id === "virtual:palamedes/solid-catalog-reactivity")
            return "\0palamedes:solid-catalog-reactivity";
          if (
            id === "@palamedes/solid/compiled" &&
            importer !== "\0palamedes:solid-catalog-reactivity"
          )
            return "\0palamedes:solid-catalog-reactivity";
        }
        if (experimentalCatalogHmr && !isBuildCommand) {
          if (id === REACT_CATALOG_HMR) return RESOLVED_REACT_CATALOG_HMR;
          if (id.startsWith(REACT_SNAPSHOT_PREFIX))
            return `${RESOLVED_REACT_SNAPSHOT_PREFIX}${id.slice(REACT_SNAPSHOT_PREFIX.length)}`;
        }
        if (id.startsWith(BARE_MESSAGES_PREFIX)) return { id, external: true };
        if (id.startsWith(VIRTUAL_MESSAGES_PREFIX)) {
          return `${RESOLVED_MESSAGES_PREFIX}${id.slice(VIRTUAL_MESSAGES_PREFIX.length)}`;
        }
      },

      /*
       * Sidecars are generated modules: they carry compiled messages but have
       * no import edge to the catalog they came from, so the dev server does
       * not know a `.po` edit concerns them and translated UI would keep
       * showing stale messages until a restart. Invalidate them here instead.
       *
       * Every sidecar of a changed catalog is invalidated rather than only
       * those whose ids actually moved: deciding that needs a before/after
       * diff of the catalog, and re-rendering a handful of small generated
       * modules is cheaper than keeping that state correct.
       */
      async load(id, loadOptions) {
        if (
          experimentalSolidCatalogHmr &&
          !isBuildCommand &&
          id === "\0palamedes:solid-catalog-reactivity"
        ) {
          return {
            code: `import { createSignal, getObserver } from "solid-js";\nimport { getI18n as getRuntimeI18n } from ${JSON.stringify(macroRuntimeModule)};\nimport { createTrans } from "@palamedes/solid/internal";\nimport { getI18n as getTransRuntimeI18n } from "@palamedes/runtime";\nexport { buildLocaleSwitchItems } from "@palamedes/solid/compiled";\nconst [revision, setRevision] = createSignal(0);\nlet hasUntrackedRead = false;\nfunction track(){ if (getObserver()) revision(); else hasUntrackedRead = true; }\nexport function getI18n(){ track(); return getRuntimeI18n(); }\nexport const Trans = createTrans(() => { track(); return getTransRuntimeI18n(); });\nexport function notifyCatalog(){ if (hasUntrackedRead) location.reload(); else setRevision(value => value + 1); }`,
            map: null,
          };
        }
        if (experimentalCatalogHmr && !isBuildCommand && id === RESOLVED_REACT_CATALOG_HMR) {
          return {
            code: `${experimentalSolidCatalogHmr ? 'import { notifyCatalog } from "virtual:palamedes/solid-catalog-reactivity";\n' : ""}import { getI18n } from "@palamedes/runtime";\nimport { createDevelopmentCatalogUpdater } from "@palamedes/runtime/internal";\nconst locale=document.documentElement.lang;\nconst update=createDevelopmentCatalogUpdater(generation=>import(/* @vite-ignore */ ${JSON.stringify(`${resolvedBase}@id/__x00__palamedes:react-catalog-snapshot/`)}+generation+"/"+locale),messages=>{getI18n().load(locale,messages);${experimentalSolidCatalogHmr ? "notifyCatalog();" : ""}});\nexport const loadDevelopmentCatalog=update;\nif(import.meta.hot){${experimentalSolidCatalogHmr ? 'let unloading=false;window.addEventListener("beforeunload",()=>{unloading=true;},{once:true});import.meta.hot.on("palamedes:catalog-reload",()=>setTimeout(()=>{if(!unloading)location.reload();},100));' : ""}import.meta.hot.on("palamedes:catalog-update",({generation})=>{void update(generation).catch(()=>{});});}`,
            map: null,
          };
        }
        if (
          experimentalCatalogHmr &&
          !isBuildCommand &&
          id.startsWith(RESOLVED_REACT_SNAPSHOT_PREFIX)
        ) {
          const snapshotLocale = id.slice(RESOLVED_REACT_SNAPSHOT_PREFIX.length).split("/", 2)[1];
          const snapshotConfig = await getConfigLazy();
          if (!snapshotLocale || !snapshotConfig.locales.includes(snapshotLocale))
            this.error("Unknown development catalog locale.");
          addConfigWatchFiles(snapshotConfig, (file) => this.addWatchFile(file));
          for (const catalog of snapshotConfig.catalogs)
            for (const configuredLocale of snapshotConfig.locales)
              this.addWatchFile(catalogResourcePath(snapshotConfig, catalog, configuredLocale));
          let snapshot = reactCatalogSnapshots.get(snapshotLocale);
          if (!snapshot) {
            snapshot = compileReactCatalogSnapshot(
              snapshotConfig,
              snapshotLocale,
              (file) => this.addWatchFile(file),
              (message) => this.warn(message),
            );
            reactCatalogSnapshots.set(snapshotLocale, snapshot);
            snapshot.catch(() => {
              if (reactCatalogSnapshots.get(snapshotLocale) === snapshot)
                reactCatalogSnapshots.delete(snapshotLocale);
            });
          }
          const generation = reactCatalogGeneration;
          return {
            code: `export const generation=${generation};\n${(await snapshot).code}`,
            map: null,
          };
        }
        if (!id.startsWith(RESOLVED_MESSAGES_PREFIX)) {
          return null;
        }

        const [key, locale] = id.slice(RESOLVED_MESSAGES_PREFIX.length).split("/", 2);
        const entry = key === undefined ? undefined : sidecarModules.get(key);
        if (!entry || key === undefined) {
          this.error(
            `Palamedes message sidecar "${key}" was requested before its source module was transformed. ` +
              "This indicates a plugin ordering problem; please report it.",
          );
        }

        const cfg = await getConfigLazy();
        addConfigWatchFiles(cfg, (file) => this.addWatchFile(file));
        const locales = cfg.locales;

        if (locale === undefined) {
          const ssr = isServer(this, loadOptions?.ssr === true);
          const runtimeExport = COMPONENT_FILE_REGEX.test(entry.sourceId)
            ? `export { getI18n } from ${JSON.stringify(macroRuntimeModule)};\n`
            : "";

          if (ssr)
            return { code: runtimeExport || "export {};", map: null, moduleSideEffects: false };

          const initialize =
            `import { createI18n } from "@palamedes/core";\n` +
            `import { initializeClientI18n } from "@palamedes/runtime/internal";\n` +
            `const locale = document.documentElement.lang;\n` +
            `if (!${JSON.stringify(locales)}.includes(locale)) throw new Error("Unsupported document catalog locale.");\n` +
            `const i18n = initializeClientI18n(locale, () => createI18n({ locale, timeZone: document.documentElement.dataset.palamedesTimeZone }));\n`;
          if (isBuildCommand) {
            const boundCode =
              `import { locale as l, messages as m } from "${BARE_MESSAGES_PREFIX}${key}";\n` +
              `import { defineCompiledCatalog } from "@palamedes/core/compiled";\n${
                initialize
              }if (l !== locale) throw new Error("Compiled catalog locale does not match the document.");\n` +
              `i18n.load(locale, defineCompiledCatalog(m));\n${runtimeExport}`;
            return { code: boundCode, map: null, moduleSideEffects: true };
          }

          if (experimentalCatalogHmr) {
            // The complete snapshot owns catalog watch dependencies. Attaching
            // them here would let Vite invalidate React source boundaries
            // before the catalog transaction captures them for refresh.
            await compileBatchedSidecarLocales(cfg, [entry], locales, {
              warn: (message) => this.warn(message),
            });
            return {
              code: `${initialize}import { loadDevelopmentCatalog } from ${JSON.stringify(REACT_CATALOG_HMR)};\nawait loadDevelopmentCatalog(${reactCatalogGeneration});\n${runtimeExport}`,
              map: null,
              moduleSideEffects: true,
            };
          }

          // Development still loads only the active locale; every locale is a
          // genuine generated-module dependency watched by the Vite server.
          const loaders = locales
            .map(
              (name) =>
                `${JSON.stringify(name)}: () => import(${JSON.stringify(`${VIRTUAL_MESSAGES_PREFIX}${key}/${name}`)})`,
            )
            .join(",");
          return {
            code: `${
              initialize
            }const loaders={${loaders}};\nconst fragment=await loaders[locale]().catch(error=>{const failure=new Error("Palamedes catalog dependency failed",{cause:error});if(typeof globalThis.dispatchEvent==="function")globalThis.dispatchEvent(new CustomEvent("palamedes:catalogError",{detail:failure}));throw failure;});\ni18n.load(locale, fragment.messages);\n${runtimeExport}`,
            map: null,
            moduleSideEffects: true,
          };
        }

        if (!locales.includes(locale)) {
          this.error(`Palamedes message sidecar "${key}" requested unknown locale "${locale}".`);
        }

        let selected: Record<string, string> | undefined;
        try {
          const compiled = await compileBatchedSidecarLocales(cfg, [entry], [locale], {
            addWatchFile: (file) => this.addWatchFile(file),
            warn: (message) => this.warn(message),
          });
          selected = compiled.get(locale)?.get(entry);
        } catch (error) {
          this.error(error instanceof Error ? error.message : String(error));
        }

        return { code: renderCatalogModule(selected ?? {}), map: null };
      },

      async generateBundle(_options, bundle) {
        // Client builds always emit the manifest, even with no sidecars: an app
        // that has not written its first message yet still needs one for
        // delivery to serve HTML. It then carries an empty import map per locale.
        if (isServer(this, false, legacyBuildSsr)) {
          return;
        }

        // Import-map URLs only exist for sidecar assets, so an app without any
        // can use a base the map could not express (such as a relative one).
        if (sidecarModules.size > 0) assertImportMapBase(resolvedBase);

        let cfg: LoadedPalamedesConfig;
        try {
          cfg = await getConfigLazy();
        } catch (error) {
          // A project that uses the plugin without a config and without any
          // messages (for example for MDX alone) has no locales to describe.
          if (sidecarModules.size === 0 && isMissingAutoConfig(error)) return;
          throw error;
        }
        const locales = cfg.locales;
        const importMaps = new Map<string, Record<string, string>>(
          locales.map((locale) => [locale, {}]),
        );

        // Which chunk imports which bare message specifier, so servers can
        // emit modulepreload hints for the mapped assets of the chunks they
        // are about to serve and message assets load in parallel with the
        // code instead of one waterfall step behind it.
        const chunkImports: Record<string, string[]> = {};
        const importingChunks = new Map<string, number>();
        for (const fileName of Object.keys(bundle).sort()) {
          const output = bundle[fileName];
          if (!output || output.type !== "chunk") {
            continue;
          }
          const bareImports = output.imports
            .filter((imported) => imported.startsWith(BARE_MESSAGES_PREFIX))
            .sort();
          if (bareImports.length > 0) {
            chunkImports[fileName] = bareImports;
            for (const bare of bareImports) {
              importingChunks.set(bare, (importingChunks.get(bare) ?? 0) + 1);
            }
            // These specifiers are resolved by the document import map, not
            // asset URLs. Keep them in our locale manifest and emitted source,
            // but exclude them from framework route preload manifests.
            output.imports = output.imports.filter(
              (imported) => !imported.startsWith(BARE_MESSAGES_PREFIX),
            );
          }
        }

        // Rollup places each module in exactly one output chunk, and a
        // chunk's modules always load together, so the sidecars a chunk
        // imports share one asset per locale. A sidecar that no chunk or more
        // than one chunk imports keeps an asset of its own. Both orders are
        // sorted for determinism: sidecarModules fills in transform order,
        // which varies between builds.
        const groups: string[][] = [];
        const grouped = new Set<string>();
        for (const bareImports of Object.values(chunkImports)) {
          const keys = bareImports
            .filter((bare) => importingChunks.get(bare) === 1)
            .map((bare) => bare.slice(BARE_MESSAGES_PREFIX.length))
            .filter((key) => sidecarModules.has(key));
          if (keys.length === 0) continue;
          groups.push(keys);
          keys.forEach((key) => grouped.add(key));
        }
        for (const key of [...sidecarModules.keys()].sort()) {
          if (!grouped.has(key)) groups.push([key]);
        }

        const entryByKey = new Map<string, SidecarEntry>();
        const orderedEntries: SidecarEntry[] = [];
        for (const keys of groups) {
          for (const key of keys) {
            const entry = sidecarModules.get(key)!;
            entryByKey.set(key, entry);
            orderedEntries.push(entry);
          }
        }
        const compiledByLocale = await compileBatchedSidecarLocales(cfg, orderedEntries, locales, {
          warn: (message) => this.warn(message),
        });

        for (const keys of groups) {
          for (const locale of locales) {
            const localeSelections = compiledByLocale.get(locale)!;
            const selections: [string, Record<string, string>][] = keys.map((key) => [
              key,
              localeSelections.get(entryByKey.get(key)!) ?? {},
            ]);
            const union = mergeSelections(selections.map(([, selected]) => selected));
            const assets: [string, Record<string, string>, string[]][] = union
              ? [[messageGroupName(keys), union, keys]]
              : selections.map(([key, selected]) => [key, selected, [key]]);
            for (const [name, messages, members] of assets) {
              const asset = bareMessageAsset(renderCatalogModule(messages), locale);
              const contentHash = createHash("sha256").update(asset).digest("hex").slice(0, 8);
              const fileName = `assets/palamedes-m-${name}.${locale}-${contentHash}.js`;
              this.emitFile({ type: "asset", fileName, source: asset });
              for (const key of members) {
                importMaps.get(locale)![`${BARE_MESSAGES_PREFIX}${key}`] =
                  `${resolvedBase}${fileName}`;
              }
            }
          }
        }

        const manifest: {
          locales: string[];
          importMaps: Record<string, string>;
          chunkImports: Record<string, string[]>;
        } = {
          locales,
          importMaps: {},
          chunkImports,
        };
        for (const [locale, imports] of importMaps) {
          const sorted = Object.fromEntries(
            Object.entries(imports).sort(([a], [b]) => a.localeCompare(b)),
          );
          const source = JSON.stringify({ imports: sorted });
          const contentHash = createHash("sha256").update(source).digest("hex").slice(0, 8);
          const fileName = `assets/palamedes-importmap.${locale}-${contentHash}.json`;
          this.emitFile({ type: "asset", fileName, source });
          manifest.importMaps[locale] = fileName;
        }
        this.emitFile({
          type: "asset",
          fileName: SPLIT_MANIFEST_NAME,
          source: JSON.stringify(manifest, null, 2),
        });
      },
    });
  }

  // React Router reloads the old document when importing a lazy route rejects.
  // A generated facade keeps that import valid and throws from the route's
  // normal render boundary instead, so its catalog-independent error UI runs.
  plugins.push({
    name: "palamedes:react-router-route-boundaries",
    augmentChunkHash(chunk) {
      if (!chunk.facadeModuleId?.includes("?__react-router-build-client-route")) return;
      return (
        createHash("sha256")
          // Rollup calls augmentChunkHash before rendered code exists. Hash the
          // complete generated template with a stable route-asset placeholder;
          // this couples facade-generator changes and export-shape changes to
          // the entry filename instead of relying on a fixed marker.
          .update(routeFacadeSource("./palamedes-route-[content-hash].js", chunk.exports))
          .digest("hex")
      );
    },
    generateBundle: {
      // Vite resolves lazy-import preload markers during generateBundle. Move
      // route code only afterward so emitted assets never retain those markers.
      order: "post",
      handler(_options, bundle) {
        for (const chunk of Object.values(bundle)) {
          if (
            chunk.type !== "chunk" ||
            !chunk.facadeModuleId?.includes("?__react-router-build-client-route")
          )
            continue;
          const facade = createRouteFacade(chunk);
          this.emitFile({
            type: "asset",
            fileName: facade.assetFileName,
            source: facade.assetSource,
          });
          chunk.code = facade.facadeSource;
          chunk.map = null;
        }
      },
    },
  });

  // Static HTML applications have no SSR host to bind an import map. Delay
  // their module entry until the document's locale policy selected a map.
  plugins.push({
    name: "palamedes:html-delivery",
    enforce: "post",
    generateBundle(_options, bundle) {
      const manifestAsset = bundle[SPLIT_MANIFEST_NAME];
      if (!manifestAsset || manifestAsset.type !== "asset") return;
      const manifest = JSON.parse(String(manifestAsset.source)) as {
        importMaps: Record<string, string>;
      };
      const maps = Object.fromEntries(
        Object.entries(manifest.importMaps).map(([locale, file]) => {
          const asset = bundle[file];
          if (!asset || asset.type !== "asset")
            throw new Error("Missing generated locale import map.");
          return [locale, JSON.parse(String(asset.source))];
        }),
      );
      // With no message sidecars every map is empty. There is nothing to bind,
      // so leave the HTML as built rather than delaying its entry behind a
      // locale check that gains nothing.
      if (Object.values(maps).every((map) => Object.keys(map.imports ?? {}).length === 0)) return;
      for (const output of Object.values(bundle)) {
        if (output.type !== "asset" || !output.fileName.endsWith(".html")) continue;
        const entries: string[] = [];
        let nonceAttribute = "";
        let html = String(output.source).replace(
          /<script\b[^>]*type=["']module["'][^>]*>[\s\S]*?<\/script>/giu,
          (script) => {
            const src = script.match(/\bsrc=["']([^"']+)["']/iu)?.[1];
            if (!src) return script;
            nonceAttribute ||= script.match(/\bnonce=["'][^"']*["']/iu)?.[0] ?? "";
            entries.push(src);
            return "";
          },
        );
        if (!entries.length) continue;
        html = html.replace(/<link\b[^>]*rel=["']modulepreload["'][^>]*>/giu, "");
        const code = `const maps=${JSON.stringify(maps)};try{const locale=document.documentElement.lang;if(!Object.hasOwn(maps,locale))throw new Error("Unsupported document catalog locale.");const map=document.createElement("script");map.type="importmap";map.nonce=document.querySelector("script[data-palamedes-entry]")?.nonce||"";map.textContent=JSON.stringify(maps[locale]);document.head.append(map);await Promise.all(${JSON.stringify(entries)}.map(url=>import(url)))}catch(error){const template=document.querySelector("template[data-palamedes-error]");if(template){document.body.replaceChildren(template.content.cloneNode(true));}else{document.body.innerHTML='<main role="alert"><h1>This page is temporarily unavailable.</h1><p>Reload the page to try again.</p><a href="" target="_self">Reload page</a> <a href="/" target="_self">Go home</a></main>';}}`;
        const hash = createHash("sha256").update(code).digest("hex").slice(0, 12);
        const fileName = `assets/palamedes-entry-${hash}.js`;
        this.emitFile({ type: "asset", fileName, source: code });
        output.source = html.replace(
          "</body>",
          `<script type="module" data-palamedes-entry ${nonceAttribute} src="${resolvedBase}${fileName}"></script></body>`,
        );
      }
    },
  });

  // Node backends import one i18n setup from @palamedes/runtime/node. Without
  // a bundler it runs runtime macros on precompiled catalogs; a server build
  // compiles the macros, so it gets the bundled catalog store instead.
  plugins.push({
    name: "palamedes:node-i18n",
    enforce: "pre",
    resolveId(id, importer, resolveOptions) {
      if (id !== NODE_I18N) return null;
      if (!isServer(this, resolveOptions?.ssr === true, legacyBuildSsr)) return null;
      return this.resolve(BUNDLED_NODE_I18N, importer, { skipSelf: true });
    },
  });

  // Plugin 4: PO file loader
  plugins.push({
    name: "palamedes:server-catalogs",
    resolveId(id) {
      return id === VIRTUAL_SERVER_CATALOGS ? RESOLVED_SERVER_CATALOGS : undefined;
    },
    async load(id, loadOptions) {
      if (id !== RESOLVED_SERVER_CATALOGS) return null;
      if (!isServer(this, loadOptions?.ssr === true, legacyBuildSsr)) {
        this.error(
          "virtual:palamedes/server-catalogs is server-only and cannot be loaded in a browser build.",
        );
      }
      const cfg = await getConfigLazy();
      addConfigWatchFiles(cfg, (file) => this.addWatchFile(file));
      const loaders = Object.fromEntries(
        cfg.locales.map((locale) => {
          const imports = cfg.catalogs.map((catalog) => catalogResourcePath(cfg, catalog, locale));
          const expressions = imports.map(
            (resourcePath) =>
              `import(${JSON.stringify(resourcePath.replaceAll("\\", "/"))}).then((module) => module.messages)`,
          );
          return [
            locale,
            `() => Promise.all([${expressions.join(",")}]).then((catalogs) => catalogs.flat())`,
          ];
        }),
      );
      const loaderCode = Object.entries(loaders)
        .map(([locale, expression]) => `${JSON.stringify(locale)}: ${expression}`)
        .join(",");
      return {
        code: `import { createServerCatalogStore } from "@palamedes/runtime/server";\nconst loaders={${loaderCode}};\nconst store=createServerCatalogStore({load:({locale})=>{if(!Object.hasOwn(loaders,locale)) throw new Error("Unsupported catalog locale"); return loaders[locale]();}});\nexport const loadServerCatalog=(locale)=>store.load(locale);`,
        map: null,
      };
    },
  });

  // Plugin 5: Strictly lazy localized route manifest (`palamedes:routes`).
  // Performs zero route compilation and emits zero bytes unless an application
  // explicitly imports `"palamedes:routes"`.
  plugins.push({
    name: "palamedes:routes",

    buildStart() {
      routeManifestWatchFiles.clear();
    },

    resolveId(id) {
      if (id === VIRTUAL_ROUTES) {
        return RESOLVED_ROUTES;
      }
    },

    async load(id) {
      if (id !== RESOLVED_ROUTES) {
        return null;
      }

      const cfg = await getConfigLazy();
      addConfigWatchFiles(cfg, (file) => this.addWatchFile(file));

      const result = compileRouteManifest({
        config: catalogArtifactConfig(cfg),
        locales: cfg.locales,
        defaultLocale: cfg.sourceLocale,
      });

      routeManifestWatchFiles.clear();
      for (const file of result.watchFiles) {
        this.addWatchFile(file);
        routeManifestWatchFiles.add(cachedCanonicalPath(file));
      }

      const errors: string[] = [];
      for (const diagnostic of result.diagnostics) {
        const location = diagnostic.catalogPath ? `${diagnostic.catalogPath}: ` : "";
        const formatted = `[${diagnostic.code}] ${location}${diagnostic.message}`;
        if (diagnostic.severity === "error") {
          errors.push(formatted);
        } else if (diagnostic.severity === "warning") {
          this.warn(formatted);
        }
      }

      if (errors.length > 0) {
        this.error(`Palamedes route manifest compilation failed:\n${errors.join("\n")}`);
      }

      const routeManifestData = {
        locales: result.locales,
        ...(result.locales.includes(result.defaultLocale)
          ? { sourceLocale: result.defaultLocale }
          : {}),
        segmentsByLocale: result.segmentsByLocale,
      };

      const serialized = serializeRouteManifestJson(routeManifestData);
      return {
        code:
          'import { createRouteManifest } from "@palamedes/core/routes";\n' +
          `export const routeManifestData = ${serialized};\n` +
          "export const routeManifest = createRouteManifest(routeManifestData);\n" +
          "export default routeManifest;\n",
        map: null,
      };
    },

    watchChange(id) {
      if (!hasLoadedRouteManifest(devServer)) {
        return;
      }
      const canonicalFile = cachedCanonicalPath(stripQuery(id));
      if (!routeManifestWatchFiles.has(canonicalFile) && !isConfigChange(canonicalFile)) {
        return;
      }
      if (isConfigChange(canonicalFile)) {
        resetConfig();
      }
      invalidateLoadedRouteManifest(devServer);
    },

    async hotUpdate(context) {
      const server = context.server ?? devServer;
      if (!hasLoadedRouteManifest(server)) {
        return;
      }
      const canonicalFile = cachedCanonicalPath(stripQuery(context.file));
      const isConfig = isConfigChange(canonicalFile);
      let isCatalogFile = routeManifestWatchFiles.has(canonicalFile);
      if (!isConfig && !isCatalogFile) {
        try {
          const cfg = await getConfigLazy();
          isCatalogFile = cfg.catalogs.some((catalog) =>
            cfg.locales.some(
              (locale) =>
                cachedCanonicalPath(catalogResourcePath(cfg, catalog, locale)) === canonicalFile,
            ),
          );
        } catch {
          return;
        }
      }
      if (!isConfig && !isCatalogFile) {
        return;
      }
      if (isConfig) {
        resetConfig();
      }

      const currentRoutesModule = this.environment?.moduleGraph.getModuleById(RESOLVED_ROUTES);
      if (currentRoutesModule) {
        this.environment.moduleGraph.invalidateModule(
          currentRoutesModule,
          new Set(),
          context.timestamp,
          true,
        );
        return context.modules.includes(currentRoutesModule)
          ? context.modules
          : [...context.modules, currentRoutesModule];
      }

      invalidateLoadedRouteManifest(server, context.timestamp, true);
    },
  });

  if (enablePoLoader) {
    plugins.push({
      name: "palamedes:po-loader",

      async transform(src, id) {
        if (!PO_FILE_REGEX.test(id)) {
          return null;
        }

        const cfg = await getConfigLazy();
        addConfigWatchFiles(cfg, (file) => this.addWatchFile(file));
        const cleanId = stripQuery(id);
        const locale = catalogLocaleForResource(cfg, cleanId, cachedCanonicalPath);
        const result = await compileCatalogModuleAsync(catalogArtifactConfig(cfg), cleanId, {
          locale,
          pseudoLocale: cfg.pseudoLocale,
          failOnMissing,
          missingFailureHint:
            "You see this error because `failOnMissing=true` in Vite plugin configuration.",
        });

        result.watchFiles.forEach((file: string) => this.addWatchFile(file));
        // this.warn deduplicates and shows up in Vite's overlay/diagnostics.
        result.warnings.forEach((warning) => this.warn(warning));

        return {
          code: result.code,
          map: null,
        };
      },
    });
  }

  return plugins;
}

export default palamedes;
