import path from "node:path";
import { createHash } from "node:crypto";
import fs, { accessSync, constants, readFileSync, realpathSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { access } from "node:fs/promises";
import { createJiti } from "jiti";
import picomatch from "picomatch";
import { parse as parseToml } from "smol-toml";
import { parse as parseYaml } from "yaml";

export {
  createPalamedesSourceFilter,
  resolvePalamedesConfigPath,
  resolvePalamedesProjectRoot,
  type PalamedesFilterPattern,
  type PalamedesSourceFilter,
  type PalamedesSourceFilterOptions,
} from "./projectPaths";

export const CONFIG_FILENAMES = [
  "palamedes.yaml",
  "palamedes.yml",
  "palamedes.json",
  "palamedes.toml",
  "palamedes.config.ts",
  "palamedes.config.js",
  "palamedes.config.mjs",
  "palamedes.config.cjs",
] as const;

export type PalamedesFallbackLocales = string[] | Record<string, string[]>;
export type PalamedesSourceReferenceRoot = "git" | "lingui" | "config" | (string & {});

export type PalamedesPoOutputOptions = {
  lineBreaks?: "auto" | "off";
};

export type PalamedesCatalogConfig = {
  path: string;
  format?: "po" | "fcl";
  po?: PalamedesPoOutputOptions;
  sourceLocale?: string;
  include: string[];
  exclude?: string[];
};

export type PalamedesMdxConfig = {
  framework?: "react" | "solid";
  translatableAttributes?: string[];
  frontMatterFields?: string[];
  transModule?: string;
  runtimeModule?: string;
  ignoreDirective?: string;
  /**
   * Include authored source messages in generated MDX modules as diagnostic
   * source metadata. Defaults to `false`; it never supplies runtime output.
   */
  includeSourceMetadata?: boolean;
  /**
   * Extract MDX page slugs under the `"URL Slug"` gettext context, deriving a
   * filename-based default slug when frontmatter omits `slug`. Defaults to `false`.
   */
  extractSlugs?: boolean;
};

export type PalamedesSourceRuleLevel = "off" | "info" | "warning" | "error";

export type PalamedesLintConfig = {
  rules?: {
    placeholderOnly?: PalamedesSourceRuleLevel;
    emptyComponentOnly?: PalamedesSourceRuleLevel;
    preferTransInJsx?: PalamedesSourceRuleLevel;
    pseudoPlural?: PalamedesSourceRuleLevel;
  };
};

export type PalamedesPluginDeclaration = string | readonly [specifier: string, options: unknown];

export type PalamedesConfig = {
  locales: string[];
  sourceLocale: string;
  fallbackLocales?: PalamedesFallbackLocales;
  pseudoLocale?: string;
  sourceReferenceRoot?: PalamedesSourceReferenceRoot;
  referenceScopes?: boolean;
  mdx?: PalamedesMdxConfig;
  lint?: PalamedesLintConfig;
  catalogs: PalamedesCatalogConfig[];
  plugins?: PalamedesPluginDeclaration[];
};

type PalamedesDataConfig = {
  $schema?: unknown;
  locales?: unknown;
  "source-locale"?: unknown;
  source_locale?: unknown;
  "fallback-locales"?: unknown;
  fallback_locales?: unknown;
  "pseudo-locale"?: unknown;
  pseudo_locale?: unknown;
  "source-reference-root"?: unknown;
  source_reference_root?: unknown;
  "reference-scopes"?: unknown;
  reference_scopes?: unknown;
  mdx?: unknown;
  lint?: unknown;
  catalogs?: unknown;
  plugins?: unknown;
  // These data-only CLI options are intentionally ignored by the JavaScript
  // loader, but remain valid in shared config files.
  "extract-threads"?: unknown;
  extract_threads?: unknown;
  "extract-cache"?: unknown;
  extract_cache?: unknown;
};

export type LoadedPalamedesConfig = {
  /**
   * Real paths whose contents contributed to this resolved configuration.
   * Populated by the loaders; optional for compatibility with caller-created values.
   */
  configDependencies?: string[];
  configPath: string;
  rootDir: string;
  sourceReferenceRoot: string;
  referenceScopes: boolean;
} & Omit<PalamedesConfig, "sourceReferenceRoot" | "referenceScopes">;

type ConfigDependencyInput = Pick<LoadedPalamedesConfig, "configPath" | "configDependencies">;

/** Return the files whose contents define a loaded configuration. */
export function getConfigDependencies(config: ConfigDependencyInput): string[] {
  return Array.isArray(config.configDependencies) ? config.configDependencies : [config.configPath];
}

const CONFIG_DIGEST_RACY_WINDOW_MS = 1000;
const CONFIG_DIGEST_CACHE_MAX_ENTRIES = 128;

type DependencyStatFingerprint = {
  dev: number;
  ino: number;
  size: number;
  mtimeMs: number;
  ctimeMs: number;
};

type CachedConfigDigest = {
  dependencies: string[];
  stats: DependencyStatFingerprint[];
  capturedAtMs: number;
  digest: string;
};

type ConfigDependencyResolutionCacheEntry = {
  rawDependencies: string[];
  rawSnapshot: string[];
  sortedDependencies: string[];
  cacheKey: string;
};

const configDigestCache = new Map<string, CachedConfigDigest>();
const configDependencyOrderCache = new WeakMap<
  ConfigDependencyInput,
  ConfigDependencyResolutionCacheEntry
>();

function toStatFingerprint(stat: fs.Stats): DependencyStatFingerprint {
  return {
    dev: stat.dev,
    ino: stat.ino,
    size: stat.size,
    mtimeMs: stat.mtimeMs,
    ctimeMs: stat.ctimeMs,
  };
}

function statMatchesFingerprint(current: fs.Stats, previous: DependencyStatFingerprint): boolean {
  return (
    current.dev === previous.dev &&
    current.ino === previous.ino &&
    current.size === previous.size &&
    current.mtimeMs === previous.mtimeMs &&
    current.ctimeMs === previous.ctimeMs
  );
}

function isStatSettled(stat: DependencyStatFingerprint, capturedAtMs: number): boolean {
  return (
    stat.mtimeMs <= capturedAtMs &&
    stat.ctimeMs <= capturedAtMs &&
    capturedAtMs - stat.mtimeMs >= CONFIG_DIGEST_RACY_WINDOW_MS &&
    capturedAtMs - stat.ctimeMs >= CONFIG_DIGEST_RACY_WINDOW_MS
  );
}

function setCachedConfigDigest(cacheKey: string, entry: CachedConfigDigest): void {
  if (
    configDigestCache.size >= CONFIG_DIGEST_CACHE_MAX_ENTRIES &&
    !configDigestCache.has(cacheKey)
  ) {
    const oldestKey = configDigestCache.keys().next().value;
    if (oldestKey !== undefined) {
      configDigestCache.delete(oldestKey);
    }
  }
  configDigestCache.set(cacheKey, entry);
}

function resolveMultiDependencyOrder(
  config: ConfigDependencyInput,
  rawDependencies: string[],
): { sortedDependencies: string[]; cacheKey: string } {
  const cached = configDependencyOrderCache.get(config);
  if (
    cached &&
    cached.rawDependencies === rawDependencies &&
    cached.rawSnapshot.length === rawDependencies.length
  ) {
    let unchanged = true;
    for (let index = 0; index < rawDependencies.length; index += 1) {
      if (rawDependencies[index] !== cached.rawSnapshot[index]) {
        unchanged = false;
        break;
      }
    }
    if (unchanged) {
      return cached;
    }
  }

  const rawSnapshot = [...rawDependencies];
  const sortedDependencies = [...rawDependencies].sort();
  const cacheKey = sortedDependencies.join("\0");
  configDependencyOrderCache.set(config, {
    rawDependencies,
    rawSnapshot,
    sortedDependencies,
    cacheKey,
  });
  return { sortedDependencies, cacheKey };
}

function digestSingleDependency(dependency: string): string {
  const capturedAtMs = Date.now();
  const stat = fs.statSync(dependency);
  const cached = configDigestCache.get(dependency);
  if (
    cached &&
    cached.dependencies.length === 1 &&
    cached.dependencies[0] === dependency &&
    stat.isFile() &&
    statMatchesFingerprint(stat, cached.stats[0]!) &&
    isStatSettled(cached.stats[0]!, cached.capturedAtMs)
  ) {
    return cached.digest;
  }

  const digest = createHash("sha256");
  digest.update(dependency);
  digest.update("\0");
  digest.update(fs.readFileSync(dependency));
  digest.update("\0");
  const hex = digest.digest("hex");

  if (stat.isFile()) {
    setCachedConfigDigest(dependency, {
      dependencies: [dependency],
      stats: [toStatFingerprint(stat)],
      capturedAtMs,
      digest: hex,
    });
  }
  return hex;
}

/**
 * Hash a configuration's dependency paths and contents in a stable order.
 *
 * The path and content separators are part of the cache contract: keep them
 * unchanged so framework integrations invalidate identically on every host.
 */
export function digestConfig(config: ConfigDependencyInput): string {
  const rawDependencies = Array.isArray(config.configDependencies)
    ? config.configDependencies
    : null;
  if (rawDependencies === null) {
    return digestSingleDependency(config.configPath);
  }
  if (rawDependencies.length === 1) {
    return digestSingleDependency(rawDependencies[0]!);
  }
  if (rawDependencies.length === 0) {
    return createHash("sha256").digest("hex");
  }

  const { sortedDependencies, cacheKey } = resolveMultiDependencyOrder(config, rawDependencies);
  const capturedAtMs = Date.now();
  const currentStats: fs.Stats[] = [];
  let allRegularFiles = true;
  for (const dependency of sortedDependencies) {
    const stat = fs.statSync(dependency);
    currentStats.push(stat);
    if (!stat.isFile()) {
      allRegularFiles = false;
    }
  }

  const cached = configDigestCache.get(cacheKey);
  if (allRegularFiles && cached && cached.dependencies.length === sortedDependencies.length) {
    let valid = true;
    for (let index = 0; index < sortedDependencies.length; index += 1) {
      if (
        cached.dependencies[index] !== sortedDependencies[index] ||
        !statMatchesFingerprint(currentStats[index]!, cached.stats[index]!) ||
        !isStatSettled(cached.stats[index]!, cached.capturedAtMs)
      ) {
        valid = false;
        break;
      }
    }
    if (valid) {
      return cached.digest;
    }
  }

  const digest = createHash("sha256");
  for (const dependency of sortedDependencies) {
    digest.update(dependency);
    digest.update("\0");
    digest.update(fs.readFileSync(dependency));
    digest.update("\0");
  }
  const hex = digest.digest("hex");

  if (allRegularFiles) {
    setCachedConfigDigest(cacheKey, {
      dependencies: sortedDependencies,
      stats: currentStats.map(toStatFingerprint),
      capturedAtMs,
      digest: hex,
    });
  }
  return hex;
}

export type LoadPalamedesConfigOptions = {
  /**
   * Directory where config discovery starts and that a relative `configPath`
   * resolves from. Defaults to the current working directory.
   */
  projectRoot?: string;
  /** Explicit config file, absolute or relative to `projectRoot`. */
  configPath?: string;
  skipValidation?: boolean;
};

/**
 * Same text as `REMOVED_PALAMEDES_OPTION_MESSAGES.cwd` in `@palamedes/core-node`.
 * The config loader cannot depend on the native package; a parity test in
 * `@palamedes/vite-plugin` keeps the two messages identical.
 */
const REMOVED_CWD_OPTION_MESSAGE =
  "Palamedes v2 renamed cwd to projectRoot: relative configPath values and include/exclude globs resolve from it. Rename the option; the Vite plugin defaults it to Vite's root.";

function resolveLoaderProjectRoot(options: LoadPalamedesConfigOptions): string {
  if ((options as { cwd?: unknown }).cwd !== undefined) {
    throw new Error(REMOVED_CWD_OPTION_MESSAGE);
  }
  return path.resolve(options.projectRoot ?? process.cwd());
}

export function defineConfig(config: PalamedesConfig): PalamedesConfig {
  return config;
}

export async function loadPalamedesConfig(
  options: LoadPalamedesConfigOptions = {},
): Promise<LoadedPalamedesConfig> {
  const projectRoot = resolveLoaderProjectRoot(options);
  const configPath = await resolveConfigPath(projectRoot, options.configPath);
  const loaded = await loadConfigFile(configPath, !options.skipValidation);

  if (!options.skipValidation) {
    validateConfig(loaded.config, configPath);
  }

  return normalizeConfig(loaded.config as PalamedesConfig, configPath, loaded.dependencies);
}

export function loadPalamedesConfigSync(
  options: LoadPalamedesConfigOptions = {},
): LoadedPalamedesConfig {
  const projectRoot = resolveLoaderProjectRoot(options);
  const configPath = resolveConfigPathSync(projectRoot, options.configPath);
  const loaded = loadConfigFileSync(configPath, !options.skipValidation);

  if (!options.skipValidation) {
    validateConfig(loaded.config, configPath);
  }

  return normalizeConfigSync(loaded.config as PalamedesConfig, configPath, loaded.dependencies);
}

type LoadedConfigFile = {
  config: unknown;
  dependencies: string[];
};

async function loadConfigFile(
  configPath: string,
  validateDataKeys: boolean,
): Promise<LoadedConfigFile> {
  if (configPath.endsWith(".yaml") || configPath.endsWith(".yml")) {
    return loadedDataConfig(
      normalizeDataConfig(
        parseYaml(await readFile(configPath, "utf8")) as PalamedesDataConfig,
        configPath,
        validateDataKeys,
      ),
      configPath,
    );
  }

  if (configPath.endsWith(".json")) {
    return loadedDataConfig(
      normalizeDataConfig(
        JSON.parse(await readFile(configPath, "utf8")) as PalamedesDataConfig,
        configPath,
        validateDataKeys,
      ),
      configPath,
    );
  }

  if (configPath.endsWith(".toml")) {
    return loadedDataConfig(
      normalizeDataConfig(
        parseToml(await readFile(configPath, "utf8")) as PalamedesDataConfig,
        configPath,
        validateDataKeys,
      ),
      configPath,
    );
  }

  return loadExecutableConfig(configPath);
}

function loadConfigFileSync(configPath: string, validateDataKeys: boolean): LoadedConfigFile {
  if (configPath.endsWith(".yaml") || configPath.endsWith(".yml")) {
    return loadedDataConfig(
      normalizeDataConfig(
        parseYaml(readFileSync(configPath, "utf8")) as PalamedesDataConfig,
        configPath,
        validateDataKeys,
      ),
      configPath,
    );
  }

  if (configPath.endsWith(".json")) {
    return loadedDataConfig(
      normalizeDataConfig(
        JSON.parse(readFileSync(configPath, "utf8")) as PalamedesDataConfig,
        configPath,
        validateDataKeys,
      ),
      configPath,
    );
  }

  if (configPath.endsWith(".toml")) {
    return loadedDataConfig(
      normalizeDataConfig(
        parseToml(readFileSync(configPath, "utf8")) as PalamedesDataConfig,
        configPath,
        validateDataKeys,
      ),
      configPath,
    );
  }

  return loadExecutableConfig(configPath);
}

function loadedDataConfig(config: unknown, configPath: string): LoadedConfigFile {
  return {
    config,
    dependencies: [canonicalConfigDependencyPath(configPath)],
  };
}

function loadExecutableConfig(configPath: string): LoadedConfigFile {
  const jiti = createJiti(import.meta.url, {
    interopDefault: true,
  });
  const cachedBefore = new Set(Object.values(jiti.cache));
  let modules = new Set<ConfigModule>();

  try {
    const config = unwrapModule(jiti(configPath) as unknown);
    modules = collectLocalConfigModules(jiti.cache, configPath);
    if (modules.size === 0) {
      modules = collectNewLocalConfigModules(jiti.cache, cachedBefore);
    }
    const canonicalConfigPath = canonicalConfigDependencyPath(configPath);
    const transitiveDependencies = new Set(
      [...modules].map((module) => canonicalConfigDependencyPath(module.filename)),
    );
    transitiveDependencies.delete(canonicalConfigPath);
    const dependencies = [canonicalConfigPath, ...[...transitiveDependencies].sort()];

    return { config, dependencies };
  } finally {
    if (modules.size === 0) {
      modules = collectNewLocalConfigModules(jiti.cache, cachedBefore);
    }
    for (const [cacheKey, module] of Object.entries(jiti.cache)) {
      if (modules.has(module)) {
        delete jiti.cache[cacheKey];
      }
    }
  }
}

type ConfigModule = ReturnType<typeof createJiti>["cache"][string];

function collectLocalConfigModules(
  cache: ReturnType<typeof createJiti>["cache"],
  configPath: string,
): Set<ConfigModule> {
  const canonicalConfigPath = canonicalConfigDependencyPath(configPath);
  const root = Object.values(cache).find(
    (module) => canonicalConfigDependencyPath(module.filename) === canonicalConfigPath,
  );
  const modules = new Set<ConfigModule>();

  function visit(module: ConfigModule): void {
    if (modules.has(module) || isNodeModulesPath(module.filename)) {
      return;
    }
    modules.add(module);
    module.children.forEach(visit);
  }

  if (root) {
    visit(root);
  }
  return modules;
}

function collectNewLocalConfigModules(
  cache: ReturnType<typeof createJiti>["cache"],
  cachedBefore: Set<ConfigModule>,
): Set<ConfigModule> {
  return new Set(
    Object.values(cache).filter(
      (module) => !cachedBefore.has(module) && !isNodeModulesPath(module.filename),
    ),
  );
}

function canonicalConfigDependencyPath(value: string): string {
  try {
    return realpathSync.native(value);
  } catch {
    return path.resolve(value);
  }
}

function isNodeModulesPath(value: string): boolean {
  return value.split(path.sep).includes("node_modules");
}

const CAMEL_CASE_DATA_KEYS: [string, string][] = [
  ["sourceLocale", "source-locale"],
  ["fallbackLocales", "fallback-locales"],
  ["pseudoLocale", "pseudo-locale"],
  ["sourceReferenceRoot", "source-reference-root"],
  ["referenceScopes", "reference-scopes"],
  ["extractThreads", "extract-threads"],
  ["extractCache", "extract-cache"],
];

const DATA_CONFIG_KEYS = [
  "locales",
  "source-locale",
  "source_locale",
  "fallback-locales",
  "fallback_locales",
  "pseudo-locale",
  "pseudo_locale",
  "source-reference-root",
  "source_reference_root",
  "reference-scopes",
  "reference_scopes",
  "extract-threads",
  "extract_threads",
  "extract-cache",
  "extract_cache",
  "mdx",
  "lint",
  "catalogs",
  "plugins",
] as const;

const CONFIG_KEYS = [
  "locales",
  "sourceLocale",
  "fallbackLocales",
  "pseudoLocale",
  "sourceReferenceRoot",
  "referenceScopes",
  "mdx",
  "lint",
  "catalogs",
  "plugins",
] as const;

const MDX_DATA_CONFIG_KEYS = [
  "framework",
  "translatable-attributes",
  "translatable_attributes",
  "front-matter-fields",
  "front_matter_fields",
  "trans-module",
  "trans_module",
  "runtime-module",
  "runtime_module",
  "ignore-directive",
  "ignore_directive",
  "include-source-metadata",
  "include_source_metadata",
  "extract-slugs",
  "extract_slugs",
] as const;

const MDX_CONFIG_KEYS = [
  "framework",
  "translatableAttributes",
  "frontMatterFields",
  "transModule",
  "runtimeModule",
  "ignoreDirective",
  "includeSourceMetadata",
  "extractSlugs",
] as const;

/** MDX keys that Palamedes v2 renamed to `include-source-metadata`. */
const REMOVED_MDX_SOURCE_METADATA_KEYS = [
  "keep-source-fallbacks",
  "keep_source_fallbacks",
  "keepSourceFallbacks",
] as const;

function rejectRemovedMdxSourceMetadataKeys(
  record: Record<string, unknown>,
  configPath: string,
  replacement: "include-source-metadata" | "includeSourceMetadata",
): void {
  for (const key of REMOVED_MDX_SOURCE_METADATA_KEYS) {
    if (key in record) {
      throw new Error(
        `Invalid Palamedes config in ${configPath}: Palamedes v2 renamed mdx.${key} to mdx.${replacement}: it only adds diagnostic source metadata. Rename the key; the v2 default is false.`,
      );
    }
  }
}

const LINT_CONFIG_KEYS = ["rules"] as const;

const LINT_RULE_DATA_CONFIG_KEYS = [
  "placeholder-only",
  "empty-component-only",
  "prefer-trans-in-jsx",
  "pseudo-plural",
] as const;

const LINT_RULE_CONFIG_KEYS = [
  "placeholderOnly",
  "emptyComponentOnly",
  "preferTransInJsx",
  "pseudoPlural",
] as const;

const CATALOG_DATA_CONFIG_KEYS = [
  "path",
  "format",
  "po",
  "source-locale",
  "source_locale",
  "include",
  "exclude",
] as const;

const CATALOG_CONFIG_KEYS = ["path", "format", "po", "sourceLocale", "include", "exclude"] as const;

const PO_DATA_CONFIG_KEYS = ["line-breaks", "line_breaks"] as const;
const PO_CONFIG_KEYS = ["lineBreaks"] as const;

/*
 * Data configs are kebab-case (with snake_case aliases). Lingui-style
 * camelCase spellings of known keys used to be dropped silently — changing
 * pseudo-locale exclusion, fallback chains, and origin-path style without a
 * trace. Reject them with a hint instead.
 */
function rejectCamelCaseDataKeys(config: PalamedesDataConfig, configPath: string): void {
  for (const [camel, kebab] of CAMEL_CASE_DATA_KEYS) {
    if (camel in config) {
      throw new Error(
        `Invalid Palamedes config in ${configPath}: unknown key "${camel}". Data configs use kebab-case: "${kebab}".`,
      );
    }
  }
}

function rejectUnknownKeys(
  record: Record<string, unknown>,
  configPath: string,
  fieldPath: string,
  knownKeys: readonly string[],
  allowDataMetadata = false,
): void {
  for (const key of Object.keys(record)) {
    if (knownKeys.includes(key) || (allowDataMetadata && isDataMetadataKey(key))) {
      continue;
    }

    const suggestion = suggestKnownKey(key, knownKeys);
    const suggestionMessage = suggestion === undefined ? "" : ` Did you mean "${suggestion}"?`;
    throw new Error(
      `Invalid Palamedes config in ${configPath}: unknown key "${fieldPath}${key}".${suggestionMessage}`,
    );
  }
}

function isDataMetadataKey(key: string): boolean {
  return key === "$schema" || key.startsWith("x-") || key.startsWith(".");
}

function suggestKnownKey(key: string, knownKeys: readonly string[]): string | undefined {
  const maxDistance = Math.max(1, Math.floor(key.length / 3));
  let bestMatch: string | undefined;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const knownKey of knownKeys) {
    const distance = levenshteinDistance(key, knownKey);
    if (distance < bestDistance) {
      bestMatch = knownKey;
      bestDistance = distance;
    }
  }

  return bestDistance <= maxDistance ? bestMatch : undefined;
}

