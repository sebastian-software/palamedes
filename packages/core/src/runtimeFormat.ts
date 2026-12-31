import { createLocaleFormatterCache } from "./localeFormatterCache";
import {
  createIntlFormatterCache,
  DATE_TIME_FORMAT_KEYS,
  NUMBER_FORMAT_KEYS,
} from "./intlFormatterCache";

export type MessageFormat = "number" | "date" | "time";

const DATE_ONLY_ISO_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// Bound retained Intl objects across all locales and effective options.
const FORMATTER_CACHE_LIMIT = 64;
// Counts below this bound keep their formatted text and plural category.
const SMALL_INTEGER_LIMIT = 1000;
const getNumberFormatter = /* @__PURE__ */ createIntlFormatterCache(
  (locale: string | undefined, options: Intl.NumberFormatOptions) =>
    new Intl.NumberFormat(locale, options),
  NUMBER_FORMAT_KEYS,
);
const getDateTimeFormatter = /* @__PURE__ */ createIntlFormatterCache(
  (locale: string | undefined, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, options),
  DATE_TIME_FORMAT_KEYS,
);
// Compiled messages name one of a few static styles, so the style itself is the
// key. Snapshotting Intl options as above costs more than formatting a number.
const getStyledNumberFormatter = /* @__PURE__ */ createLocaleFormatterCache(
  (locale: string | undefined, style: string) =>
    new Intl.NumberFormat(locale, parseNumberFormatOptions(style)),
  FORMATTER_CACHE_LIMIT,
);
const getStyledDateTimeFormatter = /* @__PURE__ */ createLocaleFormatterCache(
  (locale: string | undefined, key: string) => {
    const [format, style, ...timeZone] = key.split("|");
    return new Intl.DateTimeFormat(locale, {
      [format === "date" ? "dateStyle" : "timeStyle"]: style || undefined,
      timeZone: timeZone.length > 0 ? timeZone.join("|") : undefined,
    });
  },
  FORMATTER_CACHE_LIMIT,
);
const getDefaultNumberFormat = /* @__PURE__ */ createLocaleFormatterCache(
  (locale: string | undefined, _key: undefined) => {
    const formatter = new Intl.NumberFormat(locale);
    return memoizeSmallIntegers((value) => formatter.format(value));
  },
  FORMATTER_CACHE_LIMIT,
);
const getPluralCategorySelector = /* @__PURE__ */ createLocaleFormatterCache(
  (locale: string | undefined, type: "cardinal" | "ordinal") => {
    const rules = new Intl.PluralRules(locale, { type });
    return memoizeSmallIntegers((value) => rules.select(value));
  },
  FORMATTER_CACHE_LIMIT,
);

/**
 * Most counts and quantities in an interface are small integers. Remembering
 * their results skips Intl for them and stays bounded: at most
 * SMALL_INTEGER_LIMIT entries, released together with the owning cache entry.
 */
function memoizeSmallIntegers<TResult>(
  compute: (value: number) => TResult,
): (value: number) => TResult {
  const results: TResult[] = [];
  return (value) => {
    // Intl formats negative zero as "-0", but both zeros would share one index.
    const remembered =
      Number.isInteger(value) && value >= 0 && value < SMALL_INTEGER_LIMIT && !Object.is(value, -0);
    if (!remembered) return compute(value);
    let result = results[value];
    if (result === undefined) {
      result = compute(value);
      results[value] = result;
    }
    return result;
  };
}

export function formatMessageArgument(
  format: MessageFormat,
  value: unknown,
  style?: string,
  locale?: string,
  timeZone?: string,
): string {
  if (format === "number") {
    if (style === undefined) return formatNumberValue(value, undefined, locale);
    const numericValue = normalizeFormattedNumberValue(value);
    // Report an unsupported style first, then the value, and only then the locale.
    if (numericValue === undefined) {
      return formatNumberValue(value, parseNumberFormatOptions(style), locale);
    }
    return getStyledNumberFormatter(locale, style).format(numericValue);
  }

  const normalizedStyle = normalizeDateTimeStyle(style, format) ?? "";
  const dateValue = requireDateValue(value);
  const resolvedTimeZone = isDateOnlyIsoString(value) ? "UTC" : timeZone;
  const key = `${format}|${normalizedStyle}`;
  return getStyledDateTimeFormatter(
    locale,
    resolvedTimeZone === undefined ? key : `${key}|${resolvedTimeZone}`,
  ).format(dateValue);
}

