/*
 * Headless browser verification of the live app-tracking activity display on
 * /proof against the built site (site/build/client). Exercises real client
 * fetching, DOM rendering, WCAG 2.2 AA accessibility (axe-core), responsive
 * reflow, and all outage / empty / withheld / malformed / stale fallbacks.
 *
 * Usage: node site/scripts/verify-app-usage.mjs  (requires a prior site build)
 */

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "@playwright/test";
import axe from "axe-core";

import { startSiteStaticServer } from "../../scripts/site-static-server.mjs";

const siteRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const server = await startSiteStaticServer({
  clientDir: process.env.PALAMEDES_SITE_CLIENT_DIR ?? resolve(siteRoot, "build/client"),
  port: Number(process.env.SITE_APP_USAGE_PORT ?? 4119),
});
const executablePath = [
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  "/opt/pw-browsers/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
].find((path) => path && existsSync(path));
const browser = await chromium.launch({
  headless: true,
  ...(executablePath ? { executablePath } : {}),
});

const ORIGIN = "https://palamedes.dev";
const FEED_URL = "https://metrics.sebastian-software.com/v1/app-usage.json";

function recentCompleteMonths(now = new Date()) {
  const newest = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const previous = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 2, 1));
  const toMonth = (date) =>
    `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-01`;
  return { newest: toMonth(newest), previous: toMonth(previous) };
}

function validPayload(now = new Date()) {
  const { newest, previous } = recentCompleteMonths(now);
  return {
    schema_version: 1,
    unit: "reported_observations",
    window: "complete_utc_months",
    count_rounding: 10,
    snapshot_at: now.toISOString(),
    series: [
      {
        month: newest,
        tool_id: "palamedes",
        stream: "events",
        metric: "cli.invocation",
        mode: "local",
        state: "available",
        count: "1240",
      },
      {
        month: newest,
        tool_id: "palamedes",
        stream: "events",
        metric: "cli.invocation",
        mode: "ci",
        state: "available",
        count: "60",
      },
      {
        month: previous,
        tool_id: "palamedes",
        stream: "events",
        metric: "cli.invocation",
        mode: "local",
        state: "available",
        count: "240",
      },
      {
        month: previous,
        tool_id: "palamedes",
        stream: "events",
        metric: "cli.invocation",
        mode: "ci",
        state: "unavailable",
        count: null,
      },
      {
        month: newest,
        tool_id: "palamedes",
        stream: "legacy",
        metric: "cli.invocation",
        mode: "local",
        state: "unavailable",
        count: null,
      },
    ],
  };
}

async function openProof({ viewport = { width: 1440, height: 1000 }, local = false, onFeed }) {
  const context = await browser.newContext({ viewport });
  let feedRequests = 0;
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (route.request().url() === FEED_URL) {
      feedRequests += 1;
      await onFeed(route);
      return;
    }
    if (url.hostname === "palamedes.dev") {
      const response = await route.fetch({
        url: `${server.baseUrl}${url.pathname}${url.search}`,
        maxRetries: 2,
      });
      await route.fulfill({ response });
      return;
    }
    if (url.hostname === "127.0.0.1") {
      await route.continue();
      return;
    }
    await route.abort();
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.goto(`${local ? server.baseUrl : ORIGIN}/proof`, { waitUntil: "networkidle" });
  return { context, page, pageErrors, requests: () => feedRequests };
}

async function closeContext(context) {
  await context.unrouteAll({ behavior: "wait" });
  await context.close();
}