function levenshteinDistance(left: string, right: string): number {
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);

  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    const current = [leftIndex];
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      current[rightIndex] = Math.min(
        current[rightIndex - 1]! + 1,
        previous[rightIndex]! + 1,
        previous[rightIndex - 1]! + (left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1),
      );
    }
    previous = current;
  }

  return previous[right.length]!;
}

function normalizeDataConfig(
  config: PalamedesDataConfig,
  configPath: string,
  validateDataKeys: boolean,
): PalamedesConfig {
  if (validateDataKeys) {
    rejectCamelCaseDataKeys(config, configPath);
    rejectUnknownKeys(config, configPath, "", DATA_CONFIG_KEYS, true);
  }
  const fallbackLocales = getConfigValue(config, "fallback-locales", "fallback_locales");
  const pseudoLocale = getConfigValue(config, "pseudo-locale", "pseudo_locale");
  const sourceReferenceRoot = getConfigValue(
    config,
    "source-reference-root",
    "source_reference_root",
  );
  const referenceScopes = getConfigValue(config, "reference-scopes", "reference_scopes");
  const mdx =
    config.mdx === undefined
      ? undefined
      : normalizeMdxDataConfig(config.mdx, configPath, validateDataKeys);
  const lint =
    config.lint === undefined
      ? undefined
      : normalizeLintDataConfig(config.lint, configPath, validateDataKeys);

  return {
    locales: config.locales as string[],
    sourceLocale: getConfigValue(config, "source-locale", "source_locale") as string,
    ...(fallbackLocales !== undefined
      ? { fallbackLocales: fallbackLocales as PalamedesFallbackLocales }
      : {}),
    ...(pseudoLocale !== undefined ? { pseudoLocale: pseudoLocale as string } : {}),
    ...(sourceReferenceRoot !== undefined
      ? { sourceReferenceRoot: sourceReferenceRoot as PalamedesSourceReferenceRoot }
      : {}),
    ...(referenceScopes !== undefined ? { referenceScopes: referenceScopes as boolean } : {}),
    ...(mdx !== undefined ? { mdx } : {}),
    ...(lint !== undefined ? { lint } : {}),
    catalogs: normalizeDataCatalogs(
      config.catalogs,
      configPath,
      validateDataKeys,
    ) as PalamedesCatalogConfig[],
    ...(config.plugins !== undefined
      ? { plugins: config.plugins as PalamedesPluginDeclaration[] }
      : {}),
  };
}

