import {
  formatMessageArgument,
  replacePoundPlaceholders,
  requireChoiceNumericValue,
  selectPluralCategory,
  stringifyValue,
} from "./runtimeFormat";

export type MessageValues = Record<string, unknown>;

/**
 * An executable generated catalog entry.
 *
 * Generated catalogs and the first-party framework renderers share this
 * format. It changes together with the Palamedes packages and is not an
 * extension point.
 *
 * @internal
 */
export type CompiledMessage = <TResult>(
  values: MessageValues,
  runtime: CompiledMessageRuntime<TResult>,
) => TResult;

/**
 * One executable select/plural branch of a generated catalog entry.
 *
 * Generated catalogs and the first-party framework renderers share this
 * format. It changes together with the Palamedes packages and is not an
 * extension point.
 *
 * @internal
 */
export type CompiledMessageBranch = <TResult>(
  values: MessageValues,
  runtime: CompiledMessageRuntime<TResult>,
  pluralValue?: number,
) => TResult;

/**
 * Select/plural branches of a generated catalog entry, keyed by selector.
 *
 * Generated catalogs and the first-party framework renderers share this
 * format. It changes together with the Palamedes packages and is not an
 * extension point.
 *
 * @internal
 */
export type CompiledMessageBranches = Record<string, CompiledMessageBranch>;

/**
 * The operations a generated catalog entry calls while it renders.
 *
 * Generated catalogs and the first-party framework renderers share this
 * format. It changes together with the Palamedes packages and is not an
 * extension point.
 *
 * @internal
 */
export type CompiledMessageRuntime<TResult> = {
  join: (...parts: Array<string | TResult>) => TResult;
  value: (values: MessageValues, name: string) => TResult;
  number: (values: MessageValues, name: string, style?: string) => TResult;
  date: (values: MessageValues, name: string, style?: string) => TResult;
  time: (values: MessageValues, name: string, style?: string) => TResult;
  select: (
    values: MessageValues,
    name: string,
    branches: CompiledMessageBranches,
    pluralValue?: number,
  ) => TResult;
  plural: (
    values: MessageValues,
    name: string,
    offset: number,
    kind: "plural" | "selectordinal",
    branches: CompiledMessageBranches,
  ) => TResult;
  pound: (pluralValue: number) => TResult;
  literal: (value: string) => TResult;
  tag: (name: string, children: TResult) => TResult;
};

export type CatalogMessage = string | CompiledMessage;
export type CatalogMessages = Record<string, string>;

declare const COMPILED_CATALOG_TYPE: unique symbol;

type CompiledCatalogBrand = {
  readonly [COMPILED_CATALOG_TYPE]: true;
};

export type CompiledCatalogMessages = Readonly<Record<string, CatalogMessage>> &
  CompiledCatalogBrand;
export type LoadableCatalogMessages = CatalogMessages | CompiledCatalogMessages;

const COMPILED_CATALOG_SYMBOL = Symbol.for("@palamedes/core/compiled-catalog");
const COMPILED_CATALOG_REGISTRY_SYMBOL = Symbol.for("@palamedes/core/compiled-catalog-registry/v2");

let localCatalogRegistry: WeakSet<object> | undefined;
// Several generated modules can share one delivered message object (Vite
// groups them per output chunk), so each object is snapshotted only once.
const snapshotsByInput = new WeakMap<object, CompiledCatalogMessages>();

/**
 * Marks generated strings as constants; function entries are executable messages.
 *
 * The input is copied once: passing the same object again returns the same
 * frozen snapshot, so later changes to that object are not picked up.
 */
export function defineCompiledCatalog<TMessages extends Record<string, CatalogMessage>>(
  messages: TMessages,
): Readonly<TMessages> & CompiledCatalogBrand {
  const existing = snapshotsByInput.get(messages);
  if (existing) return existing as Readonly<TMessages> & CompiledCatalogBrand;
  const snapshot: Record<string, CatalogMessage> = Object.create(null);
  for (const id of Object.keys(messages)) {
    const value = messages[id];
    if (typeof value !== "string" && typeof value !== "function") {
      throw new TypeError(`Invalid compiled catalog entry ${JSON.stringify(id)}.`);
    }
    snapshot[id] = value;
  }
  Object.defineProperty(snapshot, COMPILED_CATALOG_SYMBOL, {
    configurable: false,
    enumerable: false,
    value: true,
    writable: false,
  });
  Object.freeze(snapshot);
  getCatalogRegistryForWrite().add(snapshot);
  const compiled = snapshot as Readonly<TMessages> & CompiledCatalogBrand;
  snapshotsByInput.set(messages, compiled);
  snapshotsByInput.set(compiled, compiled);
  return compiled;
}

export function isCompiledCatalog(messages: unknown): messages is CompiledCatalogMessages {
  return (
    typeof messages === "object" &&
    messages !== null &&
    getCatalogRegistryForRead()?.has(messages) === true &&
    (messages as LoadableCatalogMessages & Record<symbol, boolean | undefined>)[
      COMPILED_CATALOG_SYMBOL
    ] === true
  );
}

function getCatalogRegistryForWrite(): WeakSet<object> {
  if (localCatalogRegistry) return localCatalogRegistry;
  const globalCatalogState = globalThis as typeof globalThis &
    Record<symbol, WeakSet<object> | undefined>;
  localCatalogRegistry =
    globalCatalogState[COMPILED_CATALOG_REGISTRY_SYMBOL] ?? new WeakSet<object>();
  globalCatalogState[COMPILED_CATALOG_REGISTRY_SYMBOL] = localCatalogRegistry;
  return localCatalogRegistry;
}

