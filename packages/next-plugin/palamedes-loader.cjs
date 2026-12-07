"use strict";

const { createHash, createHmac } = require("node:crypto");
const { lstatSync, realpathSync, statSync } = require("node:fs");
const path = require("node:path");
const { decode, encode } = require("@jridgewell/sourcemap-codec");
const {
  catalogMatchesSource,
  catalogResourcePath,
  createPalamedesSourceFilter,
  loadPalamedesConfigSync,
} = require("@palamedes/config");
const { transformPalamedesMacros } = require("@palamedes/transform");
const { loadConfigCachedSync } = require("./palamedes-config-cache.cjs");
const { warnMissingAddDependency } = require("./palamedes-dev-warning.cjs");

const SELECTED_MESSAGES_QUERY = "palamedes-selected";
const MAX_SOURCE_FILTER_CACHE_ENTRIES = 64;
const MAX_CANONICAL_ROOT_DIR_CACHE_ENTRIES = 64;
const sourceFiltersByIdentity = new WeakMap();
const sourceFiltersByKey = new Map();
const canonicalRootDirs = new Map();
let catalogFragmentPath;

function deserializeFilterPattern(pattern) {
  return typeof pattern === "string" ? pattern : new RegExp(pattern.regexp, pattern.flags);
}

/*
 * Apply withPalamedes() include/exclude patterns, which reach Turbopack loaders
 * as JSON. Rule conditions cannot express globs resolved from projectRoot, so
 * the loader passes unmatched modules through unchanged.
 */
function matchesSourceFilter(options, resourcePath) {
  const serialized = options.sourceFilter;
  if (!serialized || typeof serialized !== "object") {
    return true;
  }
  let filter = sourceFiltersByIdentity.get(serialized);
  if (!filter) {
    const key = JSON.stringify(serialized);
    filter = sourceFiltersByKey.get(key);
    if (!filter) {
      filter = createPalamedesSourceFilter(
        serialized.include.map(deserializeFilterPattern),
        serialized.exclude.map(deserializeFilterPattern),
        { projectRoot: serialized.projectRoot },
      );
      if (sourceFiltersByKey.size >= MAX_SOURCE_FILTER_CACHE_ENTRIES) {
        const oldestKey = sourceFiltersByKey.keys().next().value;
        if (oldestKey !== undefined) {
          sourceFiltersByKey.delete(oldestKey);
        }
      }
      sourceFiltersByKey.set(key, filter);
    }
    sourceFiltersByIdentity.set(serialized, filter);
  }
  return filter(path.resolve(resourcePath));
}

function resolveLoaderCwd(context, options) {
  if (typeof options.cwd === "string" && options.cwd.length > 0) {
    return path.resolve(options.cwd);
  }
  if (typeof context.rootContext === "string" && context.rootContext.length > 0) {
    return path.resolve(context.rootContext);
  }
}

function canonicalPath(value) {
  try {
    return realpathSync.native(value);
  } catch {
    return path.resolve(value);
  }
}

function statFingerprintMatches(stat, cached) {
  return stat.dev === cached.dev && stat.ino === cached.ino && stat.ctimeMs === cached.ctimeMs;
}

function canonicalRootDir(rootDir, forceRefresh = false) {
  let stat;
  let linkStat;
  try {
    stat = statSync(rootDir);
    linkStat = lstatSync(rootDir);
  } catch {
    return { resolved: path.resolve(rootDir), fromCache: false };
  }
  const cached = forceRefresh ? undefined : canonicalRootDirs.get(rootDir);
  if (
    cached !== undefined &&
    statFingerprintMatches(stat, cached.stat) &&
    statFingerprintMatches(linkStat, cached.linkStat)
  ) {
    return { resolved: cached.resolved, fromCache: true };
  }
  const resolved = canonicalPath(rootDir);
  if (canonicalRootDirs.size >= MAX_CANONICAL_ROOT_DIR_CACHE_ENTRIES) {
    const oldestKey = canonicalRootDirs.keys().next().value;
    if (oldestKey !== undefined) {
      canonicalRootDirs.delete(oldestKey);
    }
  }
  canonicalRootDirs.set(rootDir, {
    stat: { dev: stat.dev, ino: stat.ino, ctimeMs: stat.ctimeMs },
    linkStat: { dev: linkStat.dev, ino: linkStat.ino, ctimeMs: linkStat.ctimeMs },
    resolved,
  });
  return { resolved, fromCache: false };
}