function normalizeDataCatalogs(
  value: unknown,
  configPath: string,
  validateDataKeys: boolean,
): unknown {
  if (!Array.isArray(value)) {
    return value;
  }
  return value.map((catalog, index) => {
    if (!catalog || typeof catalog !== "object" || Array.isArray(catalog)) {
      return catalog;
    }
    const record = catalog as Record<string, unknown>;
    if (validateDataKeys) {
      if ("sourceLocale" in record) {
        throw new Error(
          `Invalid Palamedes config in ${configPath}: unknown key "catalogs[${index}].sourceLocale". Data configs use kebab-case: "catalogs[${index}].source-locale".`,
        );
      }
      rejectUnknownKeys(record, configPath, `catalogs[${index}].`, CATALOG_DATA_CONFIG_KEYS);
    }
    const sourceLocale = record["source-locale"] ?? record.source_locale;
    const normalized: Record<string, unknown> = {};
    for (const [key, entryValue] of Object.entries(record)) {
      if (key === "source-locale" || key === "source_locale") {
        continue;
      }
      normalized[key] =
        key === "po"
          ? normalizePoDataConfig(entryValue, configPath, index, validateDataKeys)
          : entryValue;
    }
    if (sourceLocale !== undefined) {
      normalized.sourceLocale = sourceLocale;
    }
    return normalized;
  });
}

