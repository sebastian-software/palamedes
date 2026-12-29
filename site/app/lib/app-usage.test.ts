import { describe, expect, it } from "vitest";

import {
  APP_USAGE_ENDPOINT,
  MAX_APP_USAGE_BYTES,
  MAX_PUBLIC_SERIES_ROWS,
  MAX_SNAPSHOT_AGE_MS,
  MAX_SNAPSHOT_FUTURE_SKEW_MS,
  fetchPalamedesActivity,
  parseAppUsageSnapshot,
  selectPalamedesActivity,
  shouldFetchLiveAppUsage,
} from "./app-usage";

const NOW = new Date("2026-12-08T12:00:00.000Z");

function makeSnapshot(overrides: Record<string, unknown> = {}) {
  return {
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
        count: "240",
      },
    ],
    ...overrides,
  };
}

function jsonResponse(
  body: unknown,
  { status = 200, headers = {} }: { status?: number; headers?: Record<string, string> } = {},
) {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...headers,
    },
  });
}

describe("parseAppUsageSnapshot", () => {
  it("accepts a valid screened complete-month snapshot and strips unknown extra fields", () => {
    const raw = {
      ...makeSnapshot(),
      unexpected_root_field: "ignored",
      series: [
        {
          month: "2026-11-01",
          tool_id: "palamedes",
          stream: "events",
          metric: "cli.invocation",
          mode: "local",
          state: "available",
          count: "240",
          installation_id: "should-not-pass-through",
        },
      ],
    };

    const parsed = parseAppUsageSnapshot(raw, NOW);
    expect(parsed).toEqual(makeSnapshot());
    expect(Object.keys(parsed ?? {})).toEqual([
      "schema_version",
      "unit",
      "window",
      "count_rounding",
      "snapshot_at",
      "series",
    ]);
    expect(Object.keys(parsed?.series[0] ?? {})).toEqual([
      "month",
      "tool_id",
      "stream",
      "metric",
      "mode",
      "state",
      "count",
    ]);
  });

  it("accepts an empty series as structurally valid", () => {
    const parsed = parseAppUsageSnapshot(makeSnapshot({ series: [] }), NOW);
    expect(parsed?.series).toEqual([]);
  });

  it("accepts the minimum screened cohort count of 20 and large multiples of 10", () => {
    const parsed = parseAppUsageSnapshot(
      makeSnapshot({
        series: [
          {
            month: "2026-11-01",
            tool_id: "palamedes",
            stream: "events",
            metric: "cli.invocation",
            mode: "local",
            state: "available",
            count: "20",
          },
          {
            month: "2026-10-01",
            tool_id: "palamedes",
            stream: "events",
            metric: "cli.invocation",
            mode: "local",
            state: "available",
            count: "1234567890",
          },
        ],
      }),
      NOW,
    );
    expect(parsed?.series.map((row) => row.count)).toEqual(["20", "1234567890"]);
  });

  it("rejects zero, sub-threshold, negative, non-multiple-of-10, and non-string counts", () => {
    const invalidCounts: unknown[] = [
      "0",
      "10",
      "-20",
      "25",
      "241",
      "020",
      "240.0",
      "",
      240,
      0,
      null,
    ];
    for (const count of invalidCounts) {
      const payload = makeSnapshot({
        series: [
          {
            month: "2026-11-01",
            tool_id: "palamedes",
            stream: "events",
            metric: "cli.invocation",
            mode: "local",
            state: "available",
            count,
          },
        ],
      });
      expect(parseAppUsageSnapshot(payload, NOW), `count=${String(count)}`).toBeNull();
    }
  });

  it("rejects unavailable rows with non-null counts", () => {
    for (const count of ["0", "20", "", 0]) {
      const payload = makeSnapshot({
        series: [
          {
            month: "2026-11-01",
            tool_id: "palamedes",
            stream: "events",
            metric: "cli.invocation",
            mode: "local",
            state: "unavailable",
            count,
          },
        ],
      });
      expect(parseAppUsageSnapshot(payload, NOW), `unavailable count=${String(count)}`).toBeNull();
    }
  });

  it("rejects wrong top-level contract fields, duplicate rows, and invalid dimensions", () => {
    const base = makeSnapshot();
    const row = base.series[0]!;
    const variants: unknown[] = [
      null,
      [],
      "not-an-object",
      { ...base, schema_version: 2 },
      { ...base, unit: "active_users" },
      { ...base, window: "rolling_30_days" },
      { ...base, count_rounding: 1 },
      { ...base, snapshot_at: "not-a-timestamp" },
      { ...base, snapshot_at: "2026-12-08" },
      { ...base, series: [row, row] },
      { ...base, series: [{ ...row, month: "2026-12-01" }] },
      { ...base, series: [{ ...row, month: "2027-01-01" }] },
      { ...base, series: [{ ...row, month: "2024-11-01" }] },
      { ...base, series: [{ ...row, month: "2026-11-15" }] },
      { ...base, series: [{ ...row, month: "2026-13-01" }] },
      { ...base, series: [{ ...row, stream: "all" }] },
      { ...base, series: [{ ...row, mode: "all" }] },
      { ...base, series: [{ ...row, state: "pending" }] },
      { ...base, series: [{ ...row, metric: "language.use" }] },
      { ...base, series: [{ ...row, tool_id: "UPPERCASE" }] },
    ];
    for (const variant of variants) {
      expect(parseAppUsageSnapshot(variant, NOW)).toBeNull();
    }
  });

  it("enforces snapshot freshness bounds and rejects stale or far-future snapshots", () => {
    const withinAge = new Date(NOW.getTime() - MAX_SNAPSHOT_AGE_MS + 60_000).toISOString();
    expect(parseAppUsageSnapshot(makeSnapshot({ snapshot_at: withinAge }), NOW)).not.toBeNull();

    const withinFutureSkew = new Date(
      NOW.getTime() + MAX_SNAPSHOT_FUTURE_SKEW_MS - 60_000,
    ).toISOString();
    expect(
      parseAppUsageSnapshot(makeSnapshot({ snapshot_at: withinFutureSkew }), NOW),
    ).not.toBeNull();

    const staleByOneMinute = new Date(NOW.getTime() - MAX_SNAPSHOT_AGE_MS - 60_000).toISOString();
    expect(parseAppUsageSnapshot(makeSnapshot({ snapshot_at: staleByOneMinute }), NOW)).toBeNull();

    const staleBy46Days = new Date(NOW.getTime() - 46 * 24 * 60 * 60 * 1000).toISOString();
    expect(parseAppUsageSnapshot(makeSnapshot({ snapshot_at: staleBy46Days }), NOW)).toBeNull();

    const tooFarInFuture = new Date(
      NOW.getTime() + MAX_SNAPSHOT_FUTURE_SKEW_MS + 60_000,
    ).toISOString();
    expect(parseAppUsageSnapshot(makeSnapshot({ snapshot_at: tooFarInFuture }), NOW)).toBeNull();
  });

  it("rejects series larger than the contract ceiling", () => {
    const rows = Array.from({ length: MAX_PUBLIC_SERIES_ROWS + 1 }, (_, index) => ({
      month: "2026-11-01",
      tool_id: `tool-${index}`,
      stream: "events",
      metric: "cli.invocation",
      mode: "local",
      state: "unavailable",
      count: null,
    }));
    expect(parseAppUsageSnapshot(makeSnapshot({ series: rows }), NOW)).toBeNull();
  });
});

