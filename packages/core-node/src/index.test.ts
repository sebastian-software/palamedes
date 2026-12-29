import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import * as fsPromises from "node:fs/promises";
import { createRequire } from "node:module";
import { access, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { promisify } from "node:util";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  coordinateInitialCatalogBuild,
  selectedCatalogBuildKey,
} from "./catalogCompilationCoordinator";
import { serializeCatalogMutation, translationPatchTargetPaths } from "./catalogMutationQueue";
import {
  analyzeMdxNative,
  analyzeSourceNative,
  applyTranslationPatches,
  applyTranslationPatchesAsync,
  auditCatalogs,
  checkTranslationTargets,
  inspectCatalogMachineTranslations,
  inspectCatalogMachineTranslationsAsync,
  combineCatalogs,
  compileCatalogArtifact,
  compileCatalogArtifactAsync,
  compileCatalogArtifactSelected,
  compileCatalogArtifactSelectedAsync,
  compileCatalogModule,
  compileCatalogModuleAsync,
  compileRouteManifest,
  extractCatalogMessagesFromFiles,
  extractCatalogMessagesFromFilesAsync,
  extractMessagesNative,
  getNativeInfo,
  listTranslationCandidates,
  matchTerminology,
  findTranslationReferences,
  mergeCatalogFilesThreeWay,
  mergeCatalogsThreeWay,
  parsePo,
  renderCatalogModule,
  transformMacrosNative,
  updateCatalogFile,
  updateCatalogFileAsync,
} from "./index";
import type { CatalogModuleOptions, MdxOptions, NativeTransformOptions } from "./index";
import type {
  NativeBindings as GeneratedNativeBindings,
  TranslationPatchRequest as GeneratedTranslationPatchRequest,
  TranslationPatchResult as GeneratedTranslationPatchResult,
} from "./generated/palamedes-node-types";
import type * as NativeLoaderModule from "./native-loader";
import {
  assertNativeBindingVersion,
  assertWellFormedNativeArguments,
  loadNativeBindings,
  prepareNativeArgument,
  snapshotNativeArguments,
} from "./native-loader";

vi.mock("node:fs/promises", async (importOriginal) => {
  const actual = await importOriginal<typeof fsPromises>();
  return { ...actual, realpath: vi.fn(actual.realpath) };
});

type SourceMapLike = {
  mappings?: string;
  sources?: string[];
  sourcesContent?: Array<string | null>;
  version?: number;
};

const tempDirs: string[] = [];
let testSupportAddon: TestSupportBindings | undefined;
const execFileAsync = promisify(execFile);

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map(async (dir) => {
      await rm(dir, { recursive: true, force: true });
    }),
  );
});