function normalizePoDataConfig(
  value: unknown,
  configPath: string,
  catalogIndex: number,
  validateDataKeys: boolean,
): PalamedesPoOutputOptions {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return value as PalamedesPoOutputOptions;
  }
  const record = value as Record<string, unknown>;
  if (validateDataKeys) {
    for (const [camel, kebab] of [["lineBreaks", "line-breaks"]]) {
      if (camel in record) {
        throw new Error(
          `Invalid Palamedes config in ${configPath}: unknown key "catalogs[${catalogIndex}].po.${camel}". Data configs use kebab-case: "catalogs[${catalogIndex}].po.${kebab}".`,
        );
      }
    }
    rejectUnknownKeys(record, configPath, `catalogs[${catalogIndex}].po.`, PO_DATA_CONFIG_KEYS);
  }
  const lineBreaks = record["line-breaks"] ?? record.line_breaks;
  return lineBreaks === undefined ? {} : { lineBreaks: normalizeLineBreaksDataValue(lineBreaks) };
}

/*
 * YAML 1.1 parsers read a bare `off` as the boolean `false`. The `yaml` package
 * follows YAML 1.2 and keeps it a string, but TOML and JSON configs can carry a
 * real boolean here, and so can any 1.1 tooling upstream of us. Map it back
 * rather than reporting "must be \"auto\" or \"off\"" for a config that reads
 * exactly like the documented one.
 */
function normalizeLineBreaksDataValue(value: unknown): PalamedesPoOutputOptions["lineBreaks"] {
  if (value === false) {
    return "off";
  }
  return value as PalamedesPoOutputOptions["lineBreaks"];
}

function normalizeMdxDataConfig(
  value: unknown,
  configPath: string,
  validateDataKeys: boolean,
): PalamedesMdxConfig {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(`Invalid Palamedes config in ${configPath}: "mdx" must be an object.`);
  }
  const record = value as Record<string, unknown>;
  rejectRemovedMdxSourceMetadataKeys(record, configPath, "include-source-metadata");
  if (validateDataKeys) {
    for (const [camel, kebab] of [
      ["translatableAttributes", "translatable-attributes"],
      ["frontMatterFields", "front-matter-fields"],
      ["transModule", "trans-module"],
      ["runtimeModule", "runtime-module"],
      ["ignoreDirective", "ignore-directive"],
      ["includeSourceMetadata", "include-source-metadata"],
      ["extractSlugs", "extract-slugs"],
    ]) {
      if (camel in record) {
        throw new Error(
          `Invalid Palamedes config in ${configPath}: unknown key "mdx.${camel}". Data configs use kebab-case: "mdx.${kebab}".`,
        );
      }
    }
    rejectUnknownKeys(record, configPath, "mdx.", MDX_DATA_CONFIG_KEYS);
  }
  const read = (kebab: string, snake: string) => record[kebab] ?? record[snake];
  const framework = record.framework;
  const translatableAttributes = read("translatable-attributes", "translatable_attributes");
  const frontMatterFields = read("front-matter-fields", "front_matter_fields");
  const transModule = read("trans-module", "trans_module");
  const runtimeModule = read("runtime-module", "runtime_module");
  const ignoreDirective = read("ignore-directive", "ignore_directive");
  const includeSourceMetadata = read("include-source-metadata", "include_source_metadata");
  const extractSlugs = read("extract-slugs", "extract_slugs");

  return {
    ...(framework !== undefined ? { framework: framework as "react" | "solid" } : {}),
    ...(translatableAttributes !== undefined
      ? { translatableAttributes: translatableAttributes as string[] }
      : {}),
    ...(frontMatterFields !== undefined
      ? { frontMatterFields: frontMatterFields as string[] }
      : {}),
    ...(transModule !== undefined ? { transModule: transModule as string } : {}),
    ...(runtimeModule !== undefined ? { runtimeModule: runtimeModule as string } : {}),
    ...(ignoreDirective !== undefined ? { ignoreDirective: ignoreDirective as string } : {}),
    ...(includeSourceMetadata !== undefined
      ? { includeSourceMetadata: includeSourceMetadata as boolean }
      : {}),
    ...(extractSlugs !== undefined ? { extractSlugs: extractSlugs as boolean } : {}),
  };
}