function getCatalogRegistryForRead(): WeakSet<object> | undefined {
  if (localCatalogRegistry) return localCatalogRegistry;
  const globalCatalogState = globalThis as typeof globalThis &
    Record<symbol, WeakSet<object> | undefined>;
  return globalCatalogState[COMPILED_CATALOG_REGISTRY_SYMBOL];
}

/**
 * The host-specific result renderer behind a `CompiledMessageRuntime`.
 *
 * Generated catalogs and the first-party framework renderers share this
 * format. It changes together with the Palamedes packages and is not an
 * extension point.
 *
 * @internal
 */
export type ExecutableMessageRenderer<TResult> = {
  join: (...parts: Array<string | TResult>) => TResult;
  value: (value: unknown) => TResult;
  number: (value: unknown, style?: string) => TResult;
  date: (value: unknown, style?: string) => TResult;
  time: (value: unknown, style?: string) => TResult;
  pound: (pluralValue: number) => TResult;
  literal: (value: string) => TResult;
  tag: (name: string, children: TResult) => TResult;
};

/**
 * Adds shared select/plural execution to a host-specific result renderer.
 *
 * Generated catalogs and the first-party framework renderers share this
 * format. It changes together with the Palamedes packages and is not an
 * extension point.
 *
 * @internal
 */
export function createCompiledMessageRuntime<TResult>(
  locale: string,
  renderer: ExecutableMessageRenderer<TResult>,
): CompiledMessageRuntime<TResult> {
  const runtime: CompiledMessageRuntime<TResult> = {
    ...renderer,
    value(values, name) {
      return renderer.value(requireValue(values, name));
    },
    number(values, name, style) {
      return renderer.number(requireValue(values, name), style);
    },
    date(values, name, style) {
      return renderer.date(requireValue(values, name), style);
    },
    time(values, name, style) {
      return renderer.time(requireValue(values, name), style);
    },
    select(values, name, branches, pluralValue) {
      const value = requireValue(values, name);
      const exact = value == null ? undefined : getBranch(branches, String(value));
      return runBranch(exact ?? getBranch(branches, "other"), values, runtime, pluralValue);
    },
    plural(values, name, offset, kind, branches) {
      const numericValue = requireChoiceNumericValue(name, kind, requireValue(values, name));
      const operand = numericValue - offset;
      const exact = hasExactBranch(branches) ? getBranch(branches, `=${numericValue}`) : undefined;
      if (exact !== undefined) {
        return runBranch(exact, values, runtime, operand);
      }
      const category = selectPluralCategory(operand, locale, kind);
      return runBranch(
        getBranch(branches, category) ?? getBranch(branches, "other"),
        values,
        runtime,
        operand,
      );
    },
  };
  return runtime;
}

export function createStringMessageRuntime(
  locale: string,
  timeZone?: string,
): CompiledMessageRuntime<string> {
  return createCompiledMessageRuntime(locale, {
    join(...parts) {
      let result = "";
      for (const part of parts) result += part;
      return result;
    },
    value: stringifyValue,
    number(value, style) {
      return formatMessageArgument("number", value, style, locale);
    },
    date(value, style) {
      return formatMessageArgument("date", value, style, locale, timeZone);
    },
    time(value, style) {
      return formatMessageArgument("time", value, style, locale, timeZone);
    },
    pound(value) {
      return replacePoundPlaceholders("#", value, locale);
    },
    literal(value) {
      return value;
    },
    tag(_name, children) {
      return children;
    },
  });
}

function getBranch(
  branches: CompiledMessageBranches,
  key: string,
): CompiledMessageBranch | undefined {
  return Object.hasOwn(branches, key) ? branches[key] : undefined;
}

// Generated branches are module constants that never change after creation, so
// each plural is inspected once.
// Most have no `=N` branch and never need that key built for a lookup.
const exactBranchFlags = new WeakMap<CompiledMessageBranches, boolean>();

function hasExactBranch(branches: CompiledMessageBranches): boolean {
  let hasExact = exactBranchFlags.get(branches);
  if (hasExact === undefined) {
    hasExact = Object.keys(branches).some((key) => key.startsWith("="));
    exactBranchFlags.set(branches, hasExact);
  }
  return hasExact;
}

function runBranch<TResult>(
  branch: CompiledMessageBranch | undefined,
  values: MessageValues,
  runtime: CompiledMessageRuntime<TResult>,
  pluralValue?: number,
): TResult {
  if (branch === undefined) throw new Error("Compiled choice has no matching or other branch.");
  return branch<TResult>(values, runtime, pluralValue);
}

function requireValue(values: MessageValues, name: string): unknown {
  if (!Object.hasOwn(values, name))
    throw new Error(`Missing compiled message value ${JSON.stringify(name)}.`);
  return values[name];
}

/**
 * Joins strings that follow each other in a rendered message.
 *
 * UI frameworks give every string its own DOM text node, and some separate
 * neighbors with a comment in server HTML. Renderers use this only for the
 * message itself. Elements keep getting their children part by part, because a
 * component can inspect them and frameworks treat some, such as `<title>`,
 * specially.
 */
export function joinNeighboringText<T>(nodes: readonly T[]): Array<T | string> {
  const result: Array<T | string> = [];
  let previous: T | string | undefined;
  for (const node of nodes) {
    if (typeof node === "string" && typeof previous === "string") {
      previous += node;
      result[result.length - 1] = previous;
    } else {
      previous = node;
      result.push(node);
    }
  }
  return result;
}