function relativeModulePath(rootDir, sourcePath) {
  const canonicalSource = canonicalPath(sourcePath);
  const root = canonicalRootDir(rootDir);
  let relative = path.relative(root.resolved, canonicalSource);
  // If an ancestor directory was renamed and a symlink retargeted to the same
  // nested directory inode, the relative path escapes the stale cached root.
  if (
    root.fromCache &&
    (relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative))
  ) {
    const refreshed = canonicalRootDir(rootDir, true);
    relative = path.relative(refreshed.resolved, canonicalSource);
  }
  return normalizePath(relative);
}

function getCatalogFragmentPath() {
  if (catalogFragmentPath === undefined) {
    catalogFragmentPath = require.resolve("@palamedes/next-plugin/catalog-fragment");
  }
  return catalogFragmentPath;
}

function normalizePath(value) {
  return value.split(path.sep).join("/");
}

function nextCatalogResourcePath(config, catalog, locale) {
  const extension = catalog.format ?? "po";
  if (extension !== "po") {
    throw new Error(
      `Palamedes Next message splitting currently supports PO catalogs only. Catalog ${catalog.path} uses format ${extension}.`,
    );
  }
  return catalogResourcePath(config, catalog, locale);
}

function selectedMessageImports(config, sourcePath, compiledIds) {
  const catalogs = config.catalogs.filter((catalog) =>
    catalogMatchesSource(config, catalog, sourcePath),
  );
  if (catalogs.length === 0) {
    return null;
  }

  const selection = Buffer.from(JSON.stringify(compiledIds)).toString("base64url");
  const source = encodeURIComponent(normalizePath(path.relative(config.rootDir, sourcePath)));
  const fragmentImport = relativeImport(sourcePath, getCatalogFragmentPath());
  return catalogs.map((catalog) =>
    config.locales.map((locale) => {
      const resourcePath = nextCatalogResourcePath(config, catalog, locale);
      return {
        locale,
        // A query creates a separate bundler module. Using the full PO file as
        // its resource repeats that large loader input for every selection.
        specifier: `${fragmentImport}?palamedes-catalog=${encodeURIComponent(normalizePath(path.relative(config.rootDir, resourcePath)))}&${SELECTED_MESSAGES_QUERY}=${selection}&palamedes-source=${source}`,
      };
    }),
  );
}

/*
 * Both out-of-graph deliveries leave the module's key, source path, and
 * selected IDs in the emitted chunk as one string literal, which the
 * post-compile step reads back.
 */
function clientCatalogMarker(config, sourcePath, compiledIds, markerKey) {
  if (!config.catalogs.some((catalog) => catalogMatchesSource(config, catalog, sourcePath))) {
    return null;
  }
  const modulePath = relativeModulePath(config.rootDir, sourcePath);
  const key = createHash("sha256").update(modulePath).digest("hex").slice(0, 12);
  const selection = { source: modulePath, ids: compiledIds };
  const signature = markerKey
    ? createHmac("sha256", markerKey).update(key).update(JSON.stringify(selection)).digest("hex")
    : undefined;
  const payload = Buffer.from(JSON.stringify({ ...selection, signature })).toString("base64url");
  return { key, literal: `pmds-next:${key}:${payload}` };
}

/*
 * Production asset delivery keeps catalog fragments out of the bundler graph
 * and loads one message asset per chunk and locale at runtime.
 */
