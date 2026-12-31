import { describe, expect, it, vi } from "vitest";

import {
  formatMessageArgument,
  replacePoundPlaceholders,
  selectPluralCategory,
} from "./runtimeFormat";

describe("formatter reuse", () => {
  it("keeps locale and style changes isolated when alternating number formats", () => {
    const styles = [
      ["integer", { maximumFractionDigits: 0 }],
      ["percent", { style: "percent" }],
      ["::currency/EUR", { style: "currency", currency: "EUR" }],
      [undefined, {}],
    ] as const;
    for (const locale of ["en", "de", "ar", "en"]) {
      for (const [style, options] of styles) {
        const expected = new Intl.NumberFormat(locale, options).format(1234.5);
        expect(formatMessageArgument("number", 1234.5, style, locale)).toBe(expected);
        expect(formatMessageArgument("number", "1234.5", style, locale)).toBe(expected);
      }
    }
  });

  it("separates cardinal and ordinal rules across locale changes", () => {
    for (const locale of ["en", "fr", "ar", "en"]) {
      for (const kind of ["plural", "selectordinal", "plural"] as const) {
        const rules = new Intl.PluralRules(locale, {
          type: kind === "plural" ? "cardinal" : "ordinal",
        });
        for (const value of [0, 1, 2, 3, 11, 21, 1.5]) {
          expect(selectPluralCategory(value, locale, kind)).toBe(rules.select(value));
        }
      }
    }
  });

  it("does not poison the last valid formatter after construction fails", () => {
    const expected = formatMessageArgument("number", 1234.5, "integer", "en");
    expect(() => formatMessageArgument("number", 1234.5, "integer", "!invalid")).toThrow(
      RangeError,
    );
    expect(formatMessageArgument("number", 1234.5, "integer", "en")).toBe(expected);
    const category = selectPluralCategory(2, "en", "selectordinal");
    expect(() => selectPluralCategory(2, "!invalid", "selectordinal")).toThrow(RangeError);
    expect(selectPluralCategory(2, "en", "selectordinal")).toBe(category);
  });

  it("looks up styled formatters without snapshotting Intl options again", () => {
    const when = new Date("2026-09-10T01:00:00Z");
    const render = () => [
      formatMessageArgument("number", 1234.5, "::currency/EUR", "en-GB"),
      formatMessageArgument("number", 0.5, "percent", "en-GB"),
      formatMessageArgument("date", when, "short", "en-GB", "Asia/Tokyo"),
      formatMessageArgument("time", when, "short", "en-GB", "Asia/Tokyo"),
    ];
    const expected = [
      new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR" }).format(1234.5),
      new Intl.NumberFormat("en-GB", { style: "percent" }).format(0.5),
      new Intl.DateTimeFormat("en-GB", { dateStyle: "short", timeZone: "Asia/Tokyo" }).format(when),
      new Intl.DateTimeFormat("en-GB", { timeStyle: "short", timeZone: "Asia/Tokyo" }).format(when),
    ];
    expect(render()).toEqual(expected);

    const numberFormat = vi.spyOn(Intl, "NumberFormat");
    const dateTimeFormat = vi.spyOn(Intl, "DateTimeFormat");
    const stringify = vi.spyOn(JSON, "stringify");
    try {
      expect(render()).toEqual(expected);
      expect(numberFormat).not.toHaveBeenCalled();
      expect(dateTimeFormat).not.toHaveBeenCalled();
      expect(stringify).not.toHaveBeenCalled();
    } finally {
      vi.restoreAllMocks();
    }
  });

  it("isolates date and time styles, zones, and civil dates", () => {
    const when = new Date("2026-09-10T01:00:00Z");
    for (const locale of ["en-US", "de-DE", "en-US"]) {
      for (const timeZone of [undefined, "UTC", "Asia/Tokyo", "America/Los_Angeles"]) {
        for (const style of [undefined, "", "short", "medium", "long", "full"] as const) {
          expect(formatMessageArgument("date", when, style, locale, timeZone)).toBe(
            new Intl.DateTimeFormat(locale, { dateStyle: style || undefined, timeZone }).format(
              when,
            ),
          );
          expect(formatMessageArgument("time", when, style, locale, timeZone)).toBe(
            new Intl.DateTimeFormat(locale, { timeStyle: style || "short", timeZone }).format(when),
          );
          expect(formatMessageArgument("date", "2026-09-10", style, locale, timeZone)).toBe(
            new Intl.DateTimeFormat(locale, {
              dateStyle: style || undefined,
              timeZone: "UTC",
            }).format(new Date("2026-09-10")),
          );
        }
      }
    }
  });

  it("matches Intl for remembered small integers and the values around them", () => {
    const values = [0, 1, 2, 5, 11, 21, 100, 999, 1000, 1001, -0, -1, 0.5, 1.5, 999.5, 1e21];
    for (const locale of ["en", "de-CH", "ar-EG", "hi", "en"]) {
      const format = new Intl.NumberFormat(locale);
      const cardinal = new Intl.PluralRules(locale, { type: "cardinal" });
      const ordinal = new Intl.PluralRules(locale, { type: "ordinal" });
      // The second pass reads remembered results.
      for (const value of [...values, ...values]) {
        expect(formatMessageArgument("number", value, undefined, locale)).toBe(
          format.format(value),
        );
        expect(replacePoundPlaceholders("#/#", value, locale)).toBe(
          `${format.format(value)}/${format.format(value)}`,
        );
        expect(selectPluralCategory(value, locale, "plural")).toBe(cardinal.select(value));
        expect(selectPluralCategory(value, locale, "selectordinal")).toBe(ordinal.select(value));
      }
    }
  });

  it("reports invalid styles, values, and locales in that order", () => {
    const format = (value: unknown, style: string, locale: string) => () =>
      formatMessageArgument("number", value, style, locale);
    expect(format(null, "nonsense", "en_US")).toThrow(/Unsupported compiled number style/u);
    expect(format(null, "percent", "en_US")).toThrow(/finite numeric value/u);
    expect(format(1, "percent", "en_US")).toThrow(/locale/iu);
  });

  it("passes unusual time zones to Intl unchanged", () => {
    for (const timeZone of ["", "UTC|invalid", "|UTC"]) {
      expect(() => formatMessageArgument("date", 0, "short", "en", timeZone)).toThrow(RangeError);
    }
  });

  it("formats a repeated small integer once", () => {
    const descriptor = Object.getOwnPropertyDescriptor(Intl.NumberFormat.prototype, "format")!;
    let reads = 0;
    Object.defineProperty(Intl.NumberFormat.prototype, "format", {
      ...descriptor,
      get() {
        reads += 1;
        return descriptor.get!.call(this);
      },
    });
    const readsFor = (value: number) => {
      reads = 0;
      for (let index = 0; index < 5; index += 1) {
        formatMessageArgument("number", value, undefined, "sv");
        replacePoundPlaceholders("#", value, "sv");
      }
      return reads;
    };
    try {
      expect(readsFor(999)).toBe(1);
      expect(readsFor(1000)).toBe(10);
      expect(readsFor(-0)).toBe(10);
    } finally {
      Object.defineProperty(Intl.NumberFormat.prototype, "format", descriptor);
    }
  });

  it("asks Intl once for a repeated small count", () => {
    const select = vi.spyOn(Intl.PluralRules.prototype, "select");
    try {
      for (let index = 0; index < 5; index += 1) {
        expect(selectPluralCategory(1, "nl", "plural")).toBe("one");
        expect(selectPluralCategory(1000, "nl", "plural")).toBe("other");
      }
      expect(select.mock.calls.filter(([value]) => value === 1)).toHaveLength(1);
      expect(select.mock.calls.filter(([value]) => value === 1000)).toHaveLength(5);
    } finally {
      select.mockRestore();
    }
  });

  it("short-circuits replacePoundPlaceholders when no # placeholder is present", () => {
    const descriptor = Object.getOwnPropertyDescriptor(Intl.NumberFormat.prototype, "format")!;
    let formatReads = 0;
    Object.defineProperty(Intl.NumberFormat.prototype, "format", {
      ...descriptor,
      get() {
        formatReads += 1;
        return descriptor.get!.call(this);
      },
    });
    try {
      expect(replacePoundPlaceholders("One item", 1, "!invalid")).toBe("One item");
      expect(replacePoundPlaceholders("One item", 1, "en-US")).toBe("One item");
      expect(formatReads).toBe(0);
      expect(replacePoundPlaceholders("# items", 1234, "en-US")).toBe("1,234 items");
      expect(formatReads).toBe(1);
    } finally {
      Object.defineProperty(Intl.NumberFormat.prototype, "format", descriptor);
    }
  });
});