function normalizeLintDataConfig(
  value: unknown,
  configPath: string,
  validateDataKeys: boolean,
): PalamedesLintConfig {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(`Invalid Palamedes config in ${configPath}: "lint" must be an object.`);
  }
  const lint = value as Record<string, unknown>;
  if (validateDataKeys) {
    rejectUnknownKeys(lint, configPath, "lint.", LINT_CONFIG_KEYS);
  }
  const rules = lint.rules;
  if (rules === undefined) {
    return {};
  }
  if (!rules || typeof rules !== "object" || Array.isArray(rules)) {
    throw new TypeError(
      `Invalid Palamedes config in ${configPath}: "lint.rules" must be an object.`,
    );
  }
  const record = rules as Record<string, unknown>;
  if (validateDataKeys) {
    for (const [camel, kebab] of [
      ["placeholderOnly", "placeholder-only"],
      ["emptyComponentOnly", "empty-component-only"],
      ["preferTransInJsx", "prefer-trans-in-jsx"],
      ["pseudoPlural", "pseudo-plural"],
    ]) {
      if (camel in record) {
        throw new Error(
          `Invalid Palamedes config in ${configPath}: unknown key "lint.rules.${camel}". Data configs use kebab-case: "lint.rules.${kebab}".`,
        );
      }
    }
    rejectUnknownKeys(record, configPath, "lint.rules.", LINT_RULE_DATA_CONFIG_KEYS);
  }
  return {
    rules: {
      ...(record["placeholder-only"] !== undefined
        ? { placeholderOnly: record["placeholder-only"] as PalamedesSourceRuleLevel }
        : {}),
      ...(record["empty-component-only"] !== undefined
        ? { emptyComponentOnly: record["empty-component-only"] as PalamedesSourceRuleLevel }
        : {}),
      ...(record["prefer-trans-in-jsx"] !== undefined
        ? { preferTransInJsx: record["prefer-trans-in-jsx"] as PalamedesSourceRuleLevel }
        : {}),
      ...(record["pseudo-plural"] !== undefined
        ? { pseudoPlural: record["pseudo-plural"] as PalamedesSourceRuleLevel }
        : {}),
    },
  };
}

function getConfigValue(
  config: PalamedesDataConfig,
  canonicalKey: keyof PalamedesDataConfig,
  legacyKey: keyof PalamedesDataConfig,
): unknown {
  return config[canonicalKey] ?? config[legacyKey];
}

const VALID_LOCALE_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?$/;

function isValidLocale(locale: string): boolean {
  return locale.length > 0 && !locale.includes("..") && VALID_LOCALE_PATTERN.test(locale);
}

function hasControlCharacters(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
      return true;
    }
  }
  return false;
}

function hasWindowsDrivePrefix(value: string): boolean {
  return /^[A-Za-z]:/.test(value);
}

function isDefaultIgnorableCodePoint(codePoint: number): boolean {
  return (
    codePoint === 0x00_ad ||
    codePoint === 0x03_4f ||
    codePoint === 0x06_1c ||
    (codePoint >= 0x11_5f && codePoint <= 0x11_60) ||
    (codePoint >= 0x17_b4 && codePoint <= 0x17_b5) ||
    (codePoint >= 0x18_0b && codePoint <= 0x18_0f) ||
    (codePoint >= 0x20_0b && codePoint <= 0x20_0f) ||
    (codePoint >= 0x20_2a && codePoint <= 0x20_2e) ||
    (codePoint >= 0x20_60 && codePoint <= 0x20_6f) ||
    codePoint === 0x31_64 ||
    (codePoint >= 0xfe_00 && codePoint <= 0xfe_0f) ||
    codePoint === 0xfe_ff ||
    codePoint === 0xff_a0 ||
    (codePoint >= 0xff_f0 && codePoint <= 0xff_f8) ||
    (codePoint >= 0x1_bc_a0 && codePoint <= 0x1_bc_a3) ||
    (codePoint >= 0x1_d1_73 && codePoint <= 0x1_d1_7a) ||
    (codePoint >= 0xe_00_00 && codePoint <= 0xe_0f_ff)
  );
}

function isReservedLockSegment(segment: string): boolean {
  let normalized = "";
  for (const ch of segment) {
    const codePoint = ch.codePointAt(0);
    if (codePoint === undefined || isDefaultIgnorableCodePoint(codePoint)) {
      continue;
    }
    if (codePoint === 0x01_7f) {
      normalized += "s";
    } else if (codePoint === 0x21_2a) {
      normalized += "k";
    } else if (codePoint >= 0x41 && codePoint <= 0x5a) {
      normalized += String.fromCharCode(codePoint + 32);
    } else {
      normalized += ch;
    }
  }
  return normalized.replace(/[. ]+$/, "") === ".pmds-lock";
}

function validateCatalogPathPattern(catalogPath: string): string | undefined {
  if (catalogPath.trim().length === 0) {
    return "catalog path must be non-empty";
  }
  if (hasControlCharacters(catalogPath)) {
    return "catalog path must not contain control characters";
  }
  if (
    path.isAbsolute(catalogPath) ||
    catalogPath.startsWith("/") ||
    catalogPath.startsWith("\\") ||
    hasWindowsDrivePrefix(catalogPath) ||
    hasWindowsDrivePrefix(catalogPath.replaceAll("{locale}", "a"))
  ) {
    return "catalog path must be relative to the config directory";
  }
  if (catalogPath.endsWith("/") || catalogPath.endsWith("\\")) {
    return "catalog path must not end with a path separator";
  }
  const segments = catalogPath.replaceAll("\\", "/").split("/");
  let hasNormal = false;
  let firstNormal: string | undefined;
  let lastNonEmpty = "";
  for (const segment of segments) {
    if (segment === "") {
      continue;
    }
    lastNonEmpty = segment;
    if (segment === ".") {
      continue;
    }
    if (segment === "..") {
      return "catalog path must not contain parent-directory ('..') segments";
    }
    if (isReservedLockSegment(segment)) {
      return "catalog path must not use the reserved '.pmds-lock' lock name";
    }
    if (
      hasWindowsDrivePrefix(segment) ||
      hasWindowsDrivePrefix(segment.replaceAll("{locale}", "a"))
    ) {
      return "catalog path must not contain Windows drive prefixes";
    }
    if (firstNormal === undefined) {
      firstNormal = segment;
    }
    hasNormal = true;
  }
  if (lastNonEmpty === ".") {
    return "catalog path must not end with a current-directory ('.') segment";
  }
  if (!hasNormal) {
    return "catalog path must name a file path inside the config directory";
  }
  if (
    firstNormal !== undefined &&
    (hasWindowsDrivePrefix(firstNormal) ||
      hasWindowsDrivePrefix(firstNormal.replaceAll("{locale}", "a")))
  ) {
    return "catalog path must be relative to the config directory";
  }
  return undefined;
}

export function resolveCatalogPath(
  config: Pick<LoadedPalamedesConfig, "rootDir">,
  catalogPath: string,
  locale: string,
): string {
  if (!isValidLocale(locale)) {
    throw new Error(
      `Invalid locale "${locale}". Locales must use only ASCII letters, digits, '-', '_', or '.', without leading/trailing dots, '..', or path separators.`,
    );
  }
  const pathReason = validateCatalogPathPattern(catalogPath);
  if (pathReason !== undefined) {
    throw new Error(`Invalid catalog path "${catalogPath}": ${pathReason}.`);
  }
  const expanded = catalogPath.replaceAll("{locale}", locale);
  const expandedReason = validateCatalogPathPattern(expanded);
  if (expandedReason !== undefined) {
    throw new Error(`Invalid catalog path "${catalogPath}": ${expandedReason}.`);
  }
  // Every placeholder occurrence, matching the Rust resolver's `str::replace`
  // and the Next loader; a path may name the locale in a directory and a file.
  const rootDir = path.resolve(config.rootDir);
  const resolved = path.resolve(rootDir, expanded.replaceAll("\\", "/"));
  const relative = path.relative(rootDir, resolved);
  if (
    relative === "" ||
    relative === ".." ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative)
  ) {
    throw new Error(
      `Invalid catalog path "${catalogPath}": resolved catalog path escapes root directory ${config.rootDir}.`,
    );
  }
  return resolved;
}

export function resolveConfigPattern(
  config: Pick<LoadedPalamedesConfig, "rootDir">,
  pattern: string,
): string {
  return path.resolve(config.rootDir, pattern);
}

function canonicalCatalogPath(value: string): string {
  try {
    return realpathSync.native(value);
  } catch {
    return path.resolve(value);
  }
}

function normalizeCatalogPath(value: string): string {
  return value.replaceAll("\\", "/");
}