function clientAssetBootstrap(config, sourcePath, compiledIds, markerKey) {
  const marker = clientCatalogMarker(config, sourcePath, compiledIds, markerKey);
  if (!marker) {
    return null;
  }
  const identifier = `__pmds_${marker.key}`;
  return `const ${identifier}_modules = await Promise.all([
  import("@palamedes/core/compiled"),
  import("@palamedes/runtime/internal"),
  import("@palamedes/next-plugin/client-catalog"),
]);
const ${identifier}_locale = document.documentElement.lang;
const ${identifier}_messages = await ${identifier}_modules[2].loadClientCatalog(${JSON.stringify(marker.literal)});
const ${identifier}_i18n = ${identifier}_modules[1].initializeClientI18n(
  ${identifier}_locale,
  () => ${identifier}_modules[0].createI18n({ timeZone: document.documentElement.dataset.palamedesTimeZone }),
);
${identifier}_i18n.load(${identifier}_locale, ${identifier}_modules[0].defineCompiledCatalog(${identifier}_messages));
`;
}

/*
 * Permutation delivery inlines the messages after compile: the post-compile
 * step copies each chunk per locale and replaces the marker literal with that
 * locale's compiled messages, so the bootstrap is synchronous and the chunk
 * graph stays free of async modules. The imports are static; import
 * declarations are hoisted wherever they appear in the module.
 */
function clientPermutationBootstrap(config, sourcePath, compiledIds, markerKey) {
  const marker = clientCatalogMarker(config, sourcePath, compiledIds, markerKey);
  if (!marker) {
    return null;
  }
  const identifier = `__pmds_${marker.key}`;
  return `import { createI18n as ${identifier}_createI18n, defineCompiledCatalog as ${identifier}_defineCompiledCatalog } from "@palamedes/core/compiled";
import { initializeClientI18n as ${identifier}_initializeClientI18n } from "@palamedes/runtime/internal";
import { clientCatalogMessages as ${identifier}_clientCatalogMessages } from "@palamedes/next-plugin/client-catalog";
const ${identifier}_locale = document.documentElement.lang;
${identifier}_initializeClientI18n(
  ${identifier}_locale,
  () => ${identifier}_createI18n({ timeZone: document.documentElement.dataset.palamedesTimeZone }),
).load(${identifier}_locale, ${identifier}_defineCompiledCatalog(${identifier}_clientCatalogMessages(${JSON.stringify(marker.literal)})));
`;
}

function clientMessageBootstrap(config, sourcePath, compiledIds, delivery, markerKey) {
  if (delivery === "assets") {
    return clientAssetBootstrap(config, sourcePath, compiledIds, markerKey);
  }
  if (delivery === "permutations") {
    return clientPermutationBootstrap(config, sourcePath, compiledIds, markerKey);
  }
  const importsByCatalog = selectedMessageImports(config, sourcePath, compiledIds);
  if (!importsByCatalog) {
    return null;
  }

  const loaderGroups = importsByCatalog.map((imports) => {
    const loaders = imports
      .map(
        ({ locale, specifier }) =>
          `${JSON.stringify(locale)}: () => import(${JSON.stringify(specifier)})`,
      )
      .join(", ");
    return `{ ${loaders} }`;
  });
  const modulePath = relativeModulePath(config.rootDir, sourcePath);
  const identifier = `__pmds_${createHash("sha256").update(modulePath).digest("hex").slice(0, 12)}`;
  return `const ${identifier}_loaderGroups = [${loaderGroups.join(", ")}];
const ${identifier}_modules = await Promise.all([
  import("@palamedes/core/compiled"),
  import("@palamedes/runtime/internal"),
]);
const ${identifier}_locale = document.documentElement.lang;
const ${identifier}_activeLoaders = ${identifier}_loaderGroups.map((loaders) => Object.hasOwn(loaders, ${identifier}_locale) ? loaders[${identifier}_locale] : undefined);
if (${identifier}_activeLoaders.some((loader) => loader === undefined)) {
  throw new Error("The document locale has no configured compiled catalog.");
}
const ${identifier}_fragments = await Promise.all(${identifier}_activeLoaders.map((load) => load()));
const ${identifier}_i18n = ${identifier}_modules[1].initializeClientI18n(
  ${identifier}_locale,
  () => ${identifier}_modules[0].createI18n({ timeZone: document.documentElement.dataset.palamedesTimeZone }),
);
for (const { messages } of ${identifier}_fragments) {
  ${identifier}_i18n.load(${identifier}_locale, messages);
}
`;
}