describe("selectPalamedesActivity", () => {
  it("hides empty series rather than presenting zero adoption", () => {
    const snapshot = parseAppUsageSnapshot(makeSnapshot({ series: [] }), NOW)!;
    expect(selectPalamedesActivity(snapshot)).toBeNull();
  });

  it("hides withheld-only (null) Palamedes coverage and other-tool-only series", () => {
    const withheld = parseAppUsageSnapshot(
      makeSnapshot({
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
          {
            month: "2026-11-01",
            tool_id: "palamedes",
            stream: "legacy",
            metric: "cli.invocation",
            mode: "local",
            state: "unavailable",
            count: null,
          },
          {
            month: "2026-11-01",
            tool_id: "ardo",
            stream: "events",
            metric: "cli.invocation",
            mode: "local",
            state: "available",
            count: "120",
          },
        ],
      }),
      NOW,
    )!;
    expect(selectPalamedesActivity(withheld)).toBeNull();
  });

  it("keeps streams and contexts separate, orders newest month first, and surfaces partial coverage", () => {
    const snapshot = parseAppUsageSnapshot(
      makeSnapshot({
        series: [
          {
            month: "2026-10-01",
            tool_id: "palamedes",
            stream: "events",
            metric: "cli.invocation",
            mode: "local",
            state: "available",
            count: "180",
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
            month: "2026-11-01",
            tool_id: "palamedes",
            stream: "legacy",
            metric: "cli.invocation",
            mode: "local",
            state: "unavailable",
            count: null,
          },
          {
            month: "2026-11-01",
            tool_id: "dalo",
            stream: "events",
            metric: "cli.invocation",
            mode: "local",
            state: "available",
            count: "500",
          },
        ],
      }),
      NOW,
    )!;

    const view = selectPalamedesActivity(snapshot);
    expect(view).not.toBeNull();
    expect(view?.windowLabel).toBe("October – November 2026");
    expect(view?.snapshotLabel).toBe("2026-12-08 12:00 UTC");
    expect(view?.monthCount).toBe(2);
    expect(view?.hasPartialCoverage).toBe(true);
    expect(view?.unavailableNotes).toEqual(["Legacy CLI · Local runs"]);
    expect(
      view?.rows.map(({ monthLabel, scopeLabel, state, formattedCount }) => ({
        monthLabel,
        scopeLabel,
        state,
        formattedCount,
      })),
    ).toEqual([
      {
        monthLabel: "November 2026",
        scopeLabel: "Unified CLI · Local runs",
        state: "available",
        formattedCount: "1,240",
      },
      {
        monthLabel: "November 2026",
        scopeLabel: "Unified CLI · CI runs",
        state: "available",
        formattedCount: "60",
      },
      {
        monthLabel: "October 2026",
        scopeLabel: "Unified CLI · Local runs",
        state: "available",
        formattedCount: "180",
      },
      {
        monthLabel: "October 2026",
        scopeLabel: "Unified CLI · CI runs",
        state: "unavailable",
        formattedCount: "Unavailable",
      },
    ]);
  });

  it("formats cross-year windows cleanly and caps display at 12 most recent months", () => {
    const months = Array.from({ length: 14 }, (_, index) => {
      const date = new Date(Date.UTC(2026, 10 - index, 1));
      return {
        month: `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-01`,
        tool_id: "palamedes",
        stream: "events",
        metric: "cli.invocation",
        mode: "local",
        state: "available",
        count: String(20 + index * 10),
      };
    });
    const snapshot = parseAppUsageSnapshot(makeSnapshot({ series: months }), NOW)!;
    const view = selectPalamedesActivity(snapshot);
    expect(view?.monthCount).toBe(12);
    expect(view?.windowLabel).toBe("December 2025 – November 2026");
    expect(view?.rows[0]?.month).toBe("2026-11-01");
    expect(view?.rows.at(-1)?.month).toBe("2025-12-01");
  });
});