function catalogSourcePattern(
  rootDir: string,
  pattern: string,
  expandBareDirectory: boolean,
): string {
  const absolute = path.resolve(rootDir, pattern);
  if (expandBareDirectory) {
    try {
      if (statSync(absolute).isDirectory()) {
        return `${normalizeCatalogPath(absolute)}/**/*.{js,jsx,ts,tsx,mdx,vue,svelte}`;
      }
    } catch {
      // Keep non-existent paths and explicit glob patterns unchanged.
    }
  }
  return normalizeCatalogPath(absolute);
}

/**
 * Whether a source file belongs to a configured catalog.
 *
 * This is shared by the Vite and Next integrations. Dot-prefixed source path
 * segments intentionally match, matching Vite's historic filter behavior.
 */
export function catalogMatchesSource(
  config: Pick<LoadedPalamedesConfig, "rootDir">,
  catalog: PalamedesCatalogConfig,
  sourcePath: string,
): boolean {
  const rootDir = canonicalCatalogPath(config.rootDir);
  const source = normalizeCatalogPath(canonicalCatalogPath(sourcePath));
  const include = catalog.include.map((pattern) => catalogSourcePattern(rootDir, pattern, true));
  const exclude = (catalog.exclude ?? ["**/node_modules/**"]).map((pattern) =>
    catalogSourcePattern(rootDir, pattern, false),
  );
  const options = { dot: true };

  return (
    include.some((pattern) => picomatch.isMatch(source, pattern, options)) &&
    !exclude.some((pattern) => picomatch.isMatch(source, pattern, options))
  );
}

/** Return the effective source locale for a catalog entry. */
export function resolveCatalogSourceLocale(
  config: Pick<PalamedesConfig, "sourceLocale">,
  catalog: Pick<PalamedesCatalogConfig, "sourceLocale">,
): string {
  return catalog.sourceLocale ?? config.sourceLocale;
}

/** Resolve a configured catalog to its locale-specific on-disk resource path. */
export function catalogResourcePath(
  config: Pick<LoadedPalamedesConfig, "rootDir">,
  catalog: PalamedesCatalogConfig,
  locale: string,
): string {
  const extension = catalog.format ?? "po";
  const configuredPath = resolveCatalogPath(config, catalog.path, locale);
  const configuredExtension = path.posix.extname(catalog.path.replaceAll("\\", "/"));
  if (configuredExtension === `.${extension}`) {
    return configuredPath;
  }
  if (configuredExtension === "." || configuredExtension.toLowerCase() === `.${extension}`) {
    return `${configuredPath.slice(0, -configuredExtension.length)}.${extension}`;
  }
  return `${configuredPath}.${extension}`;
}

export function expandFallbackLocales(
  locales: readonly string[],
  fallbackLocales?: PalamedesFallbackLocales,
): Record<string, string[]> {
  if (!fallbackLocales) {
    return {};
  }

  if (Array.isArray(fallbackLocales)) {
    return locales.reduce<Record<string, string[]>>((acc, locale) => {
      const chain = fallbackLocales.filter((fallback) => fallback !== locale);
      if (chain.length > 0) {
        acc[locale] = [...chain];
      }
      return acc;
    }, {});
  }

  return Object.fromEntries(
    Object.entries(fallbackLocales).map(([locale, chain]) => [
      locale,
      chain.filter((fallback) => fallback !== locale),
    ]),
  );
}

async function resolveConfigPath(projectRoot: string, explicitPath?: string): Promise<string> {
  if (explicitPath) {
    const resolved = path.resolve(projectRoot, explicitPath);
    await assertFileExists(resolved);
    return resolved;
  }

  let current = projectRoot;

  while (true) {
    for (const name of CONFIG_FILENAMES) {
      const candidate = path.join(current, name);
      if (await fileExists(candidate)) {
        return candidate;
      }
    }

    const parent = path.dirname(current);
    if (parent === current) {
      break;
    }
    current = parent;
  }

  throw new Error(
    `Could not find a Palamedes config. Expected one of ${CONFIG_FILENAMES.join(", ")}.`,
  );
}

function resolveConfigPathSync(projectRoot: string, explicitPath?: string): string {
  if (explicitPath) {
    const resolved = path.resolve(projectRoot, explicitPath);
    assertFileExistsSync(resolved);
    return resolved;
  }

  let current = projectRoot;

  while (true) {
    for (const name of CONFIG_FILENAMES) {
      const candidate = path.join(current, name);
      if (fileExistsSync(candidate)) {
        return candidate;
      }
    }

    const parent = path.dirname(current);
    if (parent === current) {
      break;
    }
    current = parent;
  }

  throw new Error(
    `Could not find a Palamedes config. Expected one of ${CONFIG_FILENAMES.join(", ")}.`,
  );
}

function unwrapModule(loaded: unknown): unknown {
  if (
    loaded &&
    typeof loaded === "object" &&
    "default" in loaded &&
    (loaded as { default: unknown }).default !== undefined
  ) {
    return (loaded as { default: unknown }).default;
  }

  return loaded;
}

async function normalizeConfig(
  config: PalamedesConfig,
  configPath: string,
  configDependencies: string[],
): Promise<LoadedPalamedesConfig> {
  const rootDir = path.dirname(configPath);
  return {
    configDependencies,
    configPath,
    rootDir,
    locales: [...config.locales],
    sourceLocale: config.sourceLocale,
    ...(config.fallbackLocales !== undefined ? { fallbackLocales: config.fallbackLocales } : {}),
    ...(config.pseudoLocale !== undefined ? { pseudoLocale: config.pseudoLocale } : {}),
    sourceReferenceRoot: await resolveSourceReferenceRoot(config.sourceReferenceRoot, rootDir),
    referenceScopes: config.referenceScopes ?? true,
    ...(config.mdx ? { mdx: cloneMdxConfig(config.mdx) } : {}),
    ...(config.lint ? { lint: cloneLintConfig(config.lint) } : {}),
    catalogs: config.catalogs.map((catalog) => ({
      path: catalog.path,
      ...(catalog.format !== undefined ? { format: catalog.format } : {}),
      ...(catalog.po !== undefined ? { po: { ...catalog.po } } : {}),
      ...(catalog.sourceLocale !== undefined ? { sourceLocale: catalog.sourceLocale } : {}),
      include: [...catalog.include],
      ...(catalog.exclude ? { exclude: [...catalog.exclude] } : {}),
    })),
    ...(config.plugins ? { plugins: clonePluginDeclarations(config.plugins) } : {}),
  };
}

function normalizeConfigSync(
  config: PalamedesConfig,
  configPath: string,
  configDependencies: string[],
): LoadedPalamedesConfig {
  const rootDir = path.dirname(configPath);
  return {
    configDependencies,
    configPath,
    rootDir,
    locales: [...config.locales],
    sourceLocale: config.sourceLocale,
    ...(config.fallbackLocales !== undefined ? { fallbackLocales: config.fallbackLocales } : {}),
    ...(config.pseudoLocale !== undefined ? { pseudoLocale: config.pseudoLocale } : {}),
    sourceReferenceRoot: resolveSourceReferenceRootSync(config.sourceReferenceRoot, rootDir),
    referenceScopes: config.referenceScopes ?? true,
    ...(config.mdx ? { mdx: cloneMdxConfig(config.mdx) } : {}),
    ...(config.lint ? { lint: cloneLintConfig(config.lint) } : {}),
    catalogs: config.catalogs.map((catalog) => ({
      path: catalog.path,
      ...(catalog.format !== undefined ? { format: catalog.format } : {}),
      ...(catalog.po !== undefined ? { po: { ...catalog.po } } : {}),
      ...(catalog.sourceLocale !== undefined ? { sourceLocale: catalog.sourceLocale } : {}),
      include: [...catalog.include],
      ...(catalog.exclude ? { exclude: [...catalog.exclude] } : {}),
    })),
    ...(config.plugins ? { plugins: clonePluginDeclarations(config.plugins) } : {}),
  };
}

function cloneMdxConfig(config: PalamedesMdxConfig): PalamedesMdxConfig {
  return {
    ...config,
    ...(config.translatableAttributes
      ? { translatableAttributes: [...config.translatableAttributes] }
      : {}),
    ...(config.frontMatterFields ? { frontMatterFields: [...config.frontMatterFields] } : {}),
  };
}