try {
  // 1. Valid screened complete-month response across desktop and mobile + WCAG 2.2 AA
  for (const viewport of [
    { width: 1440, height: 1000 },
    { width: 390, height: 844 },
  ]) {
    const payload = validPayload();
    const run = await openProof({
      viewport,
      async onFeed(route) {
        await route.fulfill({
          status: 200,
          headers: {
            "content-type": "application/json; charset=utf-8",
            "cache-control": "no-store",
            "access-control-allow-origin": "*",
          },
          body: JSON.stringify(payload),
        });
      },
    });
    const section = run.page.locator("#cli-activity");
    await section.waitFor({ state: "visible" });
    assert.equal(run.requests(), 1);
    assert.deepEqual(run.pageErrors, []);

    const text = await section.innerText();
    assert.ok(text.includes("Rounded monthly CLI observations"));
    assert.ok(text.includes("1,240"));
    assert.ok(text.includes("60"));
    assert.ok(text.includes("240"));
    assert.ok(text.includes("Unavailable"));
    assert.ok(text.includes("Legacy CLI · Local runs"));
    assert.ok(text.includes("separate from npm package downloads"));

    const timeAttr = await section.locator("time").getAttribute("datetime");
    assert.equal(timeAttr, payload.snapshot_at);

    const telemetryHref = await section
      .getByRole("link", { name: "Metric definition & limits" })
      .getAttribute("href");
    assert.match(telemetryHref ?? "", /^\/docs\/telemetry\/?$/u);

    await run.page.addScriptTag({ content: axe.source });
    const a11y = await run.page.evaluate(async () =>
      globalThis.axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] },
      }),
    );
    assert.deepEqual(
      a11y.violations.map((v) => `${v.id} (${v.nodes.length})`),
      [],
      `axe violations at ${viewport.width}px`,
    );

    const layout = await run.page.evaluate(() => ({
      viewportWidth: document.documentElement.clientWidth,
      contentWidth: document.documentElement.scrollWidth,
    }));
    assert.ok(
      layout.contentWidth <= layout.viewportWidth + 1,
      `horizontal overflow at ${viewport.width}px: ${JSON.stringify(layout)}`,
    );
    await closeContext(run.context);
  }

  // 2. All unavailable / empty / withheld / malformed / invalid / stale / network-failure cases hide cleanly
  const hiddenCases = [
    [
      "503 outage",
      async (route) =>
        route.fulfill({
          status: 503,
          headers: { "content-type": "application/json", "access-control-allow-origin": "*" },
          body: JSON.stringify({ error: "source_unavailable" }),
        }),
    ],
    [
      "404 disabled",
      async (route) =>
        route.fulfill({
          status: 404,
          headers: { "content-type": "application/json", "access-control-allow-origin": "*" },
          body: JSON.stringify({ error: "not_enabled" }),
        }),
    ],
    ["network failure", async (route) => route.abort("failed")],
    [
      "empty series",
      async (route) =>
        route.fulfill({
          status: 200,
          headers: { "content-type": "application/json", "access-control-allow-origin": "*" },
          body: JSON.stringify({ ...validPayload(), series: [] }),
        }),
    ],
    [
      "withheld null coverage",
      async (route) => {
        const base = validPayload();
        await route.fulfill({
          status: 200,
          headers: { "content-type": "application/json", "access-control-allow-origin": "*" },
          body: JSON.stringify({
            ...base,
            series: base.series.map((row) => ({ ...row, state: "unavailable", count: null })),
          }),
        });
      },
    ],
    [
      "malformed JSON",
      async (route) =>
        route.fulfill({
          status: 200,
          headers: { "content-type": "application/json", "access-control-allow-origin": "*" },
          body: "{broken",
        }),
    ],
    [
      "invalid count zero",
      async (route) => {
        const base = validPayload();
        base.series[0].count = "0";
        await route.fulfill({
          status: 200,
          headers: { "content-type": "application/json", "access-control-allow-origin": "*" },
          body: JSON.stringify(base),
        });
      },
    ],
    [
      "stale snapshot",
      async (route) => {
        const base = validPayload();
        base.snapshot_at = new Date(Date.now() - 46 * 24 * 60 * 60 * 1000).toISOString();
        await route.fulfill({
          status: 200,
          headers: { "content-type": "application/json", "access-control-allow-origin": "*" },
          body: JSON.stringify(base),
        });
      },
    ],
  ];

  for (const [label, onFeed] of hiddenCases) {
    const run = await openProof({ onFeed });
    await run.page.waitForTimeout(150);
    assert.equal(run.requests(), 1, `${label}: expected live fetch`);
    assert.equal(
      await run.page.locator("#cli-activity").count(),
      0,
      `${label}: activity section must stay hidden`,
    );
    assert.equal(
      await run.page.locator("[data-app-tracking-activity]").count(),
      0,
      `${label}: activity ledger must stay hidden`,
    );
    assert.deepEqual(run.pageErrors, [], `${label}: must not throw page errors`);
    await closeContext(run.context);
  }

  // 3. Loopback host stays quiet without firing external requests
  const localRun = await openProof({
    local: true,
    async onFeed() {
      throw new Error("loopback host must not fetch the live external feed by default");
    },
  });
  await localRun.page.waitForTimeout(150);
  assert.equal(localRun.requests(), 0);
  assert.equal(await localRun.page.locator("#cli-activity").count(), 0);
  assert.deepEqual(localRun.pageErrors, []);
  await closeContext(localRun.context);

  console.log(
    "verify-app-usage: live render, WCAG 2.2 AA (desktop & mobile), outage/empty/withheld/malformed/stale fallbacks, and loopback guard passed.",
  );
} finally {
  for (const instance of browser.contexts()) await closeContext(instance);
  await browser.close();
  await server.close();
}
