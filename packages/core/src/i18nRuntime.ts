import {
  createStringMessageRuntime,
  isCompiledCatalog,
  type CatalogMessage,
  type CompiledCatalogMessages,
  type CompiledMessageRuntime,
  type MessageValues,
} from "./compiledMessage";
import { formatDateValue, formatNumberValue } from "./runtimeFormat";

/** Authored identity retained for diagnostics, never a replacement message. */
export type MessageMetadata = {
  message?: string;
  context?: string;
  comment?: string;
};

export const DEFAULT_LOCALE = "en";

export type MissingMessageInfo = {
  id: string;
  locale: string;
  metadata?: MessageMetadata;
};

export type MessageFormatErrorInfo = MissingMessageInfo & { error: Error };

export type CreateI18nOptions = {
  locale?: string;
  /** Use the same IANA time zone on the server and client for hydration. */
  timeZone?: string;
  /** Observes a missing dependency. Rendering still throws after this hook. */
  onMissing?: (info: MissingMessageInfo) => void;
  /** Observes execution failures. Rendering still throws after this hook. */
  onError?: (info: MessageFormatErrorInfo) => void;
};

export type PalamedesI18n = {
  readonly locale: string;
  readonly timeZone?: string;
  /** Formats a finite number or numeric string without loading a catalog. */
  number: (
    value: number | string,
    options?: Intl.NumberFormatOptions & { locale?: string },
  ) => string;
  /** ISO date-only strings retain their calendar date, regardless of time zone. */
  date: (
    value: Date | number | string,
    options?: Intl.DateTimeFormatOptions & { locale?: string },
  ) => string;
  _: (id: string, values?: MessageValues, metadata?: MessageMetadata) => string;
  load: (locale: string, messages: CompiledCatalogMessages) => void;
  activate: (locale: string) => void;
  renderMessage: <TResult>(
    id: string,
    values: MessageValues,
    runtime: CompiledMessageRuntime<TResult>,
    metadata?: MessageMetadata,
  ) => TResult;
};

/** Developer details are properties; ordinary host error UI need not display IDs. */
export class MissingCompiledMessageError extends Error {
  public readonly id: string;
  public readonly locale: string;
  public readonly metadata?: MessageMetadata;

  public constructor(info: MissingMessageInfo) {
    super(
      "A required compiled message is unavailable. Reload the application or contact its maintainer.",
    );
    this.name = "MissingCompiledMessageError";
    this.id = info.id;
    this.locale = info.locale;
    this.metadata = info.metadata;
  }
}

// Servers create one instance per request, usually with one of a few zones, and
// the Intl check costs far more than the rest of the instance. Each loaded copy
// of this module keeps its own set.
const TIME_ZONE_CACHE_LIMIT = 64;
const validatedTimeZones = new Set<string>();

/** The one public runtime used by package roots and compiled aliases. */
export function createI18nRuntime(options: CreateI18nOptions = {}): PalamedesI18n {
  const catalogs = new Map<string, readonly CompiledCatalogMessages[]>();
  // Hosts can load one catalog layer per module or chunk. Remember where an
  // active-locale message was found instead of scanning the layers every time.
  const resolvedMessages = new Map<string, CatalogMessage>();
  let stringRuntime: CompiledMessageRuntime<string> | undefined;
  let stringRuntimeLocale: string | undefined;
  let activeLocale = options.locale ?? DEFAULT_LOCALE;
  const timeZone = validateTimeZone(options.timeZone);

  function resolveMessage(id: string, metadata?: MessageMetadata): CatalogMessage {
    // Compiled catalogs have no prototype, so an absent ID reads as undefined.
    const layers = catalogs.get(activeLocale);
    if (layers?.length === 1) {
      const message = layers[0]?.[id];
      if (message !== undefined) return message;
    } else if (layers) {
      // Untyped callers can pass other values. Objects as keys would pile up and
      // go stale when they change, so only strings are remembered.
      const remember = typeof id === "string";
      const resolved = remember ? resolvedMessages.get(id) : undefined;
      if (resolved !== undefined) return resolved;
      for (let index = layers.length - 1; index >= 0; index -= 1) {
        const message = layers[index]?.[id];
        if (message !== undefined) {
          if (remember) resolvedMessages.set(id, message);
          return message;
        }
      }
    }
    const info = { id, locale: activeLocale, metadata };
    try {
      options.onMissing?.(info);
    } catch {
      // An observer cannot replace the original catalog failure.
    }
    throw new MissingCompiledMessageError(info);
  }

  function renderResolvedMessage<TResult>(
    value: CatalogMessage,
    id: string,
    values: MessageValues,
    runtime: CompiledMessageRuntime<TResult>,
    metadata?: MessageMetadata,
  ): TResult {
    const locale = activeLocale;
    try {
      return typeof value === "function" ? value<TResult>(values, runtime) : runtime.join(value);
    } catch (error) {
      const normalized = error instanceof Error ? error : new Error(String(error));
      try {
        options.onError?.({ id, locale, error: normalized, metadata });
      } catch {
        // Telemetry cannot suppress or replace a rendering failure.
      }
      throw normalized;
    }
  }

  return {
    get locale() {
      return activeLocale;
    },
    get timeZone() {
      return timeZone;
    },
    number(value, formatOptions) {
      return formatNumberValue(value, formatOptions, formatOptions?.locale ?? activeLocale);
    },
    date(value, formatOptions) {
      return formatDateValue(value, formatOptions, formatOptions?.locale ?? activeLocale, timeZone);
    },
    load(locale, messages) {
      if (!isCompiledCatalog(messages)) {
        throw new TypeError(
          "Palamedes v2 only accepts generated CompiledCatalogMessages. Compile ICU catalogs before loading them; switching runtime import paths cannot enable parsing.",
        );
      }
      const current = catalogs.get(locale);
      // Modules that share a delivered catalog each load it; one layer is enough.
      if (current?.includes(messages)) return;
      catalogs.set(locale, current ? [...current, messages] : [messages]);
      resolvedMessages.clear();
    },
    activate(locale) {
      activeLocale = locale;
      resolvedMessages.clear();
    },
    renderMessage(id, values, runtime, metadata) {
      return renderResolvedMessage(resolveMessage(id, metadata), id, values, runtime, metadata);
    },
    _(id, values, metadata) {
      const value = resolveMessage(id, metadata);
      if (typeof value === "string") return value;
      if (stringRuntime === undefined || stringRuntimeLocale !== activeLocale) {
        stringRuntime = createStringMessageRuntime(activeLocale, timeZone);
        stringRuntimeLocale = activeLocale;
      }
      return renderResolvedMessage(value, id, values ?? {}, stringRuntime, metadata);
    },
  };
}

function validateTimeZone(timeZone: string | undefined): string | undefined {
  if (timeZone === undefined) {
    return undefined;
  }

  if (typeof timeZone !== "string" || timeZone.trim().length === 0) {
    throw new RangeError("timeZone must be a non-empty IANA time-zone identifier.");
  }

  if (validatedTimeZones.has(timeZone)) return timeZone;
  try {
    Intl.DateTimeFormat("en", { timeZone }).resolvedOptions();
  } catch {
    throw new RangeError(`Invalid IANA time zone: ${JSON.stringify(timeZone)}.`);
  }
  if (validatedTimeZones.size >= TIME_ZONE_CACHE_LIMIT) validatedTimeZones.clear();
  validatedTimeZones.add(timeZone);

  return timeZone;
}