function skipTrivia(code, index) {
  let current = index;
  let sawLineTerminator = false;

  while (current < code.length) {
    const character = code[current];
    if (character === "\r" || character === "\n") {
      sawLineTerminator = true;
      current += 1;
      continue;
    }
    if (/\s/u.test(character)) {
      current += 1;
      continue;
    }
    if (code.startsWith("//", current)) {
      const lineEnd = code.indexOf("\n", current + 2);
      if (lineEnd === -1) {
        return { index: code.length, sawLineTerminator };
      }
      sawLineTerminator = true;
      current = lineEnd + 1;
      continue;
    }
    if (code.startsWith("/*", current)) {
      const commentEnd = code.indexOf("*/", current + 2);
      if (commentEnd === -1) {
        return { index: code.length, sawLineTerminator };
      }
      const comment = code.slice(current, commentEnd + 2);
      if (/\r|\n/u.test(comment)) {
        sawLineTerminator = true;
      }
      current = commentEnd + 2;
      continue;
    }
    break;
  }

  return { index: current, sawLineTerminator };
}

function directivePrologueEnd(code) {
  let current = code.charCodeAt(0) === 0xfe_ff ? 1 : 0;
  if (code.startsWith("#!", current)) {
    const lineEnd = code.indexOf("\n", current + 2);
    current = lineEnd === -1 ? code.length : lineEnd + 1;
  }

  let end = current;
  while (current < code.length) {
    const beforeDirective = skipTrivia(code, current);
    const quote = code[beforeDirective.index];
    if (quote !== '"' && quote !== "'") {
      break;
    }

    let stringEnd = beforeDirective.index + 1;
    while (stringEnd < code.length) {
      if (code[stringEnd] === "\\") {
        stringEnd += 2;
        continue;
      }
      if (code[stringEnd] === quote) {
        break;
      }
      stringEnd += 1;
    }
    if (stringEnd >= code.length) {
      break;
    }

    const afterString = skipTrivia(code, stringEnd + 1);
    if (code[afterString.index] === ";") {
      const afterSemicolon = skipTrivia(code, afterString.index + 1);
      end = afterSemicolon.index;
      current = afterSemicolon.index;
      continue;
    }
    if (afterString.index === code.length || afterString.sawLineTerminator) {
      end = afterString.index;
      current = afterString.index;
      continue;
    }
    break;
  }

  return end;
}

function generatedPositionForText(text) {
  const line = text.split("\n").length - 1;
  return { line, column: text.length - text.lastIndexOf("\n") - 1 };
}

function compareGeneratedPositions(left, right) {
  if (left.line !== right.line) {
    return left.line - right.line;
  }
  return left.column - right.column;
}

function insertionMetrics(insertion) {
  const position = generatedPositionForText(insertion);
  return { addedLines: position.line, finalLineLength: position.column };
}

function shiftedGeneratedPosition(position, insertionPosition, insertion, metrics) {
  if (compareGeneratedPositions(position, insertionPosition) < 0) {
    return position;
  }
  if (metrics.addedLines === 0) {
    return position.line === insertionPosition.line
      ? { line: position.line, column: position.column + insertion.length }
      : position;
  }
  return {
    line: position.line + metrics.addedLines,
    column:
      position.line === insertionPosition.line
        ? metrics.finalLineLength + position.column - insertionPosition.column
        : position.column,
  };
}

function isGeneratedPosition(position) {
  return (
    position &&
    typeof position === "object" &&
    Number.isInteger(position.line) &&
    position.line >= 0 &&
    Number.isInteger(position.column) &&
    position.column >= 0
  );
}

function offsetFlatSourceMap(sourceMap, insertionPosition, insertion, metrics) {
  if (sourceMap.mappings === "") {
    return sourceMap;
  }

  const mappings = decode(sourceMap.mappings);
  const shifted = Array.from({ length: mappings.length + metrics.addedLines }, () => []);

  for (const [lineIndex, segments] of mappings.entries()) {
    for (const segment of segments) {
      const position = shiftedGeneratedPosition(
        { line: lineIndex, column: segment[0] },
        insertionPosition,
        insertion,
        metrics,
      );
      const shiftedSegment = [...segment];
      shiftedSegment[0] = position.column;
      shifted[position.line].push(shiftedSegment);
    }
  }

  return { ...sourceMap, mappings: encode(shifted) };
}