describe("fetchPalamedesActivity", () => {
  it("requests the public endpoint with no-store and omits credentials", async () => {
    let seenUrl: string | undefined;
    let seenInit: RequestInit | undefined;
    const fetchImpl: typeof fetch = async (input, init) => {
      seenUrl = String(input);
      seenInit = init;
      return jsonResponse(makeSnapshot());
    };

    const view = await fetchPalamedesActivity({ fetchImpl, now: NOW });
    expect(seenUrl).toBe(APP_USAGE_ENDPOINT);
    expect(seenInit?.cache).toBe("no-store");
    expect(seenInit?.credentials).toBe("omit");
    expect(seenInit?.headers).toEqual({ accept: "application/json" });
    expect(view?.rows).toHaveLength(1);
    expect(view?.rows[0]?.formattedCount).toBe("240");
  });

  it("hides cleanly on HTTP 503 outages, HTTP 404 disabled responses, and network errors", async () => {
    const outage = await fetchPalamedesActivity({
      fetchImpl: async () => jsonResponse({ error: "source_unavailable" }, { status: 503 }),
      now: NOW,
    });
    expect(outage).toBeNull();

    const disabled = await fetchPalamedesActivity({
      fetchImpl: async () => jsonResponse({ error: "not_enabled" }, { status: 404 }),
      now: NOW,
    });
    expect(disabled).toBeNull();

    const networkFailure = await fetchPalamedesActivity({
      async fetchImpl() {
        throw new TypeError("Failed to fetch");
      },
      now: NOW,
    });
    expect(networkFailure).toBeNull();
  });

  it("hides cleanly on malformed JSON, non-JSON content-type, oversized bodies, and stale snapshots", async () => {
    const malformedJson = await fetchPalamedesActivity({
      fetchImpl: async () => jsonResponse("{not valid json"),
      now: NOW,
    });
    expect(malformedJson).toBeNull();

    const wrongContentType = await fetchPalamedesActivity({
      fetchImpl: async () =>
        new Response(JSON.stringify(makeSnapshot()), {
          status: 200,
          headers: { "content-type": "text/html" },
        }),
      now: NOW,
    });
    expect(wrongContentType).toBeNull();

    const oversized = await fetchPalamedesActivity({
      fetchImpl: async () => jsonResponse(" ".repeat(MAX_APP_USAGE_BYTES + 1)),
      now: NOW,
    });
    expect(oversized).toBeNull();

    const stale = await fetchPalamedesActivity({
      fetchImpl: async () =>
        jsonResponse(
          makeSnapshot({
            snapshot_at: new Date(NOW.getTime() - MAX_SNAPSHOT_AGE_MS - 10_000).toISOString(),
          }),
        ),
      now: NOW,
    });
    expect(stale).toBeNull();
  });

  it("returns null immediately when already aborted", async () => {
    let called = false;
    const controller = new AbortController();
    controller.abort();
    const result = await fetchPalamedesActivity({
      async fetchImpl() {
        called = true;
        return jsonResponse(makeSnapshot());
      },
      signal: controller.signal,
      now: NOW,
    });
    expect(result).toBeNull();
    expect(called).toBe(false);
  });
});

describe("shouldFetchLiveAppUsage", () => {
  it("enables automatic live fetches on deployed hosts and skips loopback hosts unless overridden", () => {
    expect(shouldFetchLiveAppUsage("palamedes.dev")).toBe(true);
    expect(shouldFetchLiveAppUsage("preview.palamedes.dev")).toBe(true);
    expect(shouldFetchLiveAppUsage("127.0.0.1")).toBe(false);
    expect(shouldFetchLiveAppUsage("localhost")).toBe(false);
    expect(shouldFetchLiveAppUsage("[::1]")).toBe(false);
    expect(shouldFetchLiveAppUsage("")).toBe(false);
    expect(shouldFetchLiveAppUsage("127.0.0.1", "https://metrics.example/v1/app-usage.json")).toBe(
      true,
    );
  });
});