describe("@palamedes/core-node", () => {
  it("matches caller terminology in visible ICU literals with honest byte coordinates", () => {
    const entries = [
      { id: "java", source: "Java", kind: "protected" as const },
      {
        id: "script",
        source: "JavaScript",
        kind: "advisory" as const,
        preferredTarget: "JavaScript",
        note: "Caller-owned guidance",
      },
      { id: "city", source: "東京", kind: "protected" as const },
    ];
    const request = { message: "🙂 JavaScript {Java} <Java>東京</Java>", entries };
    const results = matchTerminology(request);
    expect(
      results.map(({ entryId, kind, start, end, preferred }) => ({
        entryId,
        kind,
        start,
        end,
        preferred,
      })),
    ).toStrictEqual([
      { entryId: "script", kind: "advisory", start: 5, end: 15, preferred: true },
      { entryId: "java", kind: "protected", start: 5, end: 9, preferred: false },
      { entryId: "city", kind: "protected", start: 0, end: 6, preferred: true },
    ]);
    expect(results[0]?.literalPath).toStrictEqual([0]);
    expect(results[2]?.literalPath).toStrictEqual([3, 0]);
    for (const matched of results) {
      expect(Buffer.from(matched.literal).subarray(matched.start, matched.end).toString()).toBe(
        entries.find(({ id }) => id === matched.entryId)?.source,
      );
    }
    expect(matchTerminology({ ...request, entries: [...entries].reverse() })).toStrictEqual(
      results,
    );
  });

  it("rejects invalid terminology and malformed ICU rather than returning partial relevance", () => {
    const entry = { id: "java", source: "Java", kind: "protected" as const };
    expect(() => matchTerminology({ message: "Java", entries: [entry, entry] })).toThrow(
      /Duplicate terminology entry ID/,
    );
    expect(() =>
      matchTerminology({ message: "Java", entries: [{ ...entry, source: " " }] }),
    ).toThrow(/blank source/);
    expect(() =>
      matchTerminology({ message: "Java", entries: [{ ...entry, preferredTarget: "" }] }),
    ).toThrow(/blank preferredTarget/);
    expect(() => matchTerminology({ message: "{broken", entries: [] })).toThrow(/Expected/);
    expect(() =>
      matchTerminology({
        message: "Java",
        entries: [{ ...entry, kind: "unknown" as "protected" }],
      }),
    ).toThrow(/unknown/);
    expect(() => matchTerminology({ message: "\uD800", entries: [entry] })).toThrow(
      /malformed Unicode/,
    );
  });

  it("returns bounded exact reference hints with typed plural values and locale isolation", () => {
    const message = "{count, plural, one {# file} other {# files}}";
    const id = { catalog: "current/{locale}", locale: "de", message, context: "downloads" };
    const translation = {
      kind: "plural" as const,
      variable: "count",
      pluralKind: "cardinal" as const,
      offset: 0,
      values: { one: "# Datei", other: "# Dateien" },
    };
    const reference = {
      id: { ...id, catalog: "shared/{locale}" },
      translation,
      origins: [{ file: "src/z.tsx" }, { file: "src/a.tsx" }],
    };
    const result = findTranslationReferences({
      references: [reference, { ...reference, id: { ...reference.id, locale: "fr" } }],
      targets: [id, { ...id, context: "other" }, reference.id],
      maxReferences: 1,
      maxOrigins: 1,
    });
    expect(result.diagnostics).toEqual([]);
    expect(result.matches.map((match) => match.references.length)).toEqual([1, 0, 0]);
    expect(result.matches[0]?.references[0]).toEqual({
      ...reference,
      origins: [{ file: "src/a.tsx" }],
      matchKind: "exact",
      reason: "Source message, context, and target locale match exactly.",
    });
  });

  it("diagnoses incompatible reference targets instead of suggesting replacements", () => {
    const id = { catalog: "current", locale: "de", message: "Hello {name}, {name}" };
    const result = findTranslationReferences({
      references: [
        {
          id: { ...id, catalog: "shared" },
          translation: { kind: "singular", value: "Hallo {name}" },
        },
      ],
      targets: [id],
    });
    expect(result.matches[0]?.references).toEqual([]);
    expect(result.diagnostics).toEqual([
      expect.objectContaining({ code: "icu.argument_occurrence_mismatch" }),
    ]);
  });

  it("keeps same-key initial catalog builds out of the worker pool", async () => {
    let releaseLeader: (() => void) | undefined;
    const leaderGate = new Promise<void>((resolve) => {
      releaseLeader = resolve;
    });
    const events: string[] = [];

    const leader = coordinateInitialCatalogBuild("shared", async () => {
      events.push("leader:start");
      await leaderGate;
      events.push("leader:end");
      return "leader";
    });
    const follower = coordinateInitialCatalogBuild("shared", async () => {
      events.push("follower:start");
      return "follower";
    });
    const independent = coordinateInitialCatalogBuild("independent", async () => {
      events.push("independent:start");
      return "independent";
    });

    await independent;
    expect(events).toEqual(["leader:start", "independent:start"]);
    releaseLeader?.();
    await expect(Promise.all([leader, follower])).resolves.toEqual(["leader", "follower"]);
    expect(events).toEqual(["leader:start", "independent:start", "leader:end", "follower:start"]);
  });

  it("retries queued initial catalog builds one at a time after a leader failure", async () => {
    let attempts = 0;
    let rejectLeader: ((error: Error) => void) | undefined;
    let releaseFirstFollower: (() => void) | undefined;
    const leaderGate = new Promise<never>((_resolve, reject) => {
      rejectLeader = reject;
    });
    const firstFollowerGate = new Promise<void>((resolve) => {
      releaseFirstFollower = resolve;
    });
    const failure = new Error("broken catalog");

    const leader = coordinateInitialCatalogBuild("failing", async () => {
      attempts += 1;
      return leaderGate;
    });
    const follower = coordinateInitialCatalogBuild("failing", async () => {
      attempts += 1;
      await firstFollowerGate;
      return "first follower";
    });
    const secondFollower = coordinateInitialCatalogBuild("failing", async () => {
      attempts += 1;
      return "second follower";
    });

    await Promise.resolve();
    expect(attempts).toBe(1);
    rejectLeader?.(failure);
    await expect(leader).rejects.toBe(failure);
    await Promise.resolve();
    expect(attempts).toBe(2);
    releaseFirstFollower?.();
    await expect(Promise.all([follower, secondFollower])).resolves.toEqual([
      "first follower",
      "second follower",
    ]);
    expect(attempts).toBe(3);
  });

  it("keys selected catalog builds without their selected IDs", () => {
    const config = {
      rootDir: "fixtures/app",
      locales: ["en", "de"],
      sourceLocale: "en",
      catalogs: [{ path: "locales/{locale}/messages", include: ["src"] }],
    };

    expect(selectedCatalogBuildKey(config, "fixtures/app/locales/de/messages.po")).toBe(
      selectedCatalogBuildKey(
        { ...config, catalogs: config.catalogs.map((catalog) => ({ ...catalog })) },
        "fixtures/app/locales/de/messages.po",
      ),
    );
    expect(selectedCatalogBuildKey(config, "fixtures/app/locales/de/messages.po")).not.toBe(
      selectedCatalogBuildKey(config, "fixtures/app/locales/fr/messages.po"),
    );
  });

  it("serializes catalog mutations per resolved target path", async () => {
    const events: string[] = [];
    let releaseFirst: (() => void) | undefined;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });

    const first = serializeCatalogMutation(["catalogs/de.po"], async () => {
      events.push("first:start");
      await firstGate;
      events.push("first:end");
    });
    const second = serializeCatalogMutation(["./catalogs/../catalogs/de.po"], async () => {
      events.push("second:start");
      events.push("second:end");
    });
    const independent = serializeCatalogMutation(["catalogs/fr.po"], async () => {
      events.push("independent");
    });

    await independent;
    expect(events).toStrictEqual(["first:start", "independent"]);
    releaseFirst?.();
    await Promise.all([first, second]);
    expect(events).toStrictEqual([
      "first:start",
      "independent",
      "first:end",
      "second:start",
      "second:end",
    ]);

    await expect(
      serializeCatalogMutation(["catalogs/failed.po"], async () => {
        throw new Error("failed mutation");
      }),
    ).rejects.toThrow("failed mutation");
    await expect(
      serializeCatalogMutation(["catalogs/failed.po"], async () => "recovered"),
    ).resolves.toBe("recovered");
  });

  it("serializes catalog mutations through a symlinked parent before the file exists", async () => {
    const rootDir = await createTempDir();
    const actualDir = path.join(rootDir, "catalogs");
    const linkedDir = path.join(rootDir, "linked-catalogs");
    await mkdir(actualDir);
    await symlink(actualDir, linkedDir, process.platform === "win32" ? "junction" : "dir");

    let firstStarted: (() => void) | undefined;
    let releaseFirst: (() => void) | undefined;
    const firstStartedGate = new Promise<void>((resolve) => {
      firstStarted = resolve;
    });
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    const events: string[] = [];
    const first = serializeCatalogMutation([path.join(actualDir, "messages.po")], async () => {
      events.push("first:start");
      firstStarted?.();
      await firstGate;
      events.push("first:end");
    });
    const second = serializeCatalogMutation([path.join(linkedDir, "messages.po")], async () => {
      events.push("second:start");
    });
    const independent = serializeCatalogMutation([path.join(rootDir, "other.po")], async () => {
      events.push("independent");
    });

    await firstStartedGate;
    await independent;
    expect(events).toStrictEqual(["first:start", "independent"]);
    releaseFirst?.();
    await Promise.all([first, second]);
    expect(events).toStrictEqual(["first:start", "independent", "first:end", "second:start"]);
  });

  it("does not run a mutation when target path normalization fails", async () => {
    const normalizationError = Object.assign(new Error("too many open files"), { code: "EMFILE" });
    const operation = vi.fn(async () => {});
    const realpathMock = vi.mocked(fsPromises.realpath);
    realpathMock.mockRejectedValueOnce(normalizationError);

    try {
      await expect(serializeCatalogMutation(["catalogs/de.po"], operation)).rejects.toBe(
        normalizationError,
      );
      expect(operation).not.toHaveBeenCalled();
    } finally {
      realpathMock.mockClear();
    }
  });

  it("resolves every translation patch catalog path used by the mutation queue", () => {
    const rootDir = path.resolve("fixtures", "project");
    const paths = translationPatchTargetPaths({
      config: {
        rootDir,
        locales: ["en", "de"],
        sourceLocale: "en",
        catalogs: [
          { path: "locales/{locale}/messages", include: ["src"] },
          { path: "admin/{locale}.fcl", format: "Fcl", include: ["admin"] },
          { path: "legacy/{locale}/messages.PO", include: ["legacy"] },
          { path: "empty/{locale}/messages.", include: ["empty"] },
        ],
      },
      patches: [
        {
          id: { catalog: "locales/{locale}/messages", locale: "de", message: "Hello" },
          fingerprint: "first",
          translation: { kind: "Singular", value: "Hallo" },
        },
        {
          id: { catalog: "admin/{locale}.fcl", locale: "de", message: "Save" },
          fingerprint: "second",
          translation: { kind: "Singular", value: "Speichern" },
        },
        {
          id: { catalog: "legacy/{locale}/messages.PO", locale: "de", message: "Old" },
          fingerprint: "third",
          translation: { kind: "Singular", value: "Alt" },
        },
        {
          id: { catalog: "empty/{locale}/messages.", locale: "de", message: "Empty" },
          fingerprint: "fourth",
          translation: { kind: "Singular", value: "Leer" },
        },
      ],
    });

    expect(paths).toStrictEqual([
      path.join(rootDir, "locales", "de", "messages.po"),
      path.join(rootDir, "admin", "de.fcl"),
      path.join(rootDir, "legacy", "de", "messages.po"),
      path.join(rootDir, "empty", "de", "messages.po"),
    ]);

    const backslashPaths = translationPatchTargetPaths({
      config: {
        rootDir,
        locales: ["en", "de"],
        sourceLocale: "en",
        catalogs: [
          { path: String.raw`locales\{locale}\messages`, include: ["src"] },
          { path: String.raw`admin\{locale}.fcl`, format: "Fcl", include: ["admin"] },
          { path: String.raw`legacy\{locale}\messages.PO`, include: ["legacy"] },
          { path: String.raw`empty\{locale}\messages.`, include: ["empty"] },
        ],
      },
      patches: [
        {
          id: { catalog: String.raw`locales\{locale}\messages`, locale: "de", message: "Hello" },
          fingerprint: "first",
          translation: { kind: "Singular", value: "Hallo" },
        },
        {
          id: { catalog: String.raw`admin\{locale}.fcl`, locale: "de", message: "Save" },
          fingerprint: "second",
          translation: { kind: "Singular", value: "Speichern" },
        },
        {
          id: { catalog: String.raw`legacy\{locale}\messages.PO`, locale: "de", message: "Old" },
          fingerprint: "third",
          translation: { kind: "Singular", value: "Alt" },
        },
        {
          id: { catalog: String.raw`empty\{locale}\messages.`, locale: "de", message: "Empty" },
          fingerprint: "fourth",
          translation: { kind: "Singular", value: "Leer" },
        },
      ],
    });
    expect(backslashPaths).toStrictEqual(paths);

    const unsafePaths = translationPatchTargetPaths({
      config: {
        rootDir,
        locales: ["en", "de"],
        sourceLocale: "en",
        catalogs: [
          { path: String.raw`..\outside\{locale}`, include: ["src"] },
          { path: "locales/{locale}/messages", include: ["src"] },
          { path: "{locale}:/outside", include: ["src"] },
        ],
      },
      patches: [
        {
          id: { catalog: String.raw`..\outside\{locale}`, locale: "de", message: "Escape" },
          fingerprint: "u1",
          translation: { kind: "Singular", value: "Nein" },
        },
        {
          id: { catalog: "locales/{locale}/messages", locale: "../outside", message: "Locale" },
          fingerprint: "u2",
          translation: { kind: "Singular", value: "Nein" },
        },
        {
          id: { catalog: "{locale}:/outside", locale: "c", message: "Drive" },
          fingerprint: "u3",
          translation: { kind: "Singular", value: "Nein" },
        },
      ],
    });
    expect(unsafePaths).toStrictEqual([]);

    const parityFixture = JSON.parse(
      readFileSync(
        path.resolve(import.meta.dirname, "../../../test-fixtures/config-path-safety-parity.json"),
        "utf8",
      ),
    ) as { invalidCatalogPaths: string[]; invalidLocales: string[] };

    for (const invalidPath of [
      ...parityFixture.invalidCatalogPaths,
      "locales/\u0085/{locale}",
      "   \t  ",
    ]) {
      expect(
        translationPatchTargetPaths({
          config: {
            rootDir,
            locales: ["en"],
            sourceLocale: "en",
            catalogs: [{ path: invalidPath, include: ["src"] }],
          },
          patches: [
            {
              id: { catalog: invalidPath, locale: "en", message: "Hello" },
              fingerprint: "p1",
              translation: { kind: "Singular", value: "Hallo" },
            },
          ],
        }),
        `expected invalid catalog path ${JSON.stringify(invalidPath)} to be rejected before queueing`,
      ).toStrictEqual([]);
    }

    for (const invalidLocale of parityFixture.invalidLocales) {
      expect(
        translationPatchTargetPaths({
          config: {
            rootDir,
            locales: ["en"],
            sourceLocale: "en",
            catalogs: [{ path: "locales/{locale}/messages", include: ["src"] }],
          },
          patches: [
            {
              id: { catalog: "locales/{locale}/messages", locale: invalidLocale, message: "Hello" },
              fingerprint: "p2",
              translation: { kind: "Singular", value: "Hallo" },
            },
          ],
        }),
        `expected invalid locale ${JSON.stringify(invalidLocale)} to be rejected before queueing`,
      ).toStrictEqual([]);
    }
  });

  it("rejects a mismatched platform binding before exposing the native surface", () => {
    expect(() =>
      assertNativeBindingVersion("1.14.0", "@palamedes/core-node-linux-x64-gnu", {
        palamedesVersion: "1.15.0",
        ferrocatVersion: "0.1.0",
      }),
    ).toThrow(
      "@palamedes/core-node@1.14.0 loaded @palamedes/core-node-linux-x64-gnu with native version 1.15.0",
    );
    expect(() =>
      assertNativeBindingVersion("1.14.0", "@palamedes/core-node-linux-x64-gnu", {
        palamedesVersion: "1.14.0",
        ferrocatVersion: "0.1.0",
      }),
    ).not.toThrow();

    const fixtureBindings = {
      getNativeInfo: () => ({ palamedesVersion: "1.15.0", ferrocatVersion: "0.1.0" }),
    };
    expect(() =>
      loadNativeBindings({
        packageDir: "/fixture/core-node",
        nativePackageName: "@palamedes/core-node-win32-x64-msvc",
        require(specifier) {
          return specifier.endsWith("package.json") ? { version: "1.14.0" } : fixtureBindings;
        },
      }),
    ).toThrow("@palamedes/core-node-win32-x64-msvc with native version 1.15.0");
  });

  it("rejects lone surrogates without changing well-formed nested request data", () => {
    const validRequest = {
      config: {
        rootDir: "café",
        locales: ["en", "de", "emoji-😀"],
        sourceLocale: "en",
        fallbackLocales: { de: ["en"] },
        catalogs: [{ path: "locales/{locale}", include: ["src/e\u0301.ts"] }],
      },
      compiledIds: ["hello"],
    };
    const before = structuredClone(validRequest);

    expect(() =>
      assertWellFormedNativeArguments("compileCatalogArtifactSelected", [validRequest]),
    ).not.toThrow();
    expect(validRequest).toStrictEqual(before);
    expect(() => parsePo("\ud800")).toThrow(/parsePo\.argument\[0\]/u);
    expect(() =>
      assertWellFormedNativeArguments("compileCatalogModule", [
        { config: { locales: ["en", "\udc00"] } },
      ]),
    ).toThrow(/compileCatalogModule\.argument\[0\]\.config\.locales\[1\]/u);
    expect(() =>
      assertWellFormedNativeArguments("renderCatalogModule", [{ message: ["valid", "\ud800"] }]),
    ).toThrow(/renderCatalogModule\.argument\[0\]\.message\[1\]/u);

    const isWellFormed = Reflect.getOwnPropertyDescriptor(String.prototype, "isWellFormed");
    Reflect.deleteProperty(String.prototype, "isWellFormed");
    try {
      expect(() => parsePo("\ud800")).toThrow(/parsePo\.argument\[0\]/u);
    } finally {
      if (isWellFormed) Reflect.defineProperty(String.prototype, "isWellFormed", isWellFormed);
    }
  });

  it("passes the single validated accessor and Proxy snapshot to native bindings", () => {
    let accessorReads = 0;
    const accessorMessages: Record<string, string> = {};
    Object.defineProperty(accessorMessages, "message", {
      enumerable: true,
      get() {
        accessorReads += 1;
        return accessorReads === 1 ? "from accessor" : "\ud800";
      },
    });

    const accessorRendered = renderCatalogModule(accessorMessages);
    expect(accessorReads).toBe(1);
    expect(accessorRendered).toContain("from accessor");
    expect(accessorRendered).not.toContain("�");

    let proxyReads = 0;
    const proxyMessages = new Proxy(
      { message: "unused" },
      {
        get(target, property, receiver) {
          if (property === "message") {
            proxyReads += 1;
            return proxyReads === 1 ? "from proxy" : "\udc00";
          }
          return Reflect.get(target, property, receiver);
        },
      },
    );
    const proxyRendered = renderCatalogModule(proxyMessages);
    expect(proxyReads).toBe(1);
    expect(proxyRendered).toContain("from proxy");
    expect(proxyRendered).not.toContain("�");
  });

  it("passes wrapper-owned prepared bulk requests without a second deep copy", () => {
    const captured: unknown[] = [];
    const capturedSignals: Array<AbortSignal | undefined> = [];
    const fixtureBindings = {
      getNativeInfo: () => ({ palamedesVersion: "fixture", ferrocatVersion: "0.1.0" }),
      combineCatalogs(request: unknown, signal?: AbortSignal) {
        captured.push(request);
        capturedSignals.push(signal);
        return {};
      },
    };
    const guarded = loadNativeBindings({
      packageDir: "/fixture/core-node",
      nativePackageName: "fixture-native",
      require(specifier) {
        return specifier.endsWith("package.json") ? { version: "fixture" } : fixtureBindings;
      },
    });

    const prepared = prepareNativeArgument("combineCatalogs", {
      inputs: Array.from({ length: 2048 }, (_, index) => ({
        content: `msgid "message-${index}"`,
        label: `catalog-${index}`,
      })),
      sourceLocale: "en",
    });
    (guarded.combineCatalogs as unknown as (request: unknown) => unknown)(prepared);
    expect(captured[0]).toBe(prepared);

    const controller = new AbortController();
    (guarded.combineCatalogs as unknown as (request: unknown, signal: AbortSignal) => unknown)(
      prepared,
      controller.signal,
    );
    expect(captured[1]).toBe(prepared);
    expect(capturedSignals[1]).not.toBe(controller.signal);

    let reads = 0;
    const unprepared = {
      get sourceLocale() {
        reads += 1;
        return "en";
      },
    };
    (guarded.combineCatalogs as unknown as (request: unknown) => unknown)(unprepared);
    expect(reads).toBe(1);
    expect(captured[2]).not.toBe(unprepared);
    expect(captured[2]).toStrictEqual({ sourceLocale: "en" });

    expect(() =>
      prepareNativeArgument("combineCatalogs", {
        inputs: [{ content: "\ud800" }],
      }),
    ).toThrow(/combineCatalogs\.argument\[0\]\.inputs\[0\]\.content/u);
    expect(() =>
      prepareNativeArgument("combineCatalogs", {
        labels: new Map([["catalog", "primary"]]),
      }),
    ).toThrow(/rejected a Map/u);

    let preparedAccessorReads = 0;
    const accessorInput = {};
    Object.defineProperty(accessorInput, "content", {
      enumerable: true,
      get() {
        preparedAccessorReads += 1;
        return 'msgid "unstable"';
      },
    });
    expect(() =>
      prepareNativeArgument("combineCatalogs", {
        inputs: [accessorInput],
      }),
    ).toThrow(/could not read combineCatalogs\.argument\[0\]\.inputs\[0\]\.content/u);
    expect(preparedAccessorReads).toBe(0);

    class BorrowedInput {
      public content = 'msgid "borrowed"';
    }
    expect(() =>
      prepareNativeArgument("combineCatalogs", {
        inputs: [new BorrowedInput()],
      }),
    ).toThrow(/could not read combineCatalogs\.argument\[0\]\.inputs\[0\]/u);

    const nullPrototypeInput = Object.assign(Object.create(null) as Record<string, string>, {
      content: 'msgid "owned"',
    });
    expect(() =>
      prepareNativeArgument("combineCatalogs", {
        inputs: [nullPrototypeInput],
      }),
    ).not.toThrow();
  });

  it("snapshots AbortSignals outside the known async abort slot", () => {
    const captured: unknown[][] = [];
    const signal = new AbortController().signal;
    const fixtureBindings = {
      getNativeInfo: () => ({ palamedesVersion: "fixture", ferrocatVersion: "0.1.0" }),
      compileCatalogArtifactAsync(...arguments_: unknown[]) {
        captured.push(arguments_);
        if (arguments_[1] !== undefined && arguments_[1] !== signal) {
          throw new TypeError("Expected a native AbortSignal.");
        }
        return {};
      },
    };
    const guarded = loadNativeBindings({
      packageDir: "/fixture/core-node",
      nativePackageName: "fixture-native",
      require(specifier) {
        return specifier.endsWith("package.json") ? { version: "fixture" } : fixtureBindings;
      },
    });
    const invoke = guarded.compileCatalogArtifactAsync as unknown as (
      ...arguments_: unknown[]
    ) => unknown;
    const request = prepareNativeArgument("compileCatalogArtifactAsync", {
      config: {},
      resourcePath: "fixture.po",
    });

    invoke(request, signal);
    expect(captured[0]?.[0]).toBe(request);
    expect(captured[0]?.[1]).toBe(signal);

    expect(() => invoke(signal, request)).toThrow("Expected a native AbortSignal");
    expect(captured[1]?.[0]).not.toBe(signal);

    const nestedRequest = { signal };
    invoke(nestedRequest);
    const nestedSnapshot = captured[2]?.[0];
    if (nestedSnapshot === null || typeof nestedSnapshot !== "object") {
      throw new Error("Expected the nested request to be snapshotted.");
    }
    expect(Reflect.get(nestedSnapshot, "signal")).not.toBe(signal);

    const arbitrary = { aborted: false, onabort: null };
    expect(() => invoke(request, arbitrary)).toThrow("Expected a native AbortSignal");
    expect(captured[3]?.[1]).not.toBe(arbitrary);
  });

  it("validates wrapper-owned bulk payloads before the native call", () => {
    expect(() =>
      updateCatalogFile({
        targetPath: "/unused/messages.po",
        locale: "en",
        sourceLocale: "en",
        clean: false,
        messages: [
          {
            message: "\ud800",
            extractedComments: [],
            origins: [],
          },
        ],
      }),
    ).toThrow(/updateCatalogFile\.argument\[0\]\.messages\[0\]\.message/u);

    expect(() =>
      applyTranslationPatches({
        config: {
          rootDir: "\udc00",
          locales: ["en"],
          sourceLocale: "en",
          catalogs: [],
        },
        patches: [],
      }),
    ).toThrow(/applyTranslationPatches\.argument\[0\]\.config\.rootDir/u);

    expect(() =>
      combineCatalogs({
        inputs: [{ content: "\ud800" }, { content: 'msgid "ok"' }],
        sourceLocale: "en",
      }),
    ).toThrow(/combineCatalogs\.argument\[0\]\.inputs\[0\]\.content/u);
  });

  it("preserves Map boundary rejections before normalizing bulk payloads", () => {
    expect(() =>
      updateCatalogFile({
        targetPath: "/unused/messages.po",
        locale: "en",
        sourceLocale: "en",
        clean: false,
        messages: [
          {
            message: "Hello",
            placeholders: new Map([["name", ["Name"]]]),
            extractedComments: [],
            origins: [],
          },
        ],
      } as never),
    ).toThrow(/updateCatalogFile\.argument\[0\]\.messages\[0\]\.placeholders/u);

    expect(() =>
      applyTranslationPatches({
        config: {
          rootDir: "/unused",
          locales: ["en", "de"],
          sourceLocale: "en",
          fallbackLocales: new Map([["de", ["en"]]]),
          catalogs: [],
        },
        patches: [],
      } as never),
    ).toThrow(/applyTranslationPatches\.argument\[0\]\.config\.fallbackLocales/u);

    expect(() =>
      applyTranslationPatches({
        config: {
          rootDir: "/unused",
          locales: ["en", "de"],
          sourceLocale: "en",
          catalogs: [],
        },
        patches: [
          {
            id: { catalog: "/unused/messages.po", locale: "de", message: "Hello" },
            fingerprint: "fingerprint",
            translation: {
              kind: "plural",
              variable: "count",
              pluralKind: "cardinal",
              offset: 0,
              values: new Map([["one", "One"]]),
            },
          },
        ],
      } as never),
    ).toThrow(/applyTranslationPatches\.argument\[0\]\.patches\[0\]\.translation\.values/u);

    expect(() =>
      combineCatalogs({
        inputs: [{ content: 'msgid "Hello"\nmsgstr ""' }],
        sourceLocale: "en",
        selection: new Map([["moreThan", 1]]),
      } as never),
    ).toThrow(/combineCatalogs\.argument\[0\]\.selection/u);
  });

  it("does not descriptor-walk a rebuilt 10k-message update request", async () => {
    const updateRoot = await createTempDir();
    const originalGetOwnPropertyDescriptor = Object.getOwnPropertyDescriptor;
    let descriptorReads = 0;
    let pending: Promise<unknown> | undefined;

    Object.getOwnPropertyDescriptor = ((
      ...arguments_: Parameters<typeof Object.getOwnPropertyDescriptor>
    ) => {
      descriptorReads += 1;
      return originalGetOwnPropertyDescriptor(...arguments_);
    }) as typeof Object.getOwnPropertyDescriptor;
    try {
      pending = updateCatalogFileAsync({
        targetPath: path.join(updateRoot, "messages.po"),
        locale: "en",
        sourceLocale: "en",
        clean: false,
        messages: Array.from({ length: 10_000 }, (_, index) => ({
          message: `message-${index}`,
          extractedComments: [],
          origins: [],
        })),
      });
    } finally {
      Object.getOwnPropertyDescriptor = originalGetOwnPropertyDescriptor;
    }

    expect(descriptorReads).toBe(0);
    await pending;
  });

  it("uses one stable snapshot while converting bulk wrapper requests", async () => {
    const updateRoot = await createTempDir();
    const updatePath = path.join(updateRoot, "messages.po");
    let updateMessageReads = 0;
    updateCatalogFile({
      targetPath: updatePath,
      locale: "en",
      sourceLocale: "en",
      clean: false,
      messages: [
        {
          get message() {
            updateMessageReads += 1;
            return updateMessageReads === 1 ? "Stable update" : "Malformed \ud800 update";
          },
          extractedComments: [],
          origins: [],
        },
      ],
    });
    expect(updateMessageReads).toBe(1);
    expect(await readFile(updatePath, "utf8")).toContain('msgid "Stable update"');

    const patchRoot = await createTempDir();
    const patchPath = path.join(patchRoot, "locales", "de", "messages.po");
    await mkdir(path.dirname(patchPath), { recursive: true });
    await writeFile(
      patchPath,
      `msgid ""
msgstr ""
"Language: de\\n"

msgid "Stable patch"
msgstr ""
`,
    );
    const stableConfig = {
      rootDir: patchRoot,
      locales: ["en", "de"],
      sourceLocale: "en",
      catalogs: [{ path: "locales/{locale}/messages", include: ["src"] }],
    };
    const candidate = listTranslationCandidates({ config: stableConfig }).candidates[0];
    if (!candidate) {
      throw new Error("Expected a translation candidate");
    }
    let rootDirReads = 0;
    const applied = applyTranslationPatches({
      config: {
        get rootDir() {
          rootDirReads += 1;
          return rootDirReads === 1 ? patchRoot : "\ud800";
        },
        locales: ["en", "de"],
        sourceLocale: "en",
        catalogs: [{ path: "locales/{locale}/messages", include: ["src"] }],
      },
      patches: [
        {
          id: candidate.id,
          fingerprint: candidate.fingerprint,
          translation: { kind: "singular", value: "Stabiler Patch" },
        },
      ],
    });
    expect(rootDirReads).toBe(1);
    expect(applied.stats.applied).toBe(1);
    expect(await readFile(patchPath, "utf8")).toContain('msgstr "Stabiler Patch"');

    let combineContentReads = 0;
    const input = new Proxy(
      { content: "" },
      {
        get(target, property, receiver) {
          if (property === "content") {
            combineContentReads += 1;
            return combineContentReads === 1
              ? 'msgid "Stable combine"\nmsgstr "Stable combine"'
              : "Malformed \ud800 combine";
          }
          return Reflect.get(target, property, receiver);
        },
      },
    );
    const combined = combineCatalogs({ inputs: [input], sourceLocale: "en" });
    expect(combineContentReads).toBe(1);
    expect(combined.content).toContain('msgid "Stable combine"');
  });

  it("snapshots nested accessors, arrays, and getter failures deterministically", () => {
    let nestedReads = 0;
    const nested: { config: { locales: string[] } } = { config: {} as { locales: string[] } };
    Object.defineProperty(nested.config, "locales", {
      enumerable: true,
      get() {
        nestedReads += 1;
        return nestedReads === 1 ? ["en", "cafe\u0301", "😀"] : ["\ud800"];
      },
    });
    const request = { request: nested };
    const snapshot = snapshotNativeArguments("compileCatalogModule", [request]);
    const snapshotRequest = snapshot[0] as { request: { config: { locales: string[] } } };

    expect(nestedReads).toBe(1);
    expect(snapshotRequest).not.toBe(request);
    expect(snapshotRequest.request).toStrictEqual({
      config: { locales: ["en", "cafe\u0301", "😀"] },
    });
    expect(nested.config.locales).toStrictEqual(["\ud800"]);

    const cyclic: { message: string; self?: unknown } = { message: "cycle" };
    cyclic.self = cyclic;
    const cyclicSnapshot = snapshotNativeArguments("renderCatalogModule", [cyclic])[0] as {
      self: unknown;
    };
    expect(cyclicSnapshot.self).toBe(cyclicSnapshot);

    const failure = new Error("fixture getter failure");
    const throwingRequest = {};
    Object.defineProperty(throwingRequest, "locale", {
      enumerable: true,
      get() {
        throw failure;
      },
    });
    try {
      snapshotNativeArguments("compileCatalogModule", [throwingRequest]);
      throw new Error("Expected a throwing getter to fail the native boundary snapshot.");
    } catch (error) {
      expect(error).toMatchObject({ cause: failure });
      expect(error).toHaveProperty(
        "message",
        expect.stringMatching(/could not read compileCatalogModule\.argument\[0\]\.locale/u),
      );
    }
  });

  it("preserves native-visible class and enumerable record semantics", () => {
    class ClassBackedMessages implements Record<string, string> {
      [key: string]: string;

      public message = "from class";
    }
    expect(renderCatalogModule(new ClassBackedMessages())).toContain("from class");

    class PrototypeGetterMessages implements Record<string, string> {
      [key: string]: string;

      public get message() {
        return ["from prototype getter"].join("");
      }
    }
    expect(renderCatalogModule(new PrototypeGetterMessages())).toContain("from prototype getter");

    // A prototype method is a data property holding a function. Snapshotting it
    // would push a function across the boundary, so it must stay out — the
    // getter above is the only prototype member the binding sees. The declared
    // parameter type rules such a class out, so the cast stands in for the
    // untyped JavaScript caller the boundary has to survive.
    class MethodBackedMessages {
      public message = "from class with a method";

      public format() {
        return "helper";
      }

      public toString() {
        return "helper";
      }
    }
    const methodBacked = renderCatalogModule(
      new MethodBackedMessages() as unknown as Record<string, string>,
    );
    expect(methodBacked).toContain("from class with a method");
    expect(methodBacked).not.toContain("format");

    const nonEnumerableMessages: Record<string, string> = {};
    Object.defineProperty(nonEnumerableMessages, "hidden", {
      configurable: true,
      value: "not native-visible",
      writable: true,
    });
    expect(renderCatalogModule(nonEnumerableMessages)).not.toContain("not native-visible");

    // The same exclusion applies to a class instance, so the two record shapes
    // cannot disagree about which own properties are native-visible.
    const nonEnumerableInstance = new ClassBackedMessages();
    Object.defineProperty(nonEnumerableInstance, "hidden", {
      configurable: true,
      value: "not native-visible",
      writable: true,
    });
    expect(renderCatalogModule(nonEnumerableInstance)).not.toContain("not native-visible");
  });

  it("rejects a Map instead of silently rendering an empty catalog", () => {
    expect(() => renderCatalogModule(new Map([["greeting", "hi"]]) as never)).toThrow(
      /rejected a Map in renderCatalogModule\.argument\[0\]/u,
    );

    class MessageMap extends Map<string, string> {}
    expect(() => renderCatalogModule(new MessageMap([["greeting", "hi"]]) as never)).toThrow(
      /rejected a Map in renderCatalogModule\.argument\[0\]/u,
    );

    expect(renderCatalogModule(Object.fromEntries(new Map([["greeting", "hi"]])))).toContain("hi");
  });

  it("classifies Proxy metadata once and translates prototype and length errors", () => {
    let prototypeReads = 0;
    const stablePrototypeProxy = new Proxy(
      { message: "one prototype read" },
      {
        getPrototypeOf(target) {
          prototypeReads += 1;
          return Reflect.getPrototypeOf(target);
        },
      },
    );
    expect(renderCatalogModule(stablePrototypeProxy)).toContain("one prototype read");
    expect(prototypeReads).toBe(1);

    const prototypeFailure = new Error("fixture prototype failure");
    const throwingPrototypeProxy = new Proxy(
      { message: "unreachable" },
      {
        getPrototypeOf() {
          throw prototypeFailure;
        },
      },
    );
    try {
      renderCatalogModule(throwingPrototypeProxy);
      throw new Error(
        "Expected a throwing getPrototypeOf trap to fail the native boundary snapshot.",
      );
    } catch (error) {
      expect(error).toMatchObject({ cause: prototypeFailure });
      expect(error).toHaveProperty(
        "message",
        expect.stringMatching(/could not read renderCatalogModule\.argument\[0\]/u),
      );
    }

    const lengthFailure = new Error("fixture length failure");
    const throwingLengthProxy = new Proxy(["message"], {
      get(target, property, receiver) {
        if (property === "length") throw lengthFailure;
        return Reflect.get(target, property, receiver);
      },
    });
    try {
      compileCatalogArtifactSelected(
        { rootDir: ".", locales: ["en"], sourceLocale: "en", catalogs: [] },
        "fixture.po",
        throwingLengthProxy,
      );
      throw new Error("Expected a throwing length trap to fail the native boundary snapshot.");
    } catch (error) {
      expect(error).toMatchObject({ cause: lengthFailure });
      expect(error).toHaveProperty(
        "message",
        expect.stringMatching(
          /could not read compileCatalogArtifactSelected\.argument\[0\]\.compiledIds/u,
        ),
      );
    }
  });

  it("preserves __proto__, sparse arrays, and array metadata safely while rejecting malformed keys", () => {
    const withProto: Record<string, unknown> = { ok: "value" };
    Object.defineProperty(withProto, "__proto__", {
      configurable: true,
      enumerable: true,
      value: { polluted: true },
      writable: true,
    });
    const protoSnapshot = snapshotNativeArguments("renderCatalogModule", [withProto])[0] as Record<
      string,
      unknown
    >;
    expect(Object.getPrototypeOf(protoSnapshot)).toBe(Object.prototype);
    expect(Object.hasOwn(protoSnapshot, "__proto__")).toBe(true);
    expect(Reflect.get(protoSnapshot, "__proto__")).toStrictEqual({ polluted: true });
    expect(({} as { polluted?: unknown }).polluted).toBeUndefined();

    const sparse: unknown[] = [];
    sparse[2] = "two";
    sparse.length = 4;
    const sparseSnapshot = snapshotNativeArguments("compileCatalogArtifactSelected", [
      sparse,
    ])[0] as unknown[];
    expect(sparseSnapshot).toHaveLength(4);
    expect(0 in sparseSnapshot).toBe(false);
    expect(2 in sparseSnapshot).toBe(true);
    expect(sparseSnapshot[2]).toBe("two");
    expect(3 in sparseSnapshot).toBe(false);

    const originTuple = Object.assign(["src/page.tsx", 12, 4], { scope: "header" });
    const tupleSnapshot = snapshotNativeArguments("updateCatalogFile", [
      originTuple,
    ])[0] as unknown[] & { scope?: string };
    expect(tupleSnapshot[0]).toBe("src/page.tsx");
    expect(tupleSnapshot[1]).toBe(12);
    expect(tupleSnapshot[2]).toBe(4);
    expect(tupleSnapshot.scope).toBe("header");
    expect(tupleSnapshot).toHaveLength(3);

    expect(() =>
      snapshotNativeArguments("renderCatalogModule", [{ "bad\ud800": "value" }]),
    ).toThrow(/renderCatalogModule\.argument\[0\]\.bad\ud800\.<key>/u);

    const badArrayKey = Object.assign(["ok"], { "bad\udc00": "value" });
    expect(() => snapshotNativeArguments("compileCatalogArtifactSelected", [badArrayKey])).toThrow(
      /compileCatalogArtifactSelected\.argument\[0\]\.bad\udc00\.<key>/u,
    );
  });

  it("avoids double snapshotting in hot-path wrappers while keeping TOCTOU and surrogate safety", async () => {
    const fixtureBindings = {
      getNativeInfo: () => ({ palamedesVersion: "fixture", ferrocatVersion: "0.1.0" }),
      compileCatalogArtifact: vi.fn(() => ({
        messages: {},
        watchFiles: [],
        missing: [],
        diagnostics: [],
      })),
      compileCatalogArtifactAsync: vi.fn(async () => ({
        messages: {},
        watchFiles: [],
        missing: [],
        diagnostics: [],
      })),
      compileCatalogArtifactSelected: vi.fn(() => ({
        messages: {},
        watchFiles: [],
        missing: [],
        diagnostics: [],
      })),
      compileCatalogArtifactSelectedAsync: vi.fn(async () => ({
        messages: {},
        watchFiles: [],
        missing: [],
        diagnostics: [],
      })),
      compileCatalogModule: vi.fn(() => ({
        code: "export const messages = {};",
        warnings: [],
        watchFiles: [],
      })),
      compileCatalogModuleAsync: vi.fn(async () => ({
        code: "export const messages = {};",
        warnings: [],
        watchFiles: [],
      })),
      analyzeSource: vi.fn(() => ({ messages: [], diagnostics: [] })),
      analyzeMdx: vi.fn(() => ({ messages: [], diagnostics: [] })),
      auditCatalogs: vi.fn(() => ({
        summary: {
          catalogs: 0,
          locales: 0,
          errors: 0,
          warnings: 0,
          info: 0,
        },
        diagnostics: [],
      })),
      listTranslationCandidates: vi.fn(() => ({ candidates: [], diagnostics: [] })),
      checkTranslationTargets: vi.fn(() => []),
      transformMacros: vi.fn(() => ({ code: "", map: null, compiledIds: [] })),
    };

    vi.resetModules();
    vi.doMock("./native-loader", async () => {
      const nativeLoader = await vi.importActual<typeof NativeLoaderModule>("./native-loader");
      return {
        ...nativeLoader,
        loadNativeBindings: () =>
          nativeLoader.loadNativeBindings({
            packageDir: "/fixture/core-node",
            nativePackageName: "fixture-native",
            require(specifier) {
              return specifier.endsWith("package.json") ? { version: "fixture" } : fixtureBindings;
            },
          }),
      };
    });

    try {
      const mod = await import("./index");
      const baseConfig = {
        rootDir: "/repo",
        locales: ["en"],
        sourceLocale: "en",
        catalogs: [{ path: "locales/{locale}", include: ["src"] }],
      };

      // Each wrapper snapshots once and marks the wrapper-owned request prepared,
      // so Object.keys is never walked a second time inside guardNativeBindings.
      const keysSpy = vi.spyOn(Object, "keys");
      try {
        // { config, resourcePath } + config + locales + catalogs + catalogs[0] + catalogs[0].include = 6
        mod.compileCatalogArtifact(baseConfig, "locales/en.po");
        expect(keysSpy).toHaveBeenCalledTimes(6);

        keysSpy.mockClear();
        await mod.compileCatalogArtifactAsync(baseConfig, "locales/en.po");
        expect(keysSpy).toHaveBeenCalledTimes(6);

        keysSpy.mockClear();
        // + compiledIds = 7
        mod.compileCatalogArtifactSelected(baseConfig, "locales/en.po", ["id-1"]);
        expect(keysSpy).toHaveBeenCalledTimes(7);

        keysSpy.mockClear();
        await mod.compileCatalogArtifactSelectedAsync(baseConfig, "locales/en.po", ["id-1"]);
        expect(keysSpy).toHaveBeenCalledTimes(7);

        keysSpy.mockClear();
        mod.compileCatalogModule(baseConfig, "locales/en.po", { locale: "en" });
        expect(keysSpy).toHaveBeenCalledTimes(6);

        keysSpy.mockClear();
        await mod.compileCatalogModuleAsync(baseConfig, "locales/en.po", { locale: "en" });
        expect(keysSpy).toHaveBeenCalledTimes(6);

        keysSpy.mockClear();
        // options + rules = 2 (no second snapshot in guardNativeBindings)
        mod.analyzeSourceNative("export const x = 1;", "sample.ts", {
          rules: { pseudoPlural: "warning" },
        });
        expect(keysSpy).toHaveBeenCalledTimes(2);

        keysSpy.mockClear();
        // options = 1
        mod.analyzeMdxNative("# Hello", "page.mdx", { framework: "react" });
        expect(keysSpy).toHaveBeenCalledTimes(1);

        keysSpy.mockClear();
        mod.auditCatalogs(baseConfig);
        expect(keysSpy).toHaveBeenCalledTimes(6);

        keysSpy.mockClear();
        mod.listTranslationCandidates({ config: baseConfig });
        expect(keysSpy).toHaveBeenCalledTimes(6);
      } finally {
        keysSpy.mockRestore();
      }

      // Single-read TOCTOU guarantee remains intact across wrapper conversions.
      let rootDirReads = 0;
      let catalogsReads = 0;
      const toctouConfig = {
        get rootDir() {
          rootDirReads += 1;
          return rootDirReads === 1 ? "/stable-root" : "\ud800";
        },
        locales: ["en"],
        sourceLocale: "en",
        get catalogs() {
          catalogsReads += 1;
          return catalogsReads === 1
            ? [{ path: "locales/{locale}", include: ["src"] }]
            : [{ path: "other/{locale}", include: ["src"] }];
        },
      };
      mod.compileCatalogArtifact(toctouConfig, "locales/en.po");
      expect(rootDirReads).toBe(1);
      expect(catalogsReads).toBe(1);
      expect(fixtureBindings.compileCatalogArtifact).toHaveBeenLastCalledWith(
        expect.objectContaining({
          config: expect.objectContaining({
            rootDir: "/stable-root",
            catalogs: [expect.objectContaining({ path: "locales/{locale}" })],
          }),
        }),
      );

      // Malformed UTF-16 surrogates are still rejected with exact argument paths.
      expect(() =>
        mod.compileCatalogArtifact({ ...baseConfig, rootDir: "\ud800" }, "locales/en.po"),
      ).toThrow(/compileCatalogArtifact\.argument\[0\]\.config\.rootDir/u);
      expect(() =>
        mod.analyzeSourceNative("const x = 1;", "sample.ts", {
          rules: { pseudoPlural: "\ud800" as never },
        }),
      ).toThrow(/analyzeSource\.argument\[2\]\.rules\.pseudoPlural/u);
      expect(() => mod.analyzeMdxNative("# Hi", "page.mdx", { ignoreDirective: "\udc00" })).toThrow(
        /analyzeMdx\.argument\[2\]\.ignoreDirective/u,
      );
      expect(() =>
        mod.transformMacrosNative("const x = 1;", "sample.ts", {
          runtimeModule: "\ud800",
        }),
      ).toThrow(/transformMacros\.argument\[2\]\.runtimeModule/u);

      // Uninvolved plugin options and extra catalog metadata (such as Map instances)
      // must not break catalog compilation wrappers.
      await expect(
        mod.compileCatalogArtifactSelectedAsync(
          {
            ...baseConfig,
            plugins: [["./custom-plugin.mjs", { cache: new Map([["k", "v"]]) }]],
            catalogs: [
              {
                path: "locales/{locale}",
                include: ["src"],
                metadata: { aliases: new Map([["en", "en-US"]]) },
              },
            ],
          } as unknown as typeof baseConfig,
          "locales/en.po",
          ["id-1"],
        ),
      ).resolves.toMatchObject({ messages: {} });

      // Own .toJSON methods on snapshotted arrays must not run during selected-build
      // key serialization or mutate the prepared native request.
      let toJsonCalls = 0;
      const hijackedLocales = Object.assign(["en"], {
        toJSON(this: string[]) {
          toJsonCalls += 1;
          this[0] = "\ud800";
          return ["en"];
        },
      });
      await mod.compileCatalogArtifactSelectedAsync(
        { ...baseConfig, locales: hijackedLocales },
        "locales/en.po",
        ["id-1"],
      );
      expect(toJsonCalls).toBe(0);
      expect(fixtureBindings.compileCatalogArtifactSelectedAsync).toHaveBeenLastCalledWith(
        expect.objectContaining({
          config: expect.objectContaining({ locales: ["en"] }),
        }),
        undefined,
      );

      // Own .map methods on snapshotted arrays must not run during wrapper conversion.
      const customMapCalls: unknown[] = [];
      const hijackedCatalogs = Object.assign([{ path: "locales/{locale}", include: ["src"] }], {
        map() {
          customMapCalls.push("catalogs");
          return [{ path: "\ud800", include: ["src"] }];
        },
      });
      mod.compileCatalogArtifact({ ...baseConfig, catalogs: hijackedCatalogs }, "locales/en.po");
      const hijackedTargets = Object.assign(
        [
          {
            id: { catalog: "locales/{locale}", locale: "de", message: "Hello" },
            translation: { kind: "singular" as const, value: "Hallo" },
          },
        ],
        {
          map() {
            customMapCalls.push("targets");
            return [{ translation: { kind: "Singular", value: "\ud800" } }];
          },
        },
      );
      mod.checkTranslationTargets({ targets: hijackedTargets });
      expect(customMapCalls).toEqual([]);
      expect(fixtureBindings.compileCatalogArtifact).toHaveBeenLastCalledWith(
        expect.objectContaining({
          config: expect.objectContaining({
            catalogs: [
              { path: "locales/{locale}", format: undefined, include: ["src"], exclude: undefined },
            ],
          }),
        }),
      );
      expect(fixtureBindings.checkTranslationTargets).toHaveBeenLastCalledWith(
        expect.objectContaining({
          targets: [
            expect.objectContaining({
              translation: { kind: "Singular", value: "Hallo" },
            }),
          ],
        }),
      );

      // Already-aborted async calls reject with the caller's abort reason before
      // snapshotting or reading request getters.
      const abortReason = new Error("cancelled by caller");
      let filesReads = 0;
      await expect(
        mod.extractCatalogMessagesFromFilesAsync(
          {
            rootDir: "/repo",
            get files(): string[] {
              filesReads += 1;
              throw new Error("should not be read when already aborted");
            },
          },
          { signal: AbortSignal.abort(abortReason) },
        ),
      ).rejects.toBe(abortReason);
      expect(filesReads).toBe(0);
    } finally {
      vi.doUnmock("./native-loader");
      vi.resetModules();
    }
  });

  it("uses the content-addressed test-support addon prepared before tests", async () => {
    const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
    const addonPath = await testSupportAddonPath(repoRoot);

    expect(await testSupportAddonPath(repoRoot)).toBe(addonPath);
    expect(path.basename(addonPath)).toMatch(/^palamedes-node-test-support-[a-f0-9]{16}\.node$/u);
    await expect(access(addonPath)).resolves.toBeUndefined();
  });

  it("loads native bindings and exposes version information", () => {
    const info = getNativeInfo();

    expect(info.palamedesVersion).toMatch(/^\d+\.\d+\.\d+/);
    expect(info.ferrocatVersion).toMatch(/^\d+\.\d+\.\d+/);
  });

  it("analyzes extracted messages and source diagnostics through one native contract", () => {
    const source = `import { t as translate } from "@palamedes/core/macro";
function Greeting({ name }: { name: string }) {
  return translate\`Hello \${name}\`;
}`;
    const result = analyzeSourceNative(source, "greeting.tsx");

    expect(result.messages).toHaveLength(1);
    expect(result.messages[0]?.message).toBe("Hello {name}");
    expect(result.diagnostics).toStrictEqual([]);
  });

  it("maps MDX structural failures to the shared source diagnostic schema", () => {
    const result = analyzeSourceNative("# Good\n\n<Component\n", "broken.mdx");

    expect(result.messages).toStrictEqual([]);
    expect(result.diagnostics[0]).toMatchObject({
      severity: "error",
      file: "broken.mdx",
      primary: { line: 3, column: 1 },
    });
  });

  it("configures source rule levels without changing extraction", () => {
    const source = `import { Trans } from "@palamedes/react/macro";
const message = <Trans><Button /></Trans>;`;
    const defaultResult = analyzeSourceNative(source, "component.tsx");
    const configuredResult = analyzeSourceNative(source, "component.tsx", {
      rules: { emptyComponentOnly: "error" },
    });

    expect(defaultResult.diagnostics).toStrictEqual([]);
    expect(configuredResult.diagnostics).toMatchObject([
      {
        code: "pmds/no-empty-component-only-message",
        severity: "error",
      },
    ]);
  });

  it("suggests Trans for a directly rendered t message", () => {
    const source = `import { t as translate } from "@palamedes/solid/macro";
function Greeting({ name }) { return <p>{translate\`Hello \${name}\`}</p>; }`;
    const result = analyzeSourceNative(source, "greeting.tsx");

    expect(result.diagnostics).toMatchObject([
      {
        code: "pmds/prefer-trans-in-jsx",
        severity: "info",
      },
    ]);
    expect(result.diagnostics[0]?.message).toContain("`t` remains supported");
    expect(result.diagnostics[0]?.help).toContain("Solid's `<Trans>`");
  });

  it("gates opt-in pseudo-plural diagnostics on an explicit English source locale", () => {
    const source = `import { t } from "@palamedes/core/macro";
function Selection({ count }) { return t\`Imported \${count} record(s)\`; }`;
    const english = analyzeSourceNative(source, "selection.ts", {
      sourceLocale: "en",
      rules: { pseudoPlural: "error" },
    });
    expect(english.diagnostics).toMatchObject([
      { code: "pmds/no-pseudo-plural", severity: "error", primary: { line: 2 } },
    ]);
    for (const sourceLocale of [undefined, "de"]) {
      const result = analyzeSourceNative(source, "selection.ts", {
        sourceLocale,
        rules: { pseudoPlural: "warning" },
      });
      expect(result.messages).toStrictEqual(english.messages);
      expect(result.diagnostics).toStrictEqual([]);
    }
  });

  it("renders executable catalog modules from in-memory messages", () => {
    const code = renderCatalogModule({
      greeting: "Hallo {name}",
      plain: "Willkommen",
    });

    expect(code).toContain(
      'import{defineCompiledCatalog as __palamedesDefineCompiledCatalog}from"@palamedes/core/compiled";',
    );
    expect(code).toContain('(v,r)=>r.join("Hallo ",r.value(v,"name"));');
    expect(code).toContain('["plain"]:"Willkommen"');
  });

  it("parses PO content across the NAPI boundary", () => {
    const parsed = parsePo(`msgid ""
msgstr ""
"Language: de\\n"

#, fuzzy
msgctxt "nav"
msgid "Open"
msgstr "Oeffnen"
`);

    expect(parsed.headers.Language).toBe("de");
    expect(parsed.items).toHaveLength(1);
    expect(parsed.items[0]).toMatchObject({
      msgctxt: "nav",
      msgid: "Open",
      msgstr: ["Oeffnen"],
      flags: { fuzzy: true },
    });
  });

  it("maps generic PO output options across the NAPI boundary", async () => {
    const rootDir = await createTempDir();
    const targetPath = path.join(rootDir, "en.po");
    const long =
      "This deliberately long source message and translation value stays on one physical line when automatic PO folding is disabled.";

    updateCatalogFile({
      targetPath,
      locale: "en",
      sourceLocale: "en",
      clean: false,
      po: { lineBreaks: "off" },
      messages: [
        { message: "Zebra", extractedComments: [], origins: [] },
        { message: long, extractedComments: [], origins: [] },
        { message: "Álgebra", extractedComments: [], origins: [] },
        { message: "éclair", extractedComments: [], origins: [] },
      ],
    });

    const output = await readFile(targetPath, "utf8");
    expect(output).toContain(`msgid "${long}"\nmsgstr "${long}"`);
    expect(parsePo(output).items.map((item) => item.msgid)).toStrictEqual([
      "Álgebra",
      "éclair",
      long,
      "Zebra",
    ]);
  });

  it("keeps sync and async catalog, extraction, update, and patch results equivalent", async () => {
    const rootDir = await createTempDir();
    const syncRoot = path.join(rootDir, "sync");
    const asyncRoot = path.join(rootDir, "async");
    const catalog = `msgid ""
msgstr ""
"Language: de\\n"

msgid "Hello"
msgstr "Hallo"
`;
    const source = `import { t } from "@palamedes/core/macro"
export function greeting() {
  return t({ message: "Hello" })
}
`;

    for (const fixtureRoot of [syncRoot, asyncRoot]) {
      await mkdir(path.join(fixtureRoot, "locales", "en"), { recursive: true });
      await mkdir(path.join(fixtureRoot, "locales", "de"), { recursive: true });
      await mkdir(path.join(fixtureRoot, "src"), { recursive: true });
      await writeFile(
        path.join(fixtureRoot, "locales", "en", "messages.po"),
        catalog.replace("Language: de", "Language: en").replace('msgstr "Hallo"', 'msgstr "Hello"'),
      );
      await writeFile(path.join(fixtureRoot, "locales", "de", "messages.po"), catalog);
      await writeFile(path.join(fixtureRoot, "src", "message.ts"), source);
    }

    const configFor = (fixtureRoot: string) => ({
      rootDir: fixtureRoot,
      locales: ["en", "de"],
      sourceLocale: "en",
      catalogs: [{ path: "locales/{locale}/messages", include: ["src"] }],
    });
    const syncConfig = configFor(syncRoot);
    const asyncConfig = configFor(asyncRoot);
    const syncCatalogPath = path.join(syncRoot, "locales", "de", "messages.po");
    const asyncCatalogPath = path.join(asyncRoot, "locales", "de", "messages.po");

    const syncArtifact = compileCatalogArtifact(syncConfig, syncCatalogPath);
    expect(await compileCatalogArtifactAsync(syncConfig, syncCatalogPath)).toStrictEqual(
      syncArtifact,
    );
    const compiledId = Object.keys(syncArtifact.messages)[0];
    if (!compiledId) {
      throw new Error("Expected a compiled message ID for async parity");
    }
    expect(
      await compileCatalogArtifactSelectedAsync(syncConfig, syncCatalogPath, [compiledId]),
    ).toStrictEqual(compileCatalogArtifactSelected(syncConfig, syncCatalogPath, [compiledId]));
    expect(
      await compileCatalogModuleAsync(syncConfig, syncCatalogPath, { locale: "de" }),
    ).toStrictEqual(compileCatalogModule(syncConfig, syncCatalogPath, { locale: "de" }));

    const syncSourcePath = path.join(syncRoot, "src", "message.ts");
    const extractRequest = {
      rootDir: syncRoot,
      files: [syncSourcePath],
      maxThreads: 1,
    };
    const syncExtract = extractCatalogMessagesFromFiles(extractRequest);
    const asyncExtract = await extractCatalogMessagesFromFilesAsync(extractRequest);
    expect(asyncExtract).toStrictEqual(syncExtract);

    const updateMessages = [
      { message: "Hello", extractedComments: [], origins: [] },
      { message: "New", extractedComments: [], origins: [] },
    ];
    const syncUpdate = updateCatalogFile({
      targetPath: syncCatalogPath,
      locale: "de",
      sourceLocale: "en",
      clean: false,
      messages: updateMessages,
    });
    const asyncUpdate = await updateCatalogFileAsync({
      targetPath: asyncCatalogPath,
      locale: "de",
      sourceLocale: "en",
      clean: false,
      messages: updateMessages,
    });
    expect(asyncUpdate).toStrictEqual(syncUpdate);
    expect(await readFile(asyncCatalogPath, "utf8")).toBe(await readFile(syncCatalogPath, "utf8"));

    const syncCandidate = listTranslationCandidates({ config: syncConfig }).candidates.find(
      (candidate) => candidate.id.message === "New",
    );
    const asyncCandidate = listTranslationCandidates({ config: asyncConfig }).candidates.find(
      (candidate) => candidate.id.message === "New",
    );
    if (!syncCandidate || !asyncCandidate) {
      throw new Error("Expected matching translation candidates for async parity");
    }
    const syncPatch = applyTranslationPatches({
      config: syncConfig,
      patches: [
        {
          id: syncCandidate.id,
          fingerprint: syncCandidate.fingerprint,
          translation: { kind: "singular", value: "Neu" },
        },
      ],
    });
    const asyncPatch = await applyTranslationPatchesAsync({
      config: asyncConfig,
      patches: [
        {
          id: asyncCandidate.id,
          fingerprint: asyncCandidate.fingerprint,
          translation: { kind: "singular", value: "Neu" },
        },
      ],
    });
    expect(asyncPatch).toStrictEqual(syncPatch);
    expect(await readFile(asyncCatalogPath, "utf8")).toBe(await readFile(syncCatalogPath, "utf8"));
  });

  it("keeps async errors equivalent to sync errors", async () => {
    const rootDir = await createTempDir();
    const config = {
      rootDir,
      locales: ["en", "de"],
      sourceLocale: "en",
      catalogs: [{ path: "locales/{locale}/messages", include: ["src"] }],
    };
    const missingPath = path.join(rootDir, "locales", "de", "messages.po");
    let syncError: unknown;
    try {
      compileCatalogArtifact(config, missingPath);
    } catch (error) {
      syncError = error;
    }

    await expect(compileCatalogArtifactAsync(config, missingPath)).rejects.toMatchObject({
      message: (syncError as Error).message,
    });
  });

  it("rejects an already-aborted catalog task before entering native code", async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      compileCatalogArtifactAsync(
        { rootDir: ".", locales: ["en"], sourceLocale: "en", catalogs: [] },
        "fixture.po",
        { signal: controller.signal },
      ),
    ).rejects.toMatchObject({ name: "AbortError" });
  });

  it("retries a selected catalog follower after the leader's selected IDs fail", async () => {
    let rejectLeader: ((error: Error) => void) | undefined;
    const leaderGate = new Promise<never>((_resolve, reject) => {
      rejectLeader = reject;
    });
    const selections: string[][] = [];
    const bindings = {
      getNativeInfo: () => ({ palamedesVersion: "fixture", ferrocatVersion: "0.1.0" }),
      compileCatalogArtifactSelectedAsync(request: { compiledIds: string[] }) {
        selections.push([...request.compiledIds]);
        if (request.compiledIds[0] === "broken") {
          return leaderGate;
        }
        return Promise.resolve({
          messages: { working: "compiled" },
          watchFiles: [],
          missing: [],
          diagnostics: [],
        });
      },
    };

    vi.resetModules();
    vi.doMock("./native-loader", async () => {
      const nativeLoader = await vi.importActual<typeof NativeLoaderModule>("./native-loader");
      return {
        ...nativeLoader,
        loadNativeBindings: () =>
          nativeLoader.loadNativeBindings({
            packageDir: "/fixture/core-node",
            nativePackageName: "fixture-native",
            require(specifier) {
              return specifier.endsWith("package.json") ? { version: "fixture" } : bindings;
            },
          }),
      };
    });

    try {
      const { compileCatalogArtifactSelectedAsync: compileSelected } = await import("./index");
      const config = { rootDir: ".", locales: ["en"], sourceLocale: "en", catalogs: [] };
      const leader = compileSelected(config, "fixture.po", ["broken"]);
      const follower = compileSelected(config, "fixture.po", ["working"]);

      await Promise.resolve();
      expect(selections).toStrictEqual([["broken"]]);
      rejectLeader?.(new Error("leader selection failed"));

      await expect(leader).rejects.toThrow("leader selection failed");
      await expect(follower).resolves.toMatchObject({ messages: { working: "compiled" } });
      expect(selections).toStrictEqual([["broken"], ["working"]]);
    } finally {
      vi.doUnmock("./native-loader");
      vi.resetModules();
    }
  });

  it("does not share a selected catalog leader's cancellation with its follower", async () => {
    const selections: string[][] = [];
    const bindings = {
      getNativeInfo: () => ({ palamedesVersion: "fixture", ferrocatVersion: "0.1.0" }),
      compileCatalogArtifactSelectedAsync(
        request: { compiledIds: string[] },
        signal?: AbortSignal,
      ) {
        selections.push([...request.compiledIds]);
        if (request.compiledIds[0] === "cancelled") {
          return new Promise<never>((_resolve, reject) => {
            if (signal) {
              signal.onabort = () => reject(new Error("AbortError"));
            }
          });
        }
        return Promise.resolve({
          messages: { working: "compiled" },
          watchFiles: [],
          missing: [],
          diagnostics: [],
        });
      },
    };

    vi.resetModules();
    vi.doMock("./native-loader", async () => {
      const nativeLoader = await vi.importActual<typeof NativeLoaderModule>("./native-loader");
      return {
        ...nativeLoader,
        loadNativeBindings: () =>
          nativeLoader.loadNativeBindings({
            packageDir: "/fixture/core-node",
            nativePackageName: "fixture-native",
            require(specifier) {
              return specifier.endsWith("package.json") ? { version: "fixture" } : bindings;
            },
          }),
      };
    });

    try {
      const { compileCatalogArtifactSelectedAsync: compileSelected } = await import("./index");
      const config = { rootDir: ".", locales: ["en"], sourceLocale: "en", catalogs: [] };
      const controller = new AbortController();
      const leader = compileSelected(config, "fixture.po", ["cancelled"], {
        signal: controller.signal,
      });
      const follower = compileSelected(config, "fixture.po", ["working"]);

      await Promise.resolve();
      expect(selections).toStrictEqual([["cancelled"]]);
      controller.abort();

      await expect(leader).rejects.toBe(controller.signal.reason);
      await expect(follower).resolves.toMatchObject({ messages: { working: "compiled" } });
      expect(selections).toStrictEqual([["cancelled"], ["working"]]);
    } finally {
      vi.doUnmock("./native-loader");
      vi.resetModules();
    }
  });

  it("cancels a queued catalog task through the guarded async wrapper", async () => {
    let receivedSignal: AbortSignal | undefined;
    let queued = false;
    const bindings = {
      getNativeInfo: () => ({ palamedesVersion: "fixture", ferrocatVersion: "0.1.0" }),
      compileCatalogArtifactAsync(_request: unknown, signal?: AbortSignal) {
        queued = true;
        receivedSignal = signal;
        return new Promise<never>((_resolve, reject) => {
          if (signal) {
            signal.onabort = () => {
              const error = new Error("AbortError");
              reject(error);
            };
          }
        });
      },
    };

    vi.resetModules();
    vi.doMock("./native-loader", async () => {
      const nativeLoader = await vi.importActual<typeof NativeLoaderModule>("./native-loader");
      return {
        ...nativeLoader,
        loadNativeBindings: () =>
          nativeLoader.loadNativeBindings({
            packageDir: "/fixture/core-node",
            nativePackageName: "fixture-native",
            require(specifier) {
              return specifier.endsWith("package.json") ? { version: "fixture" } : bindings;
            },
          }),
      };
    });

    try {
      const { compileCatalogArtifactAsync: compileQueuedCatalogArtifact } = await import("./index");
      const controller = new AbortController();
      const task = compileQueuedCatalogArtifact(
        { rootDir: ".", locales: ["en"], sourceLocale: "en", catalogs: [] },
        "fixture.po",
        { signal: controller.signal },
      );

      expect(queued).toBe(true);
      controller.abort();

      await expect(task).rejects.toBe(controller.signal.reason);
      expect(receivedSignal).toBe(controller.signal);
    } finally {
      vi.doUnmock("./native-loader");
      vi.resetModules();
    }
  });

  it("keeps the event loop responsive while catalog compilation runs off-thread", async () => {
    const rootDir = await createTempDir();
    const sourceCatalogDir = path.join(rootDir, "locales", "en");
    const catalogDir = path.join(rootDir, "locales", "de");
    await mkdir(sourceCatalogDir, { recursive: true });
    await mkdir(catalogDir, { recursive: true });
    await writeFile(
      path.join(sourceCatalogDir, "messages.po"),
      `msgid ""
msgstr ""
"Language: en\\n"

msgid "Hello"
msgstr "Hello"
`,
    );
    await writeFile(
      path.join(catalogDir, "messages.po"),
      `msgid ""
msgstr ""
"Language: de\\n"

msgid "Hello"
msgstr "Hallo"
`,
    );
    const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
    const addonPath = await testSupportAddonPath(repoRoot);
    const childPath = path.join(repoRoot, "packages/core-node/scripts/async-event-loop-child.mjs");

    await expect(
      execFileAsync(process.execPath, [childPath, addonPath, rootDir], { timeout: 10_000 }),
    ).resolves.toMatchObject({ stderr: "" });

    await expect(
      execFileAsync(process.execPath, [childPath, addonPath, rootDir, "--blocking-control"], {
        timeout: 10_000,
      }),
    ).rejects.toMatchObject({
      stderr: expect.stringContaining("timer ticks during native catalog work"),
    });
  });

  it("cancels catalog work that is still queued in the native worker pool", async () => {
    const rootDir = await createTempDir();
    const sourceCatalogDir = path.join(rootDir, "locales", "en");
    const catalogDir = path.join(rootDir, "locales", "de");
    await mkdir(sourceCatalogDir, { recursive: true });
    await mkdir(catalogDir, { recursive: true });
    await writeFile(
      path.join(sourceCatalogDir, "messages.po"),
      `msgid ""
msgstr ""
"Language: en\\n"

msgid "Hello"
msgstr "Hello"
`,
    );
    await writeFile(
      path.join(catalogDir, "messages.po"),
      `msgid ""
msgstr ""
"Language: de\\n"

msgid "Hello"
msgstr "Hallo"
`,
    );
    const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
    const addonPath = await testSupportAddonPath(repoRoot);
    const childPath = path.join(repoRoot, "packages/core-node/scripts/abort-async-task-child.mjs");

    await expect(
      execFileAsync(process.execPath, [childPath, addonPath, rootDir], {
        env: { ...process.env, UV_THREADPOOL_SIZE: "1" },
        timeout: 10_000,
      }),
    ).resolves.toMatchObject({ stderr: "" });
  });

  it("performs deletion-aware three-way catalog merges across the NAPI boundary", async () => {
    const catalog = (entries: string) => `msgid ""
msgstr ""
"Language: de\\n"

${entries}`;
    const ancestor = catalog(`msgid "Removed"
msgstr "Alt"
`);
    const ours = catalog(`msgid "New ours"
msgstr "Unser"
`);
    const theirs = catalog(`msgid "New theirs"
msgstr "Ihr"
`);
    const merged = mergeCatalogsThreeWay({
      ancestor: { content: ancestor, label: "base" },
      ours: { content: ours, label: "ours" },
      theirs: { content: theirs, label: "theirs" },
      format: "po",
      sourceLocale: "en",
      locale: "de",
    });

    expect(merged.content).not.toContain('msgid "Removed"');
    expect(merged.content).toContain('msgid "New ours"');
    expect(merged.content).toContain('msgid "New theirs"');

    const rootDir = await createTempDir();
    const ancestorPath = path.join(rootDir, "ancestor.po");
    const oursPath = path.join(rootDir, "ours.po");
    const theirsPath = path.join(rootDir, "theirs.po");
    const outputPath = path.join(rootDir, "merged.po");
    await Promise.all([
      writeFile(ancestorPath, ancestor),
      writeFile(oursPath, ours),
      writeFile(theirsPath, theirs),
    ]);

    const fileResult = mergeCatalogFilesThreeWay({
      ancestorPath,
      oursPath,
      theirsPath,
      outputPath,
      sourceLocale: "en",
      locale: "de",
    });

    expect(fileResult.format).toBe("po");
    expect(await readFile(outputPath, "utf8")).toBe(merged.content);
  });

  it.each(["po", "fcl"] as const)(
    "inspects %s machine claims read-only through an extraction round trip",
    async (format) => {
      const rootDir = await createTempDir();
      const sourcePath = path.join(rootDir, "messages.ts");
      const targetPath = path.join(rootDir, `de.${format}`);
      const plural = "{count, plural, one {# file} other {# files}}";
      await writeFile(
        sourcePath,
        `import { t } from "@palamedes/core/macro";
export function messages() { return [
  t({ message: "Hello", context: "home" }),
  t({ message: "Plain" }),
  t({ message: ${JSON.stringify(plural)} }),
]; }`,
      );
      const extracted = extractCatalogMessagesFromFiles({
        rootDir,
        files: [sourcePath],
        maxThreads: 1,
      });
      const config = {
        rootDir,
        locales: ["en", "de"],
        sourceLocale: "en",
        catalogs: [{ path: "{locale}", include: ["."], format }],
      };
      const update = (locale: string) =>
        updateCatalogFile({
          targetPath: path.join(rootDir, `${locale}.${format}`),
          locale,
          sourceLocale: "en",
          format,
          clean: false,
          messages: extracted.messages,
        });
      update("en");
      update("de");
      const listed = listTranslationCandidates({ config });
      expect(listed.candidates).toHaveLength(3);
      const patches = listed.candidates
        .filter((candidate) => candidate.id.message !== "Plain")
        .map((candidate) => ({
          id: candidate.id,
          fingerprint: candidate.fingerprint,
          translation:
            candidate.source.kind === "plural"
              ? { ...candidate.source, values: { one: "# Datei", other: "# Dateien" } }
              : { kind: "singular" as const, value: "Hallo" },
          machine: { ai: { model: "fixture/model", confidence: 0.95 } },
        }));
      expect(applyTranslationPatches({ config, patches }).diagnostics).toStrictEqual([]);
      const current = inspectCatalogMachineTranslations(config);
      expect(current.catalogs).toHaveLength(1);
      expect(current.catalogs[0]).toMatchObject({ current: 2, stale: 0, absent: 1, invalid: 0 });
      const nativeWritten = await readFile(targetPath, "utf8");
      expect(nativeWritten).toContain("fixture/model");
      const edited = nativeWritten
        .replace("Hallo", "Hallo edited")
        .replaceAll("# Datei", "# Dokument");
      await writeFile(targetPath, edited);
      const stale = inspectCatalogMachineTranslations(config, { locales: ["de", "de"] });
      expect(stale.catalogs[0]).toMatchObject({ current: 0, stale: 2, absent: 1, invalid: 0 });
      expect(stale.catalogs[0]?.details).toEqual(
        expect.arrayContaining([
          { message: "Hello", context: "home", status: "stale" },
          { message: "Plain", status: "absent" },
          { message: plural, status: "stale" },
        ]),
      );
      expect(await inspectCatalogMachineTranslationsAsync(config)).toStrictEqual(stale);
      expect(
        await inspectCatalogMachineTranslationsAsync(
          config,
          {},
          {
            signal: new AbortController().signal,
          },
        ),
      ).toStrictEqual(stale);
      expect(await readFile(targetPath, "utf8")).toBe(edited);
      update("de");
      expect(inspectCatalogMachineTranslations(config).catalogs[0]).toMatchObject({
        current: 0,
        stale: 0,
        absent: 3,
        invalid: 0,
      });
      const cleaned = await readFile(targetPath, "utf8");
      expect(cleaned).toContain("Hallo edited");
      expect(cleaned).not.toContain("fixture/model");
      expect(() => inspectCatalogMachineTranslations(config, { locales: ["fr"] })).toThrow(
        /locale/iu,
      );
      await expect(
        inspectCatalogMachineTranslationsAsync(config, { locales: ["fr"] }),
      ).rejects.toThrow(/locale/iu);
      const controller = new AbortController();
      controller.abort();
      await expect(
        inspectCatalogMachineTranslationsAsync(config, {}, { signal: controller.signal }),
      ).rejects.toThrow(/abort/iu);
    },
  );

  it("enumerates and atomically applies typed translation patches", async () => {
    const rootDir = await createTempDir();
    const catalogDir = path.join(rootDir, "locales", "de");
    const targetPath = path.join(catalogDir, "messages.po");
    await mkdir(catalogDir, { recursive: true });
    await writeFile(
      targetPath,
      `msgid ""
msgstr ""
"Language: de\\n"

#. Home greeting
#: src/home.tsx#HomePage
msgid "Hello"
msgstr ""

msgid "{count, plural, one {# file} other {# files}}"
msgstr ""
`,
    );
    const config = {
      rootDir,
      locales: ["en", "de"],
      sourceLocale: "en",
      catalogs: [{ path: "locales/{locale}/messages", include: ["src"] }],
    };
    const listed = listTranslationCandidates({ config });
    const hello = listed.candidates.find((candidate) => candidate.id.message === "Hello");
    const plural = listed.candidates.find((candidate) => candidate.source.kind === "plural");

    expect(listed.diagnostics).toStrictEqual([]);
    expect(hello).toMatchObject({
      source: { kind: "singular", value: "Hello" },
      review: { translated: false, fuzzy: false, obsolete: false },
      origins: [{ file: "src/home.tsx", scope: "HomePage" }],
    });
    expect(plural?.source).toMatchObject({
      kind: "plural",
      variable: "count",
      values: { one: "# file", other: "# files" },
    });
    if (!hello || !plural || plural.source.kind !== "plural") {
      throw new Error("Expected singular and plural translation candidates");
    }

    const applied = applyTranslationPatches({
      config,
      patches: [
        {
          id: hello.id,
          fingerprint: hello.fingerprint,
          translation: { kind: "singular", value: "Hallo" },
        },
        {
          id: plural.id,
          fingerprint: plural.fingerprint,
          translation: {
            ...plural.source,
            values: { one: "# Datei", other: "# Dateien" },
          },
        },
      ],
    });

    expect(applied).toMatchObject({
      updated: true,
      stats: { requested: 2, applied: 2, catalogsUpdated: 1 },
      outcomes: [{ status: "applied" }, { status: "applied" }],
      diagnostics: [],
    });
    const output = await readFile(targetPath, "utf8");
    expect(output).toContain('msgstr "Hallo"');
    expect(output).toContain("{count, plural, one {# Datei} other {# Dateien}}");
  });

  it("shares patch and audit compatibility diagnostics across sync and async writeback", async () => {
    const rootDir = await createTempDir();
    const targetPath = path.join(rootDir, "ru.po");
    const pluralSource = "{count, plural, one {# file} other {# files}}";
    const pluralTarget =
      "{count, plural, one {# файл} few {# файла} many {# файлов} other {# файла}}";
    const catalog = (locale: string, greeting: string, pluralTranslation: string) =>
      `msgid ""\nmsgstr ""\n"Language: ${locale}\\n"\n\nmsgid "Hello {name}"\nmsgstr ${JSON.stringify(greeting)}\n\nmsgid ${JSON.stringify(pluralSource)}\nmsgstr ${JSON.stringify(pluralTranslation)}\n`;
    const before = catalog("ru", "", "");
    await writeFile(targetPath, before);
    await writeFile(path.join(rootDir, "en.po"), catalog("en", "Hello {name}", pluralSource));
    const config = {
      rootDir,
      locales: ["en", "ru"],
      sourceLocale: "en",
      catalogs: [{ path: "{locale}", include: ["src"] }],
    };
    const listed = listTranslationCandidates({ config });
    const hello = listed.candidates.find((candidate) => candidate.id.message === "Hello {name}");
    const plural = listed.candidates.find((candidate) => candidate.source.kind === "plural");
    if (!hello || !plural || plural.source.kind !== "plural") {
      throw new Error("Expected greeting and plural candidates");
    }
    const patches = [
      {
        id: hello.id,
        fingerprint: hello.fingerprint,
        translation: { kind: "singular" as const, value: "Hallo" },
      },
      {
        id: plural.id,
        fingerprint: plural.fingerprint,
        translation: {
          ...plural.source,
          values: { one: "# файл", few: "# файла", many: "# файлов", other: "# файла" },
        },
      },
    ];
    const rejected = applyTranslationPatches({ config, patches });
    expect(await applyTranslationPatchesAsync({ config, patches })).toStrictEqual(rejected);
    expect(rejected).toMatchObject({
      updated: false,
      stats: { applied: 0 },
      diagnostics: [{ code: "icu.missing_argument", id: hello.id }],
      outcomes: [{ status: "rejected" }, { status: "notApplied" }],
    });
    expect(await readFile(targetPath, "utf8")).toBe(before);
    await writeFile(targetPath, catalog("ru", "Hallo", pluralTarget));
    const audit = auditCatalogs(config);
    expect(audit.diagnostics.map(({ code, message }) => ({ code, message }))).toStrictEqual(
      rejected.diagnostics.map(({ code, message }) => ({ code, message })),
    );
    await writeFile(targetPath, before);
    patches[0].translation = { kind: "singular", value: "Привет {name}" };
    expect(await applyTranslationPatchesAsync({ config, patches })).toMatchObject({
      updated: true,
      stats: { applied: 2 },
      diagnostics: [],
    });
    expect(auditCatalogs(config).diagnostics).toStrictEqual([]);
  });

  it("shares optional target-text warnings between preflight and read-only PO/FCL audit", async () => {
    for (const format of ["po", "fcl"] as const) {
      const rootDir = await createTempDir();
      const source = "{n, plural, one {One} other {Many}}";
      const documented = "{n, plural, other {'#@ lock': abc}}";
      const plain = "{n, plural, other {Save}}";
      const messages = ["Save", source, documented, plain].map((message) => ({
        message,
        context: "button",
        extractedComments: [],
        origins: [],
      }));
      for (const locale of ["en", "de"]) {
        updateCatalogFile({
          targetPath: path.join(rootDir, `${locale}.${format}`),
          locale,
          sourceLocale: "en",
          format,
          clean: false,
          messages,
        });
      }
      const config = {
        rootDir,
        sourceLocale: "en",
        locales: ["en", "de"],
        catalogs: [{ path: "{locale}", format, include: ["src"] }],
      };
      const candidates = listTranslationCandidates({ config }).candidates;
      const singular = candidates.find((candidate) => candidate.id.message === "Save");
      const plural = candidates.find((candidate) => candidate.id.message === source);
      const documentedCandidate = candidates.find(
        (candidate) => candidate.id.message === documented,
      );
      const plainCandidate = candidates.find((candidate) => candidate.id.message === plain);
      if (
        !singular ||
        !plural ||
        !documentedCandidate ||
        !plainCandidate ||
        plural.source.kind !== "plural"
      )
        throw new Error("Expected both candidates");
      const patches = [
        {
          id: singular.id,
          fingerprint: singular.fingerprint,
          translation: { kind: "singular" as const, value: " Épargner '#@ lock: abc'" },
        },
        {
          id: plural.id,
          fingerprint: plural.fingerprint,
          translation: { ...plural.source, values: { one: "Un", other: "'#@ ai: model'" } },
        },
        {
          id: documentedCandidate.id,
          fingerprint: documentedCandidate.fingerprint,
          translation: { kind: "singular" as const, value: "{n, plural, other {'#'@ lock: abc}}" },
        },
        {
          id: plainCandidate.id,
          fingerprint: plainCandidate.fingerprint,
          translation: { kind: "singular" as const, value: "{n, plural, other {'#@ lock': abc}}" },
        },
      ];
      const targetPath = path.join(rootDir, `de.${format}`);
      const before = await readFile(targetPath, "utf8");
      expect(checkTranslationTargets({ targets: patches })).toStrictEqual([]);
      const targetText = { boundaryWhitespace: true, metadataLeakage: true };
      const results = checkTranslationTargets({ targets: patches, checks: targetText });
      expect(results.map(({ id }) => id)).toStrictEqual([
        singular.id,
        plural.id,
        plainCandidate.id,
      ]);
      const warnings = results.flatMap((review) =>
        review.diagnostics.map((diagnostic) => ({
          ...diagnostic,
          id: review.id,
          target: review.target,
        })),
      );
      expect(warnings.map(({ code }) => code)).toStrictEqual([
        "target.boundary_whitespace",
        "target.metadata_leakage",
        "target.metadata_leakage",
        "target.metadata_leakage",
      ]);
      expect(warnings[0]).toMatchObject({
        severity: "warning",
        id: singular.id,
        target: patches[0].translation.value,
      });
      for (const warning of warnings.filter(({ code }) => code === "target.metadata_leakage")) {
        expect(
          Buffer.from(warning.target)
            .subarray(warning.span.start, warning.span.end)
            .toString()
            .replaceAll("'", ""),
        ).toMatch(/^#@ (lock|ai):$/u);
      }
      expect(await readFile(targetPath, "utf8")).toBe(before);
      // Warnings are advisory. The existing patch API remains the explicit write boundary.
      expect(applyTranslationPatches({ config, patches })).toMatchObject({
        updated: true,
        stats: { applied: 4 },
        diagnostics: [],
      });
      const written = await readFile(targetPath, "utf8");
      expect(auditCatalogs(config).diagnostics).toStrictEqual([]);
      const audited = auditCatalogs(config, { checks: { targetText } });
      expect(audited.summary).toMatchObject({ warnings: 4, errors: 0 });
      expect(audited.diagnostics.map(({ code, span }) => ({ code, span }))).toStrictEqual(
        warnings.map(({ code, span }) => ({ code, span })),
      );
      expect(
        audited.diagnostics.every(
          ({ locale, sourceKey }) => locale === "de" && sourceKey?.context === "button",
        ),
      ).toBe(true);
      expect(await readFile(targetPath, "utf8")).toBe(written);
    }
  });

  it("keeps literal metadata exemptions source-aware and returns original Unicode byte spans", () => {
    const malformed = {
      id: { catalog: "{locale}", locale: "de", message: "Save" },
      translation: {
        kind: "plural" as const,
        variable: "n",
        pluralKind: "cardinal" as const,
        offset: 0,
        values: { other: "{broken" },
      },
    };
    expect(() =>
      checkTranslationTargets({ targets: [malformed], checks: { metadataLeakage: true } }),
    ).toThrow(/Expected ICU selector/u);
    expect(checkTranslationTargets({ targets: [malformed] })).toStrictEqual([]);
    expect(
      checkTranslationTargets({
        targets: [{ ...malformed, translation: { kind: "singular", value: " {broken" } }],
        checks: { boundaryWhitespace: true },
      }),
    ).toStrictEqual([]);
    const id = { catalog: "{locale}", locale: "fr", message: "Use #@ lock: abc", context: "help" };
    const target = "Été '#@ lock: def' puis #@ ai: model";
    const results = checkTranslationTargets({
      targets: [{ id, translation: { kind: "singular", value: target } }],
      checks: { metadataLeakage: true },
    });
    expect(results).toHaveLength(1);
    const warnings = results.flatMap((review) =>
      review.diagnostics.map((diagnostic) => ({
        ...diagnostic,
        id: review.id,
        target: review.target,
      })),
    );
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatchObject({
      severity: "warning",
      code: "target.metadata_leakage",
      id,
      target,
    });
    const span = warnings[0].span;
    expect(Buffer.from(target).subarray(span.start, span.end).toString()).toBe("#@ ai:");
    expect(span.start).toBe(Buffer.byteLength("Été '#@ lock: def' puis "));
    expect(
      checkTranslationTargets({
        targets: [
          {
            id: { ...id, message: "Save" },
            translation: { kind: "singular", value: "<b> Enregistrer </b> !" },
          },
        ],
        checks: { boundaryWhitespace: true },
      }),
    ).toStrictEqual([]);
  });

  it("stores proposed payload and identity once when a pasted catalog produces many warnings", () => {
    const id = { catalog: "{locale}", locale: "de", message: "Source sentence. ".repeat(500) };
    const check = (count: number) => {
      const target = Array.from({ length: count }, (_, index) => `#@ lock: pasted-${index}`).join(
        "\n",
      );
      const results = checkTranslationTargets({
        targets: [{ id, translation: { kind: "singular", value: target } }],
        checks: { metadataLeakage: true },
      });
      expect(results).toHaveLength(1);
      expect(results[0].id).toStrictEqual(id);
      expect(results[0].target).toBe(target);
      expect(results[0].diagnostics).toHaveLength(count);
      expect(
        results[0].diagnostics.every(
          (diagnostic) => !Object.hasOwn(diagnostic, "target") && !Object.hasOwn(diagnostic, "id"),
        ),
      ).toBe(true);
      const json = JSON.stringify(results);
      expect(json.match(/"target":/gu)).toHaveLength(1);
      expect(json.match(/"id":/gu)).toHaveLength(1);
      return Buffer.byteLength(json);
    };
    const thousandBytes = check(1000);
    expect(check(2000)).toBeLessThan(thousandBytes * 2.2);
  });

  it("serializes skipped fresh target catalogs while excluding an explicit source locale", async () => {
    const rootDir = await createTempDir();
    const targetPath = path.join(rootDir, "locales", "de", "messages.po");
    await mkdir(path.dirname(targetPath), { recursive: true });
    await writeFile(
      targetPath,
      `msgid ""
msgstr ""
"Language: de\\n"

msgid "Hello"
msgstr ""
`,
    );
    const config = {
      rootDir,
      locales: ["en", "de", "fr"],
      sourceLocale: "en",
      catalogs: [{ path: "locales/{locale}/messages", include: ["src"] }],
    };
    const missingCatalogPath = `${rootDir}${path.sep}locales/fr/messages.po`;

    const defaultResult = listTranslationCandidates({ config });
    expect(defaultResult.candidates).toHaveLength(1);
    expect(
      defaultResult.diagnostics.map((diagnostic) => ({
        ...diagnostic,
        catalogPath: diagnostic.catalogPath?.replaceAll("\\", "/"),
      })),
    ).toStrictEqual([
      {
        code: "translation.missing_catalog",
        message:
          `Translation catalog for locale \`fr\` is missing at \`${rootDir}${path.sep}locales/fr/messages.po\`. ` +
          "Run `pmds extract` to create it before requesting this locale explicitly.",
        locale: "fr",
        catalogPath: path.join(rootDir, "locales", "fr", "messages.po").replaceAll("\\", "/"),
      },
    ]);

    const sourceResult = listTranslationCandidates({ config, locales: ["en"] });
    expect(sourceResult).toStrictEqual({ candidates: [], diagnostics: [] });
  });

  it("exposes a partial report on a later native catalog write failure", async () => {
    const rootDir = await createTempDir();
    const firstPath = path.join(rootDir, "first", "de.po");
    const secondPath = path.join(rootDir, "second", "de.po");
    const config = {
      rootDir,
      locales: ["en", "de"],
      sourceLocale: "en",
      catalogs: [
        { path: "first/{locale}", include: ["src"] },
        { path: "second/{locale}", include: ["src"] },
      ],
    };
    const catalog = `msgid ""
msgstr ""
"Language: de\\n"

msgid "Hello"
msgstr ""
`;
    await mkdir(path.dirname(firstPath), { recursive: true });
    await mkdir(path.dirname(secondPath), { recursive: true });
    await Promise.all([writeFile(firstPath, catalog), writeFile(secondPath, catalog)]);

    const addon = await loadTestSupportAddon();
    expect(await loadTestSupportAddon()).toBe(addon);
    const listed = addon.listTranslationCandidates({ config, locales: ["de"], maxOrigins: 8 });
    const first = listed.candidates.find((candidate) => candidate.id.catalog === "first/{locale}");
    const second = listed.candidates.find(
      (candidate) => candidate.id.catalog === "second/{locale}",
    );
    if (!first || !second) {
      throw new Error("Expected candidates from both catalogs");
    }
    const request: GeneratedTranslationPatchRequest = {
      config,
      patches: [
        {
          id: first.id,
          fingerprint: first.fingerprint,
          translation: { kind: "Singular", value: "Hallo" },
        },
        {
          id: second.id,
          fingerprint: second.fingerprint,
          translation: { kind: "Singular", value: "Servus" },
        },
      ],
    };

    let thrown: unknown;
    try {
      addon.applyTranslationPatchesWithInjectedWriteFailure(request, secondPath);
      throw new Error("Expected the injected replacement failure");
    } catch (error) {
      thrown = error;
    }
    const error = thrown as Error & {
      code?: unknown;
      cause?: Error & { code?: unknown };
      report?: GeneratedTranslationPatchResult;
    };

    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe(
      "Failed to replace a translation catalog; completed per-file outcomes are available in error.report.",
    );
    expect(error.code).toBe("ERR_PALAMEDES_TRANSLATION_PATCH_WRITE");
    expect(error.cause).toBeInstanceOf(Error);
    expect(error.cause?.code).toBe("ERR_PALAMEDES_CATALOG_WRITE");
    expect(error.cause?.message).toContain("injected catalog replacement failure");
    expect(error.report).toMatchObject({
      updated: true,
      stats: { requested: 2, applied: 1, catalogsUpdated: 1 },
      outcomes: [
        { id: first.id, status: "Applied" },
        { id: second.id, status: "NotApplied" },
      ],
      diagnostics: [],
    });
    await expect(readFile(firstPath, "utf8")).resolves.toContain('msgstr "Hallo"');
    await expect(readFile(secondPath, "utf8")).resolves.toBe(catalog);

    await Promise.all([writeFile(firstPath, catalog), writeFile(secondPath, catalog)]);
    await expect(
      addon.applyTranslationPatchesWithInjectedWriteFailureAsync(request, secondPath),
    ).rejects.toMatchObject({
      code: "ERR_PALAMEDES_TRANSLATION_PATCH_WRITE",
      cause: expect.objectContaining({ code: "ERR_PALAMEDES_CATALOG_WRITE" }),
      report: expect.objectContaining({
        updated: true,
        stats: expect.objectContaining({ requested: 2, applied: 1, catalogsUpdated: 1 }),
        outcomes: [
          expect.objectContaining({ id: first.id, status: "Applied" }),
          expect.objectContaining({ id: second.id, status: "NotApplied" }),
        ],
      }),
    });
  });

  it("surfaces a native panic as a catchable JavaScript error", async () => {
    const addon = await loadTestSupportAddon();

    expect(() => addon.panicForTestSupport()).toThrowError(/Palamedes test-support panic/u);
  });

  it("patches candidates listed with truncated origins using a stable fingerprint", async () => {
    const rootDir = await createTempDir();
    const catalogDir = path.join(rootDir, "locales", "de");
    const targetPath = path.join(catalogDir, "messages.po");
    const canonicalOrigins = Array.from(
      { length: 10 },
      (_, index) => `#: src/origin-${index + 1}.tsx#Origin${index + 1}`,
    ).join("\n");
    const origins = `${Array.from(
      { length: 10 },
      (_, index) => `#: src/origin-${10 - index}.tsx#Origin${10 - index}`,
    ).join("\n")}\n#: src/origin-1.tsx#Origin1`;
    await mkdir(catalogDir, { recursive: true });
    const catalog = `msgid ""
msgstr ""
"Language: de\\n"

${origins}
msgid "Hello"
msgstr ""
`;
    await writeFile(targetPath, catalog);
    const config = {
      rootDir,
      locales: ["en", "de"],
      sourceLocale: "en",
      catalogs: [{ path: "locales/{locale}/messages", include: ["src"] }],
    };

    const twoOrigins = listTranslationCandidates({ config, maxOrigins: 2 });
    const sixOrigins = listTranslationCandidates({ config, maxOrigins: 6 });
    const limited = twoOrigins.candidates.find((candidate) => candidate.id.message === "Hello");
    const expanded = sixOrigins.candidates.find((candidate) => candidate.id.message === "Hello");

    expect(limited?.origins).toHaveLength(2);
    expect(expanded?.origins).toHaveLength(6);
    expect(limited?.fingerprint).toBe(expanded?.fingerprint);
    await writeFile(targetPath, catalog.replace(origins, canonicalOrigins));
    const rewritten = listTranslationCandidates({ config, maxOrigins: 2 }).candidates.find(
      (candidate) => candidate.id.message === "Hello",
    );
    expect(rewritten?.origins).toStrictEqual(limited?.origins);
    expect(rewritten?.fingerprint).toBe(limited?.fingerprint);
    if (!limited) {
      throw new Error("Expected candidate listed with truncated origins");
    }

    const applied = applyTranslationPatches({
      config,
      patches: [
        {
          id: limited.id,
          fingerprint: limited.fingerprint,
          translation: { kind: "singular", value: "Hallo" },
        },
      ],
    });

    expect(applied).toMatchObject({
      updated: true,
      stats: { requested: 1, applied: 1, catalogsUpdated: 1 },
      outcomes: [{ status: "applied" }],
      diagnostics: [],
    });
  });

  it("maps native transform results into JavaScript strings and source maps", () => {
    const source = `import { t } from "@palamedes/core/macro";
function message(name) {
  return t\`Hello \${name}\`;
}
`;
    const result = transformMacrosNative(source, "sample.ts");

    expect(result.hasChanged).toBe(true);
    expect(result.code).toContain('getI18n()._("');
    expect(result.compiledIds).toHaveLength(1);
    const map = normalizeSourceMap(result.map);
    expect(map).toMatchObject({
      version: 3,
      sources: ["sample.ts"],
      sourcesContent: [source],
    });
    expect(map.mappings).not.toBe("");
  });

  it("adds authored source text only when includeSourceMetadata is true", () => {
    const source = `import { t } from "@palamedes/core/macro";
export function greeting() {
  return t\`Hello world\`;
}
`;

    expect(transformMacrosNative(source, "sample.ts").code).not.toContain("Hello world");
    expect(
      transformMacrosNative(source, "sample.ts", { includeSourceMetadata: true }).code,
    ).toContain('message: "Hello world"');
  });

  it("executes transformed Trans through the compiled import when an authored local shadows it", () => {
    const source = `import { Trans as MacroTrans } from "@palamedes/react/macro";
import { Trans } from "@palamedes/react/compiled";
function Example() {
  const Trans = () => "authored-shadow"
  return <MacroTrans>Hello</MacroTrans>
}`;
    const result = transformMacrosNative(source, "sample.tsx");

    expect(result.code).toContain(
      'import { Trans as __palamedesTrans } from "@palamedes/react/compiled";',
    );
    expect(result.code).toContain("return <__palamedesTrans id=");

    const executable = result.code
      .replace(
        'import { Trans as __palamedesTrans } from "@palamedes/react/compiled";',
        'const __palamedesTrans = () => "compiled-component";',
      )
      .replace(
        'import { Trans } from "@palamedes/react/compiled";',
        'const Trans = () => "top-level-import";',
      )
      .replace(/return <__palamedesTrans id="[^"]+" \/>/u, "return __palamedesTrans()");
    const context: {
      Example?: () => string;
    } = {};

    runInNewContext(executable, context);

    expect(context.Example?.()).toBe("compiled-component");
  });

  it.each(["react", "solid"] as const)(
    "analyzes and compiles MDX for the %s framework",
    (framework) => {
      const source = `---
title: Welcome
---

# Hello {name}

Read the **guide**.
`;
      const result = analyzeMdxNative(source, "guide.mdx", {
        framework,
        frontMatterFields: ["title"],
      });

      expect(result.diagnostics).toStrictEqual([]);
      expect(result.messages.map((message) => message.message)).toStrictEqual([
        "Welcome",
        "Hello {name}",
        "Read the <0>guide</0>.",
      ]);
      expect(result.messages[1]?.origin).toMatchObject({
        0: "guide.mdx",
        1: 5,
      });
      expect(result.code).toContain(
        framework === "solid"
          ? 'from "@palamedes/solid/compiled"'
          : 'from "@palamedes/react/compiled"',
      );
      expect(result.compiledIds).toHaveLength(3);
      expect(normalizeSourceMap(result.map)).toMatchObject({
        version: 3,
        sources: ["guide.mdx"],
        sourcesContent: [source],
      });
    },
  );

  it("forwards MDX extraction options across the NAPI boundary", () => {
    expect(extractMessagesNative('<Card title="Open settings" />', "guide.mdx")).toStrictEqual([]);
    expect(
      extractMessagesNative('<Card title="Open settings" />', "guide.mdx", {
        translatableAttributes: ["alt", "title"],
      }),
    ).toMatchObject([{ message: "Open settings" }]);
  });

  it("returns structured diagnostics for invalid MDX", () => {
    const result = analyzeMdxNative("# Good\n\n<Component\n", "broken.mdx");

    expect(result.code).toBeUndefined();
    expect(result.diagnostics[0]).toMatchObject({
      primary: { line: 3, column: 1 },
    });
  });

  it("compiles catalog modules across the NAPI boundary", async () => {
    const rootDir = await createTempDir();
    const enCatalog = path.join(rootDir, "locales", "en");
    const deCatalog = path.join(rootDir, "locales", "de");

    await mkdir(enCatalog, { recursive: true });
    await mkdir(deCatalog, { recursive: true });
    await writeFile(
      path.join(enCatalog, "messages.po"),
      `msgid ""
msgstr ""
"Language: en\\n"

msgid "Hello"
msgstr "Hello"

msgid "Hello {name}"
msgstr "Hello {name}"

msgid "{count, plural, one {# message} other {# messages}}"
msgstr "{count, plural, one {# message} other {# messages}}"
`,
    );
    await writeFile(
      path.join(deCatalog, "messages.po"),
      `msgid ""
msgstr ""
"Language: de\\n"

msgid "Hello"
msgstr "Hallo"

msgid "Hello {name}"
msgstr "Hallo {name}"

msgid "{count, plural, one {# message} other {# messages}}"
msgstr "{count, plural, one {# Nachricht} other {# Nachrichten}}"
`,
    );

    const result = compileCatalogModule(
      {
        rootDir,
        locales: ["en", "de"],
        sourceLocale: "en",
        catalogs: [{ path: "locales/{locale}/messages", include: ["src"] }],
      },
      path.join(deCatalog, "messages.po"),
      { locale: "de" },
    );

    expect(result.code).toContain(
      'import{defineCompiledCatalog as __palamedesDefineCompiledCatalog}from"@palamedes/core/compiled";',
    );
    expect(result.code).toContain("export const messages=");
    expect(result.code).toContain("Hallo");
    expect(result.code).toContain('(v,r)=>r.join("Hallo ",r.value(v,"name"));');
    expect(result.code).toContain('r.plural(v,"count",0,"plural",');
    expect(result.code).toContain('r.join(r.pound(p)," Nachricht")');
    expect(result.warnings).toStrictEqual([]);
    expect(result.watchFiles).toContain(path.join(deCatalog, "messages.po"));
    expect(result.locale).toBe("de");
  });

  it("rejects invalid catalog modules even when the removed opt-out is false", async () => {
    const rootDir = await createTempDir();
    const enCatalog = path.join(rootDir, "locales", "en");
    const deCatalog = path.join(rootDir, "locales", "de");

    await mkdir(enCatalog, { recursive: true });
    await mkdir(deCatalog, { recursive: true });
    await writeFile(
      path.join(enCatalog, "messages.po"),
      `msgid ""
msgstr ""
"Language: en\\n"

msgid "Broken {name"
msgstr "Broken {name"
`,
    );
    const resourcePath = path.join(deCatalog, "messages.po");
    await writeFile(
      resourcePath,
      `msgid ""
msgstr ""
"Language: de\\n"
`,
    );

    const config = {
      rootDir,
      locales: ["en", "de"],
      sourceLocale: "en",
      catalogs: [{ path: "locales/{locale}/messages", include: ["src"] }],
    };
    let syncError: unknown;
    try {
      compileCatalogModule(config, resourcePath, { locale: "de" });
    } catch (error) {
      syncError = error;
    }
    expect(syncError).toBeInstanceOf(Error);
    expect((syncError as Error).message).toContain(
      `Failed to compile catalog for locale de at ${resourcePath}`,
    );
    expect((syncError as Error).message).toContain("Locale: en");
    expect((syncError as Error).message).toContain("Source: Broken {name");

    expect(() =>
      compileCatalogModule(config, resourcePath, { locale: "de", failOnMissing: true }),
    ).toThrow(/Locale: en/);
    await expect(compileCatalogModuleAsync(config, resourcePath, { locale: "de" })).rejects.toThrow(
      /Locale: en/,
    );
  });

  it("rejects the removed failOnCompileError option with the v2 migration error", async () => {
    const config = {
      rootDir: await createTempDir(),
      locales: ["en"],
      sourceLocale: "en",
      catalogs: [{ path: "locales/{locale}/messages", include: ["src"] }],
    };
    const migration =
      "Palamedes v2 removed failOnCompileError: invalid ICU always fails compilation. Remove the option; use failOnMissing for translation completeness.";

    for (const failOnCompileError of [true, false]) {
      const options = { locale: "en", failOnCompileError } as unknown as CatalogModuleOptions;
      expect(() => compileCatalogModule(config, "messages.po", options)).toThrow(migration);
      await expect(compileCatalogModuleAsync(config, "messages.po", options)).rejects.toThrow(
        migration,
      );
    }
  });

  it("rejects removed source metadata options before native transforms", () => {
    const migration =
      "Palamedes v2 renamed keepSourceFallbacks to includeSourceMetadata: it only adds diagnostic source metadata. Rename the option; the v2 default is false.";

    expect(() =>
      transformMacrosNative("const x = 1;", "sample.ts", {
        keepSourceFallbacks: true,
      } as unknown as NativeTransformOptions),
    ).toThrow(migration);
    expect(() =>
      transformMacrosNative("const x = 1;", "sample.ts", {
        stripMessageField: true,
      } as unknown as NativeTransformOptions),
    ).toThrow(
      "Palamedes v2 removed stripMessageField: use includeSourceMetadata instead, with the inverse value. Remove the option; source metadata is already omitted by default.",
    );
    expect(() =>
      analyzeMdxNative("# Hello", "page.mdx", {
        keepSourceFallbacks: false,
      } as unknown as MdxOptions),
    ).toThrow(migration);
  });

  it("resolves the module locale from the catalog path, not the caller-supplied locale", async () => {
    const rootDir = await createTempDir();
    const enCatalog = path.join(rootDir, "locales", "en");
    const deCatalog = path.join(rootDir, "locales", "de");

    await mkdir(enCatalog, { recursive: true });
    await mkdir(deCatalog, { recursive: true });
    await writeFile(
      path.join(enCatalog, "messages.po"),
      `msgid ""
msgstr ""
"Language: en\\n"

msgid "Hello"
msgstr "Hello"
`,
    );
    await writeFile(
      path.join(deCatalog, "messages.po"),
      `msgid ""
msgstr ""
"Language: de\\n"

msgid "Hello"
msgstr ""
`,
    );

    const config = {
      rootDir,
      locales: ["en", "de"],
      sourceLocale: "en",
      catalogs: [{ path: "locales/{locale}/messages", include: ["src"] }],
    };
    const resourcePath = path.join(deCatalog, "messages.po");

    /*
     * Loaders derive the caller locale from the file basename, which is
     * "messages" in the {locale}/messages.po layout. The resolved locale
     * must win for the result and for failure messages.
     */
    const result = compileCatalogModule(config, resourcePath, { locale: "messages" });
    expect(result.locale).toBe("de");

    expect(() =>
      compileCatalogModule(config, resourcePath, { locale: "messages", failOnMissing: true }),
    ).toThrow(/locale de/);

    /*
     * A pseudo locale matching the resolved locale must bypass the
     * missing-translation gate even when the caller locale is wrong.
     */
    const pseudoConfig = { ...config, locales: ["en", "de"], pseudoLocale: "de" };
    expect(() =>
      compileCatalogModule(pseudoConfig, resourcePath, { locale: "messages", failOnMissing: true }),
    ).not.toThrow();
  });

  it("compiles fuzzy translations as missing source fallbacks", async () => {
    const rootDir = await createTempDir();
    const enCatalog = path.join(rootDir, "locales", "en");
    const deCatalog = path.join(rootDir, "locales", "de");

    await mkdir(enCatalog, { recursive: true });
    await mkdir(deCatalog, { recursive: true });
    await writeFile(
      path.join(enCatalog, "messages.po"),
      `msgid ""
msgstr ""
"Language: en\\n"

msgid "Fuzzy one"
msgstr ""
`,
    );
    await writeFile(
      path.join(deCatalog, "messages.po"),
      `msgid ""
msgstr ""
"Language: de\\n"

#, fuzzy
msgid "Fuzzy one"
msgstr "Unscharf"
`,
    );

    const config = {
      rootDir,
      locales: ["en", "de"],
      sourceLocale: "en",
      catalogs: [{ path: "locales/{locale}/messages", include: ["src"] }],
    };
    const resourcePath = path.join(deCatalog, "messages.po");
    const artifact = compileCatalogArtifact(config, resourcePath);

    expect(Object.values(artifact.messages)).toStrictEqual(["Fuzzy one"]);
    expect(artifact.missing).toMatchObject([
      { sourceKey: { message: "Fuzzy one" }, requestedLocale: "de", resolvedLocale: "en" },
    ]);
    expect(compileCatalogModule(config, resourcePath, { locale: "de" }).code).not.toContain(
      "Unscharf",
    );
    expect(() =>
      compileCatalogModule(config, resourcePath, { locale: "de", failOnMissing: true }),
    ).toThrow(/Missing 1 translation\(s\)/);
  });

  it("renders catalog modules with the same message order as artifact objects", async () => {
    const rootDir = await createTempDir();
    const enCatalog = path.join(rootDir, "locales", "en");
    const deCatalog = path.join(rootDir, "locales", "de");
    const lineSeparators = `Line${String.fromCharCode(8232)}Paragraph${String.fromCharCode(
      8233,
    )}End`;

    await mkdir(enCatalog, { recursive: true });
    await mkdir(deCatalog, { recursive: true });
    await writeFile(
      path.join(enCatalog, "messages.po"),
      `msgid ""
msgstr ""
"Language: en\\n"

msgid "zeta"
msgstr "zeta"

msgid "alpha"
msgstr "alpha"

msgid "line-separators"
msgstr "line-separators"
`,
    );
    await writeFile(
      path.join(deCatalog, "messages.po"),
      `msgid ""
msgstr ""
"Language: de\\n"

msgid "zeta"
msgstr "Z"

msgid "alpha"
msgstr "A"

msgid "line-separators"
msgstr "${lineSeparators}"
`,
    );

    const config = {
      rootDir,
      locales: ["en", "de"],
      sourceLocale: "en",
      catalogs: [{ path: "locales/{locale}/messages", include: ["src"] }],
    };
    const resourcePath = path.join(deCatalog, "messages.po");
    const artifact = compileCatalogArtifact(config, resourcePath);
    const module = compileCatalogModule(config, resourcePath, { locale: "de" });
    const messageIds = Object.keys(artifact.messages);

    expect(messageIds).toStrictEqual([...messageIds].sort());
    expect(JSON.stringify(artifact.messages)).toContain(lineSeparators);
    expect(module.code).not.toContain("\u2028");
    expect(module.code).not.toContain("\u2029");
    expect(module.code).toContain("\\u2028");
    expect(module.code).toContain("\\u2029");
    const escapeJsString = (value: string): string =>
      JSON.stringify(value)
        .replaceAll("<", "\\u003c")
        .replaceAll(">", "\\u003e")
        .replaceAll("\u2028", "\\u2028")
        .replaceAll("\u2029", "\\u2029");
    const entries = Object.entries(artifact.messages)
      .map(([id, message]) => `[${escapeJsString(id)}]:${escapeJsString(message)}`)
      .join(",");
    expect(module.code).toBe(
      `import{defineCompiledCatalog as __palamedesDefineCompiledCatalog}from"@palamedes/core/compiled";\nexport const messages=__palamedesDefineCompiledCatalog({${entries}});export default { messages };`,
    );
    const decoded = runInNewContext(
      module.code
        .replace(
          'import{defineCompiledCatalog as __palamedesDefineCompiledCatalog}from"@palamedes/core/compiled";',
          "",
        )
        .replace("export const messages=", "const messages=")
        .replace("export default { messages };", "messages;"),
      { __palamedesDefineCompiledCatalog: (value: unknown) => value },
    ) as Record<string, string>;
    expect(Object.keys(decoded)).toStrictEqual(messageIds);
    expect({ ...decoded }).toStrictEqual(artifact.messages);
  });

  it("extracts defineRoute segments, MDX slugs, audits URL slugs, and compiles a parser-free route manifest", async () => {
    const extracted = extractMessagesNative(
      `
import { defineRoute } from "@palamedes/core/routes";
export const product = defineRoute("/products/:slug");
export const compare = defineRoute("/products/compare");
`,
      "app/routes.ts",
    );
    expect(
      extracted.map(({ message, context, comment }) => ({ message, context, comment })),
    ).toStrictEqual([
      {
        message: "products",
        context: "URL Slug",
        comment: "Static route segment from /products/:slug",
      },
      {
        message: "products",
        context: "URL Slug",
        comment: "Static route segment from /products/compare",
      },
      {
        message: "compare",
        context: "URL Slug",
        comment: "Static route segment from /products/compare",
      },
    ]);

    const mdx = analyzeMdxNative("# Getting Started\n", "docs/installation/index.mdx", {
      extractSlugs: true,
    });
    expect(mdx.diagnostics).toStrictEqual([]);
    expect(mdx.messages.find((entry) => entry.context === "URL Slug")?.message).toBe(
      "installation",
    );
    expect(mdx.code).toContain('export const frontmatter = {"slug":"installation"};');

    const rootDir = await createTempDir();
    await mkdir(path.join(rootDir, "locales"), { recursive: true });
    await writeFile(
      path.join(rootDir, "locales/en.po"),
      `msgid ""
msgstr ""
"Language: en\\n"

msgid "Welcome"
msgstr ""

msgctxt "URL Slug"
msgid "products"
msgstr ""

msgctxt "URL Slug"
msgid "installation"
msgstr ""
`,
    );
    await writeFile(
      path.join(rootDir, "locales/de.po"),
      `msgid ""
msgstr ""
"Language: de\\n"

msgid "Welcome"
msgstr "Willkommen"

msgctxt "URL Slug"
msgid "products"
msgstr "produkte"

msgctxt "URL Slug"
msgid "installation"
msgstr "installation"
`,
    );

    const config = {
      rootDir,
      locales: ["en", "de"],
      sourceLocale: "en",
      catalogs: [{ path: "locales/{locale}", include: ["src"] }],
    };

    const audit = auditCatalogs(config);
    expect(audit.summary.errors).toBe(0);
    expect(audit.diagnostics).toStrictEqual([]);

    const manifest = compileRouteManifest({ config });
    expect(manifest.diagnostics).toStrictEqual([]);
    expect(manifest.locales).toStrictEqual(["en", "de"]);
    expect(manifest.defaultLocale).toBe("en");
    expect(manifest.segmentsByLocale).toStrictEqual({
      en: { installation: "installation", products: "products" },
      de: { installation: "installation", products: "produkte" },
    });
    expect(manifest.code).toContain("export const routeManifestData = ");
    expect(manifest.code).not.toContain("Welcome");
    expect(manifest.code).not.toContain("Willkommen");
  });
});