function offsetIndexedSourceMap(sourceMap, insertionPosition, insertion, metrics) {
  const sections = sourceMap.sections;
  if (!sections.every((section) => section && isGeneratedPosition(section.offset))) {
    return sourceMap;
  }

  let activeSectionIndex = -1;
  for (const [sectionIndex, section] of sections.entries()) {
    // A section starting exactly at the insertion belongs to the original body
    // and moves with it; only the preceding section can span the insertion.
    if (compareGeneratedPositions(section.offset, insertionPosition) < 0) {
      activeSectionIndex = sectionIndex;
    }
  }

  let changed = false;
  const shiftedSections = sections.map((section, sectionIndex) => {
    if (sectionIndex === activeSectionIndex) {
      const localInsertionPosition = {
        line: insertionPosition.line - section.offset.line,
        column:
          insertionPosition.line === section.offset.line
            ? insertionPosition.column - section.offset.column
            : insertionPosition.column,
      };
      const map = offsetSourceMapAtPosition(
        section.map,
        localInsertionPosition,
        insertion,
        metrics,
      );
      if (map !== section.map) {
        changed = true;
        return { ...section, map };
      }
      return section;
    }

    if (compareGeneratedPositions(section.offset, insertionPosition) >= 0) {
      changed = true;
      return {
        ...section,
        offset: shiftedGeneratedPosition(section.offset, insertionPosition, insertion, metrics),
      };
    }
    return section;
  });

  return changed ? { ...sourceMap, sections: shiftedSections } : sourceMap;
}

function offsetSourceMapAtPosition(sourceMap, insertionPosition, insertion, metrics) {
  if (!sourceMap || typeof sourceMap !== "object") {
    return sourceMap;
  }
  if (typeof sourceMap.mappings === "string") {
    return offsetFlatSourceMap(sourceMap, insertionPosition, insertion, metrics);
  }
  if (Array.isArray(sourceMap.sections)) {
    return offsetIndexedSourceMap(sourceMap, insertionPosition, insertion, metrics);
  }
  return sourceMap;
}

function offsetSourceMapForInsertion(sourceMap, insertionOffset, insertion) {
  if (insertion.length === 0) {
    return sourceMap;
  }
  return offsetSourceMapAtPosition(
    sourceMap,
    generatedPositionForText(insertionOffset.source),
    insertion,
    insertionMetrics(insertion),
  );
}

function prependClientMessageBootstrap(code, bootstrap) {
  const insertionIndex = directivePrologueEnd(code);
  const prefix = code.slice(0, insertionIndex);
  const insertion = `${prefix.length > 0 && !prefix.endsWith("\n") ? "\n" : ""}${bootstrap}`;

  return {
    code: `${prefix}${insertion}${code.slice(insertionIndex)}`,
    insertion: { source: prefix, value: insertion },
  };
}

function relativeImport(fromFile, targetFile) {
  let relative = normalizePath(path.relative(path.dirname(fromFile), targetFile));
  if (!relative.startsWith(".")) {
    relative = `./${relative}`;
  }
  return relative;
}

function messageLoaderRegistration(config, sourcePath, compiledIds, clearUnmatchedRegistration) {
  const importsByCatalog = selectedMessageImports(config, sourcePath, compiledIds);
  const modulePath = relativeModulePath(config.rootDir, sourcePath);
  const moduleKey = createHash("sha256").update(modulePath).digest("hex").slice(0, 12);
  if (!importsByCatalog) {
    if (!clearUnmatchedRegistration) {
      return null;
    }
    return {
      code:
        `\nimport { registerMessageLoaderGroup } from "@palamedes/runtime/internal";\n` +
        `registerMessageLoaderGroup(${JSON.stringify(moduleKey)}, []);\n`,
      matchesCatalog: false,
    };
  }

  const registrations =
    compiledIds.length === 0
      ? []
      : importsByCatalog.map((imports) => {
          const loaders = imports
            .map(
              ({ locale, specifier }) =>
                `${JSON.stringify(locale)}: () => import(${JSON.stringify(specifier)}).then(({ messages }) => messages)`,
            )
            .join(", ");
          return `{ ${loaders} }`;
        });

  return {
    code:
      `\nimport { registerMessageLoaderGroup } from "@palamedes/runtime/internal";\n` +
      `const __pmds_releaseMessageLoaders = registerMessageLoaderGroup(${JSON.stringify(moduleKey)}, [${registrations.join(", ")}]);\n` +
      `if (import.meta.webpackHot) import.meta.webpackHot.dispose(__pmds_releaseMessageLoaders);\n`,
    matchesCatalog: true,
  };
}