function cloneLintConfig(config: PalamedesLintConfig): PalamedesLintConfig {
  return {
    ...config,
    ...(config.rules ? { rules: { ...config.rules } } : {}),
  };
}

function clonePluginDeclarations(
  plugins: readonly PalamedesPluginDeclaration[],
): PalamedesPluginDeclaration[] {
  return plugins.map((plugin) => (typeof plugin === "string" ? plugin : [plugin[0], plugin[1]]));
}

async function resolveSourceReferenceRoot(
  value: PalamedesSourceReferenceRoot | undefined,
  rootDir: string,
): Promise<string> {
  if (value === undefined || value === "git") {
    return (await findGitRoot(rootDir)) ?? rootDir;
  }

  if (value === "lingui" || value === "config") {
    return rootDir;
  }

  return path.resolve(rootDir, value);
}

function resolveSourceReferenceRootSync(
  value: PalamedesSourceReferenceRoot | undefined,
  rootDir: string,
): string {
  if (value === undefined || value === "git") {
    return findGitRootSync(rootDir) ?? rootDir;
  }

  if (value === "lingui" || value === "config") {
    return rootDir;
  }

  return path.resolve(rootDir, value);
}

async function findGitRoot(startDir: string): Promise<string | undefined> {
  let current = path.resolve(startDir);

  while (true) {
    if (await fileExists(path.join(current, ".git"))) {
      return current;
    }

    const parent = path.dirname(current);
    if (parent === current) {
      return undefined;
    }
    current = parent;
  }
}

function findGitRootSync(startDir: string): string | undefined {
  let current = path.resolve(startDir);

  while (true) {
    if (fileExistsSync(path.join(current, ".git"))) {
      return current;
    }

    const parent = path.dirname(current);
    if (parent === current) {
      return undefined;
    }
    current = parent;
  }
}

function validateConfig(config: unknown, configPath: string): asserts config is PalamedesConfig {
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    throw new Error(`Invalid Palamedes config in ${configPath}: expected an object export.`);
  }

  const record = config as Record<string, unknown>;
  rejectUnknownKeys(record, configPath, "", CONFIG_KEYS);

  if (
    !Array.isArray(record.locales) ||
    record.locales.some((locale) => typeof locale !== "string")
  ) {
    throw new Error(
      `Invalid Palamedes config in ${configPath}: "locales" must be an array of strings.`,
    );
  }

  for (const locale of record.locales as string[]) {
    if (!isValidLocale(locale)) {
      throw new Error(
        `Invalid Palamedes config in ${configPath}: "locales" entry "${locale}" is not a valid locale identifier. Use only ASCII letters, digits, '-', '_', or '.', without leading/trailing dots, '..', or path separators.`,
      );
    }
  }

  if (typeof record.sourceLocale !== "string" || record.sourceLocale.length === 0) {
    throw new Error(
      `Invalid Palamedes config in ${configPath}: "sourceLocale" must be a non-empty string.`,
    );
  }

  if (!isValidLocale(record.sourceLocale)) {
    throw new Error(
      `Invalid Palamedes config in ${configPath}: "sourceLocale" ("${record.sourceLocale}") is not a valid locale identifier. Use only ASCII letters, digits, '-', '_', or '.', without leading/trailing dots, '..', or path separators.`,
    );
  }

  if (!record.locales.includes(record.sourceLocale)) {
    throw new Error(
      `Invalid Palamedes config in ${configPath}: "sourceLocale" must be included in "locales".`,
    );
  }

  if (!Array.isArray(record.catalogs)) {
    throw new TypeError(`Invalid Palamedes config in ${configPath}: "catalogs" must be an array.`);
  }

  if (record.pseudoLocale !== undefined && typeof record.pseudoLocale !== "string") {
    throw new TypeError(
      `Invalid Palamedes config in ${configPath}: "pseudoLocale" must be a string when provided.`,
    );
  }

  if (typeof record.pseudoLocale === "string" && !isValidLocale(record.pseudoLocale)) {
    throw new Error(
      `Invalid Palamedes config in ${configPath}: "pseudoLocale" ("${record.pseudoLocale}") is not a valid locale identifier. Use only ASCII letters, digits, '-', '_', or '.', without leading/trailing dots, '..', or path separators.`,
    );
  }

  // Documented behavior: a pseudo-locale outside `locales` is ignored. Make
  // the ignore visible instead of silent.
  if (typeof record.pseudoLocale === "string" && record.pseudoLocale === record.sourceLocale) {
    throw new Error(
      `Invalid Palamedes config in ${configPath}: "sourceLocale" must not equal "pseudoLocale".`,
    );
  }

  if (typeof record.pseudoLocale === "string" && !record.locales.includes(record.pseudoLocale)) {
    console.warn(
      `Palamedes config ${configPath}: "pseudoLocale" (${record.pseudoLocale}) is not included in "locales" and will be ignored.`,
    );
  }

  if (
    record.sourceReferenceRoot !== undefined &&
    (typeof record.sourceReferenceRoot !== "string" || record.sourceReferenceRoot.length === 0)
  ) {
    throw new TypeError(
      `Invalid Palamedes config in ${configPath}: "sourceReferenceRoot" must be a non-empty string when provided.`,
    );
  }

  if (record.referenceScopes !== undefined && typeof record.referenceScopes !== "boolean") {
    throw new TypeError(
      `Invalid Palamedes config in ${configPath}: "referenceScopes" must be a boolean when provided.`,
    );
  }

  validateMdx(record.mdx, configPath);
  validateLint(record.lint, configPath);
  validateFallbackLocales(record.fallbackLocales, configPath, record.locales as string[]);
  validatePlugins(record.plugins, configPath);

  for (const [index, catalog] of record.catalogs.entries()) {
    validateCatalog(
      catalog,
      configPath,
      index,
      record.locales as string[],
      record.pseudoLocale as string | undefined,
    );
  }
}

function validateMdx(value: unknown, configPath: string): void {
  if (value === undefined) {
    return;
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(`Invalid Palamedes config in ${configPath}: "mdx" must be an object.`);
  }
  const record = value as Record<string, unknown>;
  rejectRemovedMdxSourceMetadataKeys(record, configPath, "includeSourceMetadata");
  rejectUnknownKeys(record, configPath, "mdx.", MDX_CONFIG_KEYS);
  if (
    record.framework !== undefined &&
    record.framework !== "react" &&
    record.framework !== "solid"
  ) {
    throw new TypeError(
      `Invalid Palamedes config in ${configPath}: "mdx.framework" must be "react" or "solid".`,
    );
  }
  for (const field of ["translatableAttributes", "frontMatterFields"] as const) {
    const values = record[field];
    if (
      values !== undefined &&
      (!Array.isArray(values) ||
        values.some((entry) => typeof entry !== "string" || entry.trim().length === 0))
    ) {
      throw new TypeError(
        `Invalid Palamedes config in ${configPath}: "mdx.${field}" must be an array of non-empty strings.`,
      );
    }
  }
  for (const field of ["transModule", "runtimeModule", "ignoreDirective"] as const) {
    const fieldValue = record[field];
    if (
      fieldValue !== undefined &&
      (typeof fieldValue !== "string" || fieldValue.trim().length === 0)
    ) {
      throw new TypeError(
        `Invalid Palamedes config in ${configPath}: "mdx.${field}" must be a non-empty string.`,
      );
    }
  }
  if (
    record.includeSourceMetadata !== undefined &&
    typeof record.includeSourceMetadata !== "boolean"
  ) {
    throw new TypeError(
      `Invalid Palamedes config in ${configPath}: "mdx.includeSourceMetadata" must be a boolean when provided.`,
    );
  }
  if (record.extractSlugs !== undefined && typeof record.extractSlugs !== "boolean") {
    throw new TypeError(
      `Invalid Palamedes config in ${configPath}: "mdx.extractSlugs" must be a boolean when provided.`,
    );
  }
}

