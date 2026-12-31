import { describe, expect, it, vi } from "vitest";

import {
  createI18n,
  defineCompiledCatalog,
  type CompiledCatalogMessages,
  type CompiledMessage,
  type CompiledMessageBranch,
} from "./compiled";

describe("parser-free compiled runtime", () => {
  it("copies and freezes catalog input once without retaining its prototype or accessors", () => {
    let greeting = "Hello";
    let getterCalls = 0;
    const source = {
      get greeting() {
        getterCalls += 1;
        return greeting;
      },
    };

    const catalog = defineCompiledCatalog(source);
    greeting = "Changed after compilation";

    expect(getterCalls).toBe(1);
    expect(Object.isFrozen(source)).toBe(false);
    expect(Object.getPrototypeOf(catalog)).toBeNull();
    expect(catalog.greeting).toBe("Hello");
    expect(Object.isFrozen(catalog)).toBe(true);
  });

  it("snapshots a shared message object once and loads it as one layer", () => {
    let getterCalls = 0;
    const shared = {
      get greeting() {
        getterCalls += 1;
        return "Hallo";
      },
    };

    const first = defineCompiledCatalog(shared);
    const second = defineCompiledCatalog(shared);
    expect(second).toBe(first);
    expect(defineCompiledCatalog(first)).toBe(first);
    expect(getterCalls).toBe(1);

    const i18n = createI18n({ locale: "de" });
    const override = defineCompiledCatalog({ greeting: "Servus" });
    i18n.load("de", first);
    i18n.load("de", override);
    // Loading the shared catalog again keeps the existing layer order.
    i18n.load("de", second);
    expect(i18n._("greeting")).toBe("Servus");
  });

  it("refreshes the string renderer across locale round trips without changing its time zone", () => {
    const message: CompiledMessage = (args, runtime) =>
      runtime.join(runtime.number(args, "amount"), " / ", runtime.date(args, "date", "short"));
    const i18n = createI18n({ locale: "en-US", timeZone: "America/Los_Angeles" });
    const catalog = defineCompiledCatalog({ message });
    i18n.load("en-US", catalog);
    i18n.load("de-DE", catalog);
    const values = { amount: 1234.5, date: new Date("2026-09-10T01:00:00Z") };
    for (const locale of ["en-US", "de-DE", "en-US", "de-DE"]) {
      i18n.activate(locale);
      expect(i18n._("message", values)).toBe(
        `${new Intl.NumberFormat(locale).format(values.amount)} / ${new Intl.DateTimeFormat(
          locale,
          {
            timeZone: "America/Los_Angeles",
            dateStyle: "short",
          },
        ).format(values.date)}`,
      );
    }
  });

  it("keeps an outer renderer usable when a value getter performs a nested lookup in another locale", () => {
    const message: CompiledMessage = (values, runtime) =>
      runtime.join(runtime.value(values, "nested"), " / ", runtime.number(values, "amount"));
    const amount: CompiledMessage = (values, runtime) => runtime.number(values, "amount");
    const i18n = createI18n({ locale: "en-US" });
    i18n.load("en-US", defineCompiledCatalog({ message, amount }));
    i18n.load("de-DE", defineCompiledCatalog({ amount }));
    expect(
      i18n._("message", {
        amount: 1234.5,
        get nested() {
          i18n.activate("de-DE");
          const result = i18n._("amount", { amount: 1234.5 });
          i18n.activate("en-US");
          return result;
        },
      }),
    ).toBe("1.234,5 / 1,234.5");
    expect(i18n._("amount", { amount: 1234.5 })).toBe("1,234.5");
  });

  it("renders generated constants, variables, and plurals without parsing ICU", () => {
    const greeting: CompiledMessage = (values, runtime) =>
      runtime.join("Hallo ", runtime.value(values, "name"));
    const one: CompiledMessageBranch = (_values, runtime) => runtime.join("eine Nachricht");
    const other: CompiledMessageBranch = (_values, runtime, pluralValue) =>
      runtime.join(runtime.pound(pluralValue!), " Nachrichten");
    const inbox: CompiledMessage = (values, runtime) =>
      runtime.plural(values, "count", 0, "plural", { one, other });

    const i18n = createI18n({ locale: "de" });
    i18n.load(
      "de",
      defineCompiledCatalog({
        plain: "Willkommen",
        greeting,
        inbox,
      }),
    );

    expect(i18n._("plain")).toBe("Willkommen");
    expect(i18n._("greeting", { name: "Ada" })).toBe("Hallo Ada");
    expect(i18n._("inbox", { count: 2 })).toBe("2 Nachrichten");
  });

  it("prefers exact plural branches over categories and renders the offset operand", () => {
    const none: CompiledMessageBranch = (_values, runtime) => runtime.join("nobody");
    const you: CompiledMessageBranch = (_values, runtime) => runtime.join("only you");
    const one: CompiledMessageBranch = (_values, runtime, pluralValue) =>
      runtime.join("you and ", runtime.pound(pluralValue!), " guest");
    const other: CompiledMessageBranch = (_values, runtime, pluralValue) =>
      runtime.join("you and ", runtime.pound(pluralValue!), " guests");
    const branches = { "=0": none, "=1": you, one, other };
    const guests: CompiledMessage = (values, runtime) =>
      runtime.plural(values, "count", 1, "plural", branches);
    const i18n = createI18n({ locale: "en" });
    i18n.load("en", defineCompiledCatalog({ guests }));

    for (const count of [0, "0"]) expect(i18n._("guests", { count })).toBe("nobody");
    for (const count of [1, "1"]) expect(i18n._("guests", { count })).toBe("only you");
    expect(i18n._("guests", { count: 2 })).toBe("you and 1 guest");
    expect(i18n._("guests", { count: 1501 })).toBe("you and 1,500 guests");
  });

  it("preserves date-only ISO strings as civil dates in compiled messages", () => {
    const due: CompiledMessage = (values, runtime) =>
      runtime.join("Due ", runtime.date(values, "when", "medium"));
    const losAngeles = createI18n({ locale: "en-US", timeZone: "America/Los_Angeles" });
    const tokyo = createI18n({ locale: "en-US", timeZone: "Asia/Tokyo" });

    losAngeles.load("en-US", defineCompiledCatalog({ due }));
    tokyo.load("en-US", defineCompiledCatalog({ due }));

    expect(losAngeles._("due", { when: "2026-06-12" })).toBe("Due Jun 12, 2026");
    expect(tokyo._("due", { when: "2026-06-12" })).toBe("Due Jun 12, 2026");
  });

  it("rejects hand-written string catalogs at the load boundary", () => {
    const i18n = createI18n();

    expect(i18n).not.toHaveProperty("parsePattern");
    expect(() =>
      i18n.load("de", { greeting: "Hallo {name}" } as unknown as CompiledCatalogMessages),
    ).toThrow(/only accepts generated CompiledCatalogMessages/);
  });

  it("reports rejected v1 lazy-pattern artifacts without source substitution", () => {
    const onError = vi.fn();
    // Simulate an old compiled artifact that requires the removed parser ABI.
    const lazy: CompiledMessage = (values, runtime) =>
      // @ts-expect-error v1 pattern instructions are not part of the v2 ABI.
      runtime.pattern("Hallo {name}", values);
    const i18n = createI18n({ locale: "de", onError });
    i18n.load("de", defineCompiledCatalog({ lazy }));

    expect(() => i18n._("lazy", { name: "Ada" }, { message: "Hello {name}" })).toThrow(TypeError);
    expect(onError).toHaveBeenCalledOnce();
  });

  it("throws instead of returning unresolved fallback text or IDs", () => {
    const onError = vi.fn();
    const i18n = createI18n({ onError });

    expect(() => i18n._("missing", { name: "Ada" }, { message: "Hello {name}" })).toThrow(
      /required compiled message/,
    );
    expect(() => i18n._("missing", { name: "Ada" })).toThrow(/required compiled message/);
    expect(onError).not.toHaveBeenCalled();
  });
});