module.exports = function palamedesLoader(source, inputSourceMap) {
  const callback = this.async ? this.async() : null;
  const options = typeof this.getOptions === "function" ? this.getOptions() : {};
  let result;

  if (!matchesSourceFilter(options, this.resourcePath)) {
    if (callback) {
      callback(null, source, inputSourceMap);
      return;
    }
    return source;
  }

  try {
    result = transformPalamedesMacros(String(source), this.resourcePath, {
      runtimeModule: options.runtimeModule,
      includeSourceMetadata: options.includeSourceMetadata,
      stripNonEssentialProps: options.stripNonEssentialProps,
      serverFunctions: options.serverFunctions,
      sourceMap: this.sourceMap,
    });
  } catch (error) {
    if (callback) {
      callback(error);
      return;
    }
    throw error;
  }

  const serverMessageSplitting = options.serverMessageSplitting === true;
  const clientMessageSplitting = options.clientMessageSplitting === true;
  const clearsServerRegistration = serverMessageSplitting && process.env.NODE_ENV !== "production";
  if (
    (!serverMessageSplitting && !clientMessageSplitting) ||
    !Array.isArray(result.compiledIds) ||
    (!result.compiledIds?.length && !clearsServerRegistration)
  ) {
    if (callback) {
      callback(null, result.code, result.map ?? inputSourceMap ?? null);
      return;
    }
    return result.code;
  }

  try {
    const config = loadConfigCachedSync(
      options.configPath,
      loadPalamedesConfigSync,
      resolveLoaderCwd(this, options),
    );
    if (typeof this.addDependency === "function" && config.configPath) {
      const dependencies = Array.isArray(config.configDependencies)
        ? config.configDependencies
        : [config.configPath];
      dependencies.forEach((dependency) => this.addDependency(dependency));
    } else {
      warnMissingAddDependency(this);
    }
    const registration = serverMessageSplitting
      ? messageLoaderRegistration(
          config,
          this.resourcePath,
          result.compiledIds,
          clearsServerRegistration,
        )
      : clientMessageBootstrap(
          config,
          this.resourcePath,
          result.compiledIds,
          options.clientCatalogDelivery,
          options.clientCatalogMarkerKey,
        );
    let code = result.code;
    let sourceMap = this.sourceMap ? (result.map ?? inputSourceMap ?? null) : null;
    if (registration) {
      const registrationCode = serverMessageSplitting ? registration.code : registration;
      if (clientMessageSplitting) {
        const output = prependClientMessageBootstrap(code, registrationCode);
        code = output.code;
        if (this.sourceMap && sourceMap) {
          sourceMap = offsetSourceMapForInsertion(
            sourceMap,
            output.insertion,
            output.insertion.value,
          );
        }
      } else {
        code += registrationCode;
      }
    }
    if (
      serverMessageSplitting &&
      result.compiledIds.length > 0 &&
      !registration?.matchesCatalog &&
      typeof this.emitWarning === "function"
    ) {
      this.emitWarning(
        new Error(
          `Palamedes Server Function message splitting: ${this.resourcePath} uses messages but is not included in any configured catalog.`,
        ),
      );
    } else if (!registration && typeof this.emitWarning === "function") {
      this.emitWarning(
        new Error(
          `Palamedes client graph message splitting: ${this.resourcePath} uses messages but is not included in any configured catalog.`,
        ),
      );
    }
    if (callback) {
      callback(null, code, sourceMap);
      return;
    }
    return code;
  } catch (error) {
    if (callback) {
      callback(error);
      return;
    }
    throw error;
  }
};