export function formatNumberValue(
  value: unknown,
  options?: Intl.NumberFormatOptions,
  locale?: string,
): string {
  const numericValue = requireNumberValue(value);
  return options === undefined
    ? getDefaultNumberFormat(locale, undefined)(numericValue)
    : getNumberFormatter(locale, options).format(numericValue);
}

export function formatDateValue(
  value: unknown,
  options?: Intl.DateTimeFormatOptions,
  locale?: string,
  timeZone?: string,
): string {
  const dateValue = requireDateValue(value);
  const resolvedTimeZone = isDateOnlyIsoString(value) ? "UTC" : (options?.timeZone ?? timeZone);
  return getDateTimeFormatter(
    locale,
    options,
    resolvedTimeZone === undefined ? undefined : { timeZone: resolvedTimeZone },
  ).format(dateValue);
}

function requireNumberValue(value: unknown): number {
  const numericValue = normalizeFormattedNumberValue(value);
  if (numericValue === undefined) {
    throw new TypeError("Expected a finite numeric value for a number formatter.");
  }
  return numericValue;
}

function requireDateValue(value: unknown): Date {
  const dateValue = normalizeDateValue(value);
  if (!dateValue) {
    throw new TypeError("Expected a valid date value for a date/time formatter.");
  }
  return dateValue;
}

function isDateOnlyIsoString(value: unknown): value is string {
  return typeof value === "string" && DATE_ONLY_ISO_PATTERN.test(value);
}

function parseNumberFormatOptions(style: string | undefined): Intl.NumberFormatOptions | undefined {
  const normalized = style?.trim();
  if (!normalized) {
    return undefined;
  }

  const skeleton = normalized.startsWith("::") ? normalized.slice(2) : normalized;

  if (skeleton === "percent") {
    return { style: "percent" };
  }

  if (skeleton === "integer") {
    return { maximumFractionDigits: 0 };
  }

  if (!normalized.startsWith("::currency/")) {
    throw new RangeError(`Unsupported compiled number style ${JSON.stringify(style)}.`);
  }

  const currency = skeleton.slice("currency/".length).trim().toUpperCase();
  if (/^[A-Z]{3}$/.test(currency)) {
    return {
      style: "currency",
      currency,
    };
  }

  throw new RangeError(`Unsupported compiled currency style ${JSON.stringify(style)}.`);
}

function normalizeDateValue(value: unknown): Date | undefined {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? undefined : value;
  }

  if (typeof value === "string" || typeof value === "number") {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date;
  }

  return undefined;
}

function normalizeDateTimeStyle(
  style: string | undefined,
  format: "date" | "time",
): "full" | "long" | "medium" | "short" | undefined {
  if (style === "full" || style === "long" || style === "medium" || style === "short") {
    return style;
  }

  if (style !== undefined && style.trim() !== "")
    throw new RangeError(`Unsupported compiled ${format} style ${JSON.stringify(style)}.`);
  return format === "time" ? "short" : undefined;
}

export function requireChoiceNumericValue(variable: string, kind: string, value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  throw new Error(
    `Missing or non-numeric value for {${variable}, ${kind}, …}: received ${describeValue(value)}.`,
  );
}

function describeValue(value: unknown): string {
  if (value === undefined) {
    return "undefined";
  }
  if (value === null) {
    return "null";
  }
  return typeof value === "string" ? `"${value}"` : String(value);
}

function normalizeFormattedNumberValue(value: unknown): number | undefined {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }

  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  return undefined;
}

export function selectPluralCategory(
  value: number,
  locale: string | undefined,
  kind: "plural" | "selectordinal",
): Intl.LDMLPluralRule {
  return getPluralCategorySelector(
    locale,
    kind === "selectordinal" ? "ordinal" : "cardinal",
  )(value);
}

export function replacePoundPlaceholders(
  value: string,
  numericValue: number,
  locale?: string,
): string {
  if (!value.includes("#")) {
    return value;
  }
  return value.replaceAll("#", getDefaultNumberFormat(locale, undefined)(numericValue));
}

export function stringifyValue(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  return String(value);
}