function validateLint(value: unknown, configPath: string): void {
  if (value === undefined) {
    return;
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(`Invalid Palamedes config in ${configPath}: "lint" must be an object.`);
  }
  const lint = value as Record<string, unknown>;
  rejectUnknownKeys(lint, configPath, "lint.", LINT_CONFIG_KEYS);
  const rules = lint.rules;
  if (rules === undefined) {
    return;
  }
  if (!rules || typeof rules !== "object" || Array.isArray(rules)) {
    throw new TypeError(
      `Invalid Palamedes config in ${configPath}: "lint.rules" must be an object.`,
    );
  }
  const record = rules as Record<string, unknown>;
  rejectUnknownKeys(record, configPath, "lint.rules.", LINT_RULE_CONFIG_KEYS);
  for (const field of [
    "placeholderOnly",
    "emptyComponentOnly",
    "preferTransInJsx",
    "pseudoPlural",
  ] as const) {
    const level = record[field];
    if (level !== undefined && !["off", "info", "warning", "error"].includes(level as string)) {
      throw new TypeError(
        `Invalid Palamedes config in ${configPath}: "lint.rules.${field}" must be "off", "info", "warning", or "error".`,
      );
    }
  }
}

function validatePlugins(value: unknown, configPath: string): void {
  if (value === undefined) {
    return;
  }

  if (!Array.isArray(value)) {
    throw new TypeError(`Invalid Palamedes config in ${configPath}: "plugins" must be an array.`);
  }

  for (const [index, declaration] of value.entries()) {
    if (typeof declaration === "string" && declaration.trim().length > 0) {
      continue;
    }
    if (
      Array.isArray(declaration) &&
      declaration.length === 2 &&
      typeof declaration[0] === "string" &&
      declaration[0].trim().length > 0
    ) {
      continue;
    }
    throw new TypeError(
      `Invalid Palamedes config in ${configPath}: "plugins[${index}]" must be a non-empty package specifier or [specifier, options].`,
    );
  }
}

function validateFallbackLocales(value: unknown, configPath: string, locales: string[]): void {
  if (value === undefined) {
    return;
  }

  if (Array.isArray(value)) {
    if (value.some((locale) => typeof locale !== "string")) {
      throw new Error(
        `Invalid Palamedes config in ${configPath}: "fallbackLocales" arrays must only contain strings.`,
      );
    }
    for (const fallback of value as string[]) {
      if (!locales.includes(fallback)) {
        throw new Error(
          `Invalid Palamedes config in ${configPath}: "fallbackLocales" entry "${fallback}" must be included in "locales".`,
        );
      }
    }
    return;
  }

  if (value && typeof value === "object") {
    for (const [locale, fallbacks] of Object.entries(value as Record<string, unknown>)) {
      if (!Array.isArray(fallbacks) || fallbacks.some((fallback) => typeof fallback !== "string")) {
        throw new Error(
          `Invalid Palamedes config in ${configPath}: "fallbackLocales.${locale}" must be an array of strings.`,
        );
      }
      if (locale !== "default" && !locales.includes(locale)) {
        throw new Error(
          `Invalid Palamedes config in ${configPath}: "fallbackLocales" key "${locale}" must be "default" or included in "locales".`,
        );
      }
      for (const fallback of fallbacks as string[]) {
        if (!locales.includes(fallback)) {
          throw new Error(
            `Invalid Palamedes config in ${configPath}: "fallbackLocales.${locale}" entry "${fallback}" must be included in "locales".`,
          );
        }
      }
    }
    return;
  }

  throw new Error(
    `Invalid Palamedes config in ${configPath}: "fallbackLocales" must be an array of strings or a record of string arrays.`,
  );
}

function validateCatalog(
  catalog: unknown,
  configPath: string,
  index: number,
  locales: readonly string[],
  pseudoLocale: string | undefined,
): void {
  if (!catalog || typeof catalog !== "object" || Array.isArray(catalog)) {
    throw new Error(
      `Invalid Palamedes config in ${configPath}: "catalogs[${index}]" must be an object.`,
    );
  }

  const record = catalog as Record<string, unknown>;
  rejectUnknownKeys(record, configPath, `catalogs[${index}].`, CATALOG_CONFIG_KEYS);

  if (typeof record.path !== "string" || record.path.length === 0) {
    throw new Error(
      `Invalid Palamedes config in ${configPath}: "catalogs[${index}].path" must be a non-empty string.`,
    );
  }

  const catalogPathReason = validateCatalogPathPattern(record.path);
  if (catalogPathReason !== undefined) {
    throw new Error(
      `Invalid Palamedes config in ${configPath}: "catalogs[${index}].path" ("${record.path}") is invalid: ${catalogPathReason}.`,
    );
  }

  if (!Array.isArray(record.include) || record.include.some((value) => typeof value !== "string")) {
    throw new Error(
      `Invalid Palamedes config in ${configPath}: "catalogs[${index}].include" must be an array of strings.`,
    );
  }

  if (record.format !== undefined && record.format !== "po" && record.format !== "fcl") {
    if (record.format === "ndjson") {
      throw new Error(
        `Invalid Palamedes config in ${configPath}: "catalogs[${index}].format" value "ndjson" is no longer supported; use "fcl" for Ferrocat Catalog Lines.`,
      );
    }
    throw new Error(
      `Invalid Palamedes config in ${configPath}: "catalogs[${index}].format" must be "po" or "fcl" when provided.`,
    );
  }

  if (record.sourceLocale !== undefined) {
    if (typeof record.sourceLocale !== "string" || record.sourceLocale.trim().length === 0) {
      throw new Error(
        `Invalid Palamedes config in ${configPath}: "catalogs[${index}].sourceLocale" must be a non-empty string when provided.`,
      );
    }
    if (!isValidLocale(record.sourceLocale)) {
      throw new Error(
        `Invalid Palamedes config in ${configPath}: "catalogs[${index}].sourceLocale" ("${record.sourceLocale}") is not a valid locale identifier. Use only ASCII letters, digits, '-', '_', or '.', without leading/trailing dots, '..', or path separators.`,
      );
    }
    if (!locales.includes(record.sourceLocale)) {
      throw new Error(
        `Invalid Palamedes config in ${configPath}: "catalogs[${index}].sourceLocale" must be included in "locales".`,
      );
    }
    if (pseudoLocale !== undefined && record.sourceLocale === pseudoLocale) {
      throw new Error(
        `Invalid Palamedes config in ${configPath}: "catalogs[${index}].sourceLocale" must not equal "pseudoLocale".`,
      );
    }
  }

  validatePoOutputOptions(record.po, record.format, configPath, index);

  if (
    record.exclude !== undefined &&
    (!Array.isArray(record.exclude) || record.exclude.some((value) => typeof value !== "string"))
  ) {
    throw new Error(
      `Invalid Palamedes config in ${configPath}: "catalogs[${index}].exclude" must be an array of strings when provided.`,
    );
  }
}

function validatePoOutputOptions(
  value: unknown,
  format: unknown,
  configPath: string,
  index: number,
): void {
  if (value === undefined) {
    return;
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(
      `Invalid Palamedes config in ${configPath}: "catalogs[${index}].po" must be an object.`,
    );
  }
  if (format === "fcl") {
    throw new Error(
      `Invalid Palamedes config in ${configPath}: "catalogs[${index}].po" can only be used when the catalog format is "po".`,
    );
  }
  const po = value as Record<string, unknown>;
  rejectUnknownKeys(po, configPath, `catalogs[${index}].po.`, PO_CONFIG_KEYS);
  if (po.lineBreaks !== undefined && po.lineBreaks !== "auto" && po.lineBreaks !== "off") {
    throw new Error(
      `Invalid Palamedes config in ${configPath}: "catalogs[${index}].po.lineBreaks" must be "auto" or "off" when provided.`,
    );
  }
}

async function assertFileExists(filePath: string): Promise<void> {
  if (!(await fileExists(filePath))) {
    throw new Error(`Could not find Palamedes config at ${filePath}.`);
  }
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

function assertFileExistsSync(filePath: string): void {
  if (!fileExistsSync(filePath)) {
    throw new Error(`Could not find Palamedes config at ${filePath}.`);
  }
}

function fileExistsSync(filePath: string): boolean {
  try {
    accessSync(filePath, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}