function normalizeSourceMap(map: unknown): SourceMapLike {
  if (typeof map === "string") {
    return JSON.parse(map) as SourceMapLike;
  }

  if (map === null || map === undefined) {
    throw new Error("Expected native transform to return a source map");
  }

  return map as SourceMapLike;
}

async function createTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "palamedes-core-node-"));
  tempDirs.push(dir);
  return dir;
}

type TestSupportBindings = Pick<GeneratedNativeBindings, "listTranslationCandidates"> & {
  compileCatalogArtifactWithDelayForTestSupport(
    request: Parameters<GeneratedNativeBindings["compileCatalogArtifact"]>[0],
    delayMs: number,
    signal?: AbortSignal,
  ): Promise<Awaited<ReturnType<GeneratedNativeBindings["compileCatalogArtifactAsync"]>>>;
  applyTranslationPatchesWithInjectedWriteFailure(
    request: GeneratedTranslationPatchRequest,
    failingPath: string,
  ): GeneratedTranslationPatchResult;
  applyTranslationPatchesWithInjectedWriteFailureAsync(
    request: GeneratedTranslationPatchRequest,
    failingPath: string,
  ): Promise<GeneratedTranslationPatchResult>;
  panicForTestSupport(): void;
};

async function loadTestSupportAddon(): Promise<TestSupportBindings> {
  if (testSupportAddon) {
    return testSupportAddon;
  }
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
  const addonPath = await testSupportAddonPath(repoRoot);
  const require = createRequire(import.meta.url);
  const cached = require.cache[addonPath];
  testSupportAddon = (cached?.exports ?? require(addonPath)) as TestSupportBindings;
  return testSupportAddon;
}

async function testSupportAddonPath(repoRoot: string): Promise<string> {
  const extension =
    process.platform === "win32" ? "dll" : process.platform === "darwin" ? "dylib" : "so";
  const libraryName = `${process.platform === "win32" ? "" : "lib"}palamedes_node.${extension}`;
  const library = await readFile(path.join(repoRoot, "target", "debug", libraryName));
  const digest = createHash("sha256").update(library).digest("hex").slice(0, 16);
  return path.join(repoRoot, "target", "debug", `palamedes-node-test-support-${digest}.node`);
}
