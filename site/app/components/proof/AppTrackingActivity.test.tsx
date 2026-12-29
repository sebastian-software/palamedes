import { createElement } from "ardo/react";
import { renderToStaticMarkup } from "ardo/react-dom/server";
import { describe, expect, it } from "vitest";

import { parseAppUsageSnapshot, selectPalamedesActivity } from "~/lib/app-usage";

import { AppTrackingActivity, AppTrackingActivityLedger } from "./AppTrackingActivity";

const NOW = new Date("2026-12-08T12:00:00.000Z");

describe("AppTrackingActivity", () => {
  it("renders nothing on SSR or when no verified activity exists", () => {
    expect(renderToStaticMarkup(createElement(AppTrackingActivity))).toBe("");
    expect(
      renderToStaticMarkup(createElement(AppTrackingActivity, { initialActivity: null })),
    ).toBe("");
    expect(renderToStaticMarkup(createElement(AppTrackingActivityLedger, { activity: null }))).toBe(
      "",
    );
  });

  it("renders rounded monthly observations, window, freshness, and limits link with accessible table markup", () => {
    const snapshot = parseAppUsageSnapshot(
      {
        schema_version: 1,
        unit: "reported_observations",
        window: "complete_utc_months",
        count_rounding: 10,
        snapshot_at: NOW.toISOString(),
        series: [
          {
            month: "2026-11-01",
            tool_id: "palamedes",
            stream: "events",
            metric: "cli.invocation",
            mode: "local",
            state: "available",
            count: "1240",
          },
          {
            month: "2026-11-01",
            tool_id: "palamedes",
            stream: "events",
            metric: "cli.invocation",
            mode: "ci",
            state: "available",
            count: "60",
          },
          {
            month: "2026-10-01",
            tool_id: "palamedes",
            stream: "events",
            metric: "cli.invocation",
            mode: "local",
            state: "available",
            count: "240",
          },
          {
            month: "2026-10-01",
            tool_id: "palamedes",
            stream: "events",
            metric: "cli.invocation",
            mode: "ci",
            state: "unavailable",
            count: null,
          },
          {
            month: "2026-11-01",
            tool_id: "palamedes",
            stream: "legacy",
            metric: "cli.invocation",
            mode: "local",
            state: "unavailable",
            count: null,
          },
        ],
      },
      NOW,
    )!;
    const activity = selectPalamedesActivity(snapshot);
    expect(activity).not.toBeNull();

    const html = renderToStaticMarkup(
      createElement(AppTrackingActivity, { initialActivity: activity }),
    );

    // Heading & landmark hierarchy
    expect(html).toContain('id="cli-activity"');
    expect(html).toContain("<h2");
    expect(html).toContain("<h3");
    expect(html).toContain('role="region"');
    expect(html).toContain('tabindex="0"');

    // Table semantics
    expect(html).toContain("<caption");
    expect(html).toContain('scope="col"');
    expect(html).toContain('scope="row"');

    // Exact figures, separate contexts, and withheld/unavailable cell (never "0")
    expect(html).toContain("1,240");
    expect(html).toContain("60");
    expect(html).toContain("240");
    expect(html).toContain("Unified CLI");
    expect(html).toContain("Local runs");
    expect(html).toContain("CI runs");
    expect(html).toContain("Unavailable");
    expect(html).toContain("Legacy CLI · Local runs");

    // Window & freshness timestamp
    expect(html).toContain("October – November 2026");
    expect(html).toMatch(
      new RegExp(`<time dateTime="${NOW.toISOString()}">2026-12-08 12:00 UTC</time>`, "iu"),
    );

    // Precise metric language, npm separation, and telemetry/contract links
    expect(html).toContain("Rounded monthly CLI observations");
    expect(html).toContain("rounded monthly observations");
    expect(html).toContain("separate from npm package downloads");
    expect(html).toMatch(/href="\/docs\/telemetry\/?"/u);
    expect(html).toContain(
      'href="https://github.com/sebastian-software/app-tracking/blob/main/docs/monthly-history.md"',
    );
    expect(html).not.toContain('data-note="emphasis"');
  });

  it("hides completely when only empty or withheld Palamedes coverage exists", () => {
    const emptySnapshot = parseAppUsageSnapshot(
      {
        schema_version: 1,
        unit: "reported_observations",
        window: "complete_utc_months",
        count_rounding: 10,
        snapshot_at: NOW.toISOString(),
        series: [],
      },
      NOW,
    )!;
    const withheldSnapshot = parseAppUsageSnapshot(
      {
        schema_version: 1,
        unit: "reported_observations",
        window: "complete_utc_months",
        count_rounding: 10,
        snapshot_at: NOW.toISOString(),
        series: [
          {
            month: "2026-11-01",
            tool_id: "palamedes",
            stream: "events",
            metric: "cli.invocation",
            mode: "local",
            state: "unavailable",
            count: null,
          },
        ],
      },
      NOW,
    )!;

    expect(
      renderToStaticMarkup(
        createElement(AppTrackingActivity, {
          initialActivity: selectPalamedesActivity(emptySnapshot),
        }),
      ),
    ).toBe("");
    expect(
      renderToStaticMarkup(
        createElement(AppTrackingActivity, {
          initialActivity: selectPalamedesActivity(withheldSnapshot),
        }),
      ),
    ).toBe("");
  });
});
