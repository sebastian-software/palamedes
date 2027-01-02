import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { CATALOG_UPDATE_KEYS, displayFactorRange } from "./bench";
import { compareHref, RACE, RUNTIME, WEAVE } from "./home";

describe("home page figures", () => {
  it("draws the race from the realistic benchmark, fastest first", () => {
    expect(RACE.rows[0]?.tool).toBe("Palamedes");
    const values = RACE.rows.map((row) => Number.parseFloat(row.width));
    expect(values).toEqual([...values].sort((a, b) => a - b));
    expect(values.at(-1)).toBe(100);
  });

  it("states the other tools as the rounded range, over the same tools", () => {
    expect(RACE.others.count).toBe(CATALOG_UPDATE_KEYS.length);
    expect(RACE.others.factor).toBe(displayFactorRange(...CATALOG_UPDATE_KEYS));
    expect(RACE.others.factor).toMatch(/^(about \d+×|\d+× to \d+×)$/u);
  });

  it("names the report's warm-up runs", () => {
    const report = readFileSync(
      new URL("../../../benchmarks/e2e-workflow/results/latest.md", import.meta.url),
      "utf8",
    );
    expect(report).toContain(`Warmup: ${RACE.warmup}\n`);
  });

  it("places the scale where each second ends a bar", () => {
    const slowest = RACE.rows.at(-1);
    expect(RACE.scale[0]).toEqual({ label: "0", left: "0.00%" });
    expect(RACE.scale.length).toBeGreaterThan(1);
    expect(RACE.scale.length).toBeLessThanOrEqual(6);
    expect(Number.parseFloat(RACE.scale.at(-1)?.left ?? "")).toBeLessThanOrEqual(100);
    expect(slowest?.width).toBe("100.00%");
  });

  it("states the runtime size in kB", () => {
    expect(RUNTIME.core).toMatch(/^\d+\.\d kB$/u);
    expect(RUNTIME.react).toMatch(/^\d+\.\d kB$/u);
  });

  // The prose under the cards names these four of the eight as measured.
  it("races exactly the compared tools the prose names", () => {
    const measured = ["Lingui", "React Intl", "fbtee", "i18next-cli"];
    const others = ["next-intl", "Paraglide", "Tolgee", "Intlayer"];
    const raced = RACE.rows.map((row) => row.tool.toLowerCase());
    for (const tool of measured) expect(raced).toContain(tool.toLowerCase());
    for (const tool of others) expect(raced).not.toContain(tool.toLowerCase());
  });

  it("links every card to its comparison", () => {
    for (const slug of [
      "lingui",
      "i18next",
      "next-intl",
      "react-intl",
      "fbtee",
      "paraglide",
      "tolgee",
      "intlayer",
    ]) {
      expect(compareHref(slug)).toBe(`/compare/${slug}`);
    }
  });

  it("weaves every framework with every strategy", () => {
    expect(WEAVE).toHaveLength(10);
    for (const row of WEAVE) {
      expect(row.cells.map((cell) => cell.strategy)).toEqual([
        "cookie",
        "route",
        "subdomain",
        "domain",
      ]);
    }
  });
});
