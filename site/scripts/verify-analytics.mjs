import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { startSiteStaticServer } from "../../scripts/site-static-server.mjs";

const siteRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const server = await startSiteStaticServer({
  clientDir: process.env.PALAMEDES_SITE_CLIENT_DIR ?? resolve(siteRoot, "build/client"),
  port: Number(process.env.SITE_ANALYTICS_PORT ?? 4118),
});
const executablePath = [
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
].find((path) => path && existsSync(path));
const browser = await chromium.launch({
  headless: true,
  ...(executablePath ? { executablePath } : {}),
});
const origin = "https://palamedes.dev";
const playerSelector = 'iframe[src^="https://player.mediadelivery.net/embed/"]';

// A transport fixture; the installed SDK is also checked during activation.
const sdkFixture = `
window.__events = JSON.parse(sessionStorage.getItem('analytics-fixture-events') ?? '[]');
function record(name, properties) {
  window.__events.push({name, properties});
  sessionStorage.setItem('analytics-fixture-events', JSON.stringify(window.__events));
}
window.rybbit = {
  event: record,
  pageview: () => record('pageview', {page: location.pathname}),
};
`;
const playerFixture = `<!doctype html><html><body><p>Player protocol fixture</p><script>
const subscriptions = new Map();
window.emit = (event, value) => {
  const listener = subscriptions.get(event);
  if (listener) parent.postMessage(JSON.stringify({context:'player.js', event, value, listener}), '${origin}');
};
addEventListener('message', ({data}) => {
  const message = JSON.parse(data);
  if (message.method === 'addEventListener') subscriptions.set(message.value, message.listener);
  if (message.method === 'removeEventListener') subscriptions.delete(message.value);
  if (message.method === 'getPaused') parent.postMessage(JSON.stringify({context:'player.js', event:'getPaused', value:false, listener:message.listener}), '${origin}');
});
parent.postMessage(JSON.stringify({context:'player.js', event:'ready'}), '${origin}');
</script></body></html>`;

async function context({ disabled = false, blocked = false, local = false } = {}) {
  const instance = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  let sdkRequests = 0;
  await instance.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (route.request().resourceType() === "script" && url.searchParams.has("siteId")) {
      sdkRequests++;
      if (blocked) return route.abort();
      assert.ok(url.searchParams.get("siteId"), "SDK request must carry the configured site ID");
      // Exercise document navigation before the asynchronous SDK is ready.
      await new Promise((resolve) => setTimeout(resolve, 250));
      return route.fulfill({ contentType: "application/javascript", body: sdkFixture });
    }
    if (url.hostname === "palamedes.dev") {
      const response = await route.fetch({
        url: `${server.baseUrl}${url.pathname}${url.search}`,
        // Retry connection resets from the local fixture proxy, not HTTP failures.
        maxRetries: 2,
      });
      return route.fulfill({ response });
    }
    if (url.hostname === "player.mediadelivery.net") {
      return route.fulfill({ contentType: "text/html", body: playerFixture });
    }
    if (url.hostname === "127.0.0.1") return route.continue();
    return route.abort();
  });
  if (disabled) await instance.addInitScript(() => localStorage.setItem("disable-rybbit", "true"));
  const page = await instance.newPage();
  await page.goto(local ? server.baseUrl : origin, { waitUntil: "networkidle" });
  return { instance, page, requests: () => sdkRequests };
}

async function closeContext(instance) {
  // Finish fixture proxy responses before context shutdown disposes them.
  await instance.unrouteAll({ behavior: "wait" });
  await instance.close();
}

async function events(page, name) {
  return page.evaluate(
    (eventName) => (window.__events ?? []).filter((event) => event.name === eventName),
    name,
  );
}

async function waitForVisit(page) {
  // Static navigation changes the URL before the fixture SDK restores its events.
  await page.waitForFunction(
    (pathname) =>
      (window.__events ?? []).some(
        ({ name, properties }) => name === "pageview" && properties.page === pathname,
      ),
    new URL(page.url()).pathname,
  );
}

try {
  const active = await context();
  const { page } = active;
  assert.equal(
    active.requests(),
    1,
    "Build the site with VITE_RYBBIT_SCRIPT_URL and VITE_RYBBIT_SITE_ID before this check (use the test values in site/analytics.md)",
  );
  assert.deepEqual(
    (await events(page, "pageview")).map(({ properties }) => properties.page),
    ["/"],
  );
  await page.evaluate(() => {
    history.pushState(history.state, "", "/?search=private#anchor");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await page.waitForTimeout(600);
  assert.equal((await events(page, "pageview")).length, 1, "Query/anchor changes aren't visits");
  await page.evaluate(() => {
    history.replaceState(history.state, "", "/");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });

  // The visitor's card at stop VI: the seat count is a plain button, the language a demo event.
  await page.locator('[data-analytics-id="visitor-seats-1"]').click();
  assert.equal((await events(page, "button_click")).at(-1).properties.control, "visitor-seats-1");
  await page.locator('[data-analytics-id="visitor-locale-fr"]').click();
  assert.deepEqual(
    (await events(page, "demo_locale")).map(({ properties }) => properties.value),
    ["fr"],
  );
  assert.equal(
    (await events(page, "button_click")).length,
    1,
    "A custom action must not also send a generic button event",
  );

  // The film: nothing from the video host until it is asked for, and one start per page visit,
  // whichever of the three links opens it and however often.
  assert.equal(await page.locator(playerSelector).count(), 0);
  for (const control of [
    "homepage-film-open-photo",
    "homepage-film-open-top",
    "homepage-film-open",
  ]) {
    await page.locator(`[data-analytics-id="${control}"]`).click();
    assert.equal((await events(page, "film_open")).at(-1).properties.control, control);
    await page.frameLocator(playerSelector).getByText("Player protocol fixture").waitFor();
    const player = page.frames().find((candidate) => candidate.url().includes("mediadelivery.net"));
    await player.waitForFunction(() => typeof window.emit === "function");
    for (const seconds of [0, 0.05, 0.1]) {
      await player.evaluate(
        (at) => window.emit("timeupdate", { seconds: at, duration: 100 }),
        seconds,
      );
      await page.waitForTimeout(20);
    }
    await page.waitForFunction(() =>
      (window.__events ?? []).some(({ name }) => name === "video_start"),
    );
    await page.keyboard.press("Escape");
    await page.locator(playerSelector).waitFor({ state: "detached" });
  }
  const starts = await events(page, "video_start");
  assert.equal(starts.length, 1, "Reopening the film must preserve per-visit deduplication");
  assert.equal(starts[0].properties.placement, "homepage-film");

  // Leave the home page through the header and come back: the restored page is a new visit.
  await page.getByRole("banner").getByRole("link", { name: "Docs", exact: true }).click();
  await page.waitForURL((url) => url.pathname.replace(/\/+$/u, "") === "/docs");
  // Each static document hydrates before its analytics effect reports the visit.
  // Wait for that visit before navigating back, including on slower CI runners.
  await waitForVisit(page);
  const docsPath = new URL(page.url()).pathname;
  await page.goBack();
  await page.waitForURL(`${origin}/`);
  await page.waitForFunction(() => {
    const views = (window.__events ?? []).filter(({ name }) => name === "pageview");
    return views.length >= 3 && views.at(-1).properties.page === "/";
  });
  await page.locator('[data-analytics-id="visitor-seats-1"]').click();
  assert.equal(
    (await events(page, "button_click")).filter(
      ({ properties }) => properties.control === "visitor-seats-1",
    ).length,
    2,
  );
  assert.equal(
    await page.locator("script[data-site-id]").count(),
    1,
    "Each document installs one SDK",
  );
  assert.deepEqual(
    (await events(page, "pageview")).map(({ properties }) => properties.page),
    ["/", docsPath, "/"],
  );

  await page.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })),
  );
  assert.equal(
    (await events(page, "pageview")).length,
    4,
    "A BFCache restoration begins a new visit",
  );

  await page.goto(`${origin}/get-started`, { waitUntil: "networkidle" });
  await page.getByRole("tab", { name: "Vite + Solid", exact: true }).click();
  await page.waitForFunction(() =>
    (window.__events ?? []).some(({ name }) => name === "tab_select"),
  );
  assert.equal((await events(page, "tab_select")).length, 1);
  await page.getByRole("tab", { name: "Vite + Solid", exact: true }).press("ArrowRight");
  await page.keyboard.press("Enter");
  await page.waitForFunction(
    () => (window.__events ?? []).filter(({ name }) => name === "tab_select").length === 2,
  );
  await page.mouse.move(1300, 600);
  await page.mouse.wheel(0, 20_000);
  await page.waitForFunction(() =>
    (window.__events ?? []).some(({ name }) => name === "scroll_depth"),
  );
  const depths = await events(page, "scroll_depth");
  assert.equal(new Set(depths.map(({ properties }) => properties.percent)).size, depths.length);

  await page.goto(`${origin}/message-splitting`, { waitUntil: "networkidle" });
  const parentSdkRequests = active.requests();
  const demo = page.frameLocator('iframe[title="Live message splitting demo"]');
  await demo.getByRole("button", { name: "Projects", exact: true }).click();
  assert.equal((await events(page, "demo_interaction")).length, 1);
  assert.equal(
    active.requests(),
    parentSdkRequests,
    "The embedded demo must not load an additional SDK",
  );
  await demo.getByRole("link", { name: "Français" }).click();
  await demo.getByRole("button", { name: "Billing", exact: true }).click();
  assert.equal((await events(page, "demo_interaction")).at(-1).properties.locale, "fr");
  await closeContext(active.instance);

  // Search lives on the document pages; the home page has none.
  const searching = await context();
  await waitForVisit(searching.page);
  await searching.page.goto(`${origin}/docs/`);
  await waitForVisit(searching.page);
  const docsSearchPath = new URL(searching.page.url()).pathname;
  await searching.page.getByRole("button", { name: "Search", exact: true }).click();
  const search = searching.page
    .getByRole("dialog", { name: "Search", exact: true })
    .getByRole("combobox");
  await search.fill("catalog");
  await searching.page.getByRole("option").first().waitFor();
  await search.press("Enter");
  await searching.page.waitForURL((url) => url.pathname !== docsSearchPath);
  await waitForVisit(searching.page);
  assert.equal((await events(searching.page, "search_use")).length, 1);
  assert.equal((await events(searching.page, "search_result")).length, 1);
  assert.ok(
    !JSON.stringify(await events(searching.page, "search_use")).includes("catalog"),
    "Search text must not enter the payload",
  );
  await closeContext(searching.instance);

  for (const width of [1440, 390]) {
    const navigation = await context();
    await waitForVisit(navigation.page);
    await navigation.page.setViewportSize({ width, height: 844 });
    const banner = navigation.page.getByRole("banner");
    if (width === 390) {
      await banner.locator("summary", { hasText: "Menu" }).click();
    }
    await banner
      .getByRole("link", { name: "Frameworks", exact: true })
      .filter({ visible: true })
      .click();
    await navigation.page.waitForURL((url) => url.pathname.replace(/\/+$/u, "") === "/frameworks");
    await waitForVisit(navigation.page);
    assert.equal(
      (await events(navigation.page, "link_click")).at(-1).properties.control,
      "primary-nav-/frameworks",
    );
    await closeContext(navigation.instance);
  }

  for (const options of [{ disabled: true }, { local: true }, { blocked: true }]) {
    const fixture = await context(options);
    await fixture.page.locator('[data-analytics-id="visitor-seats-1"]').click();
    await fixture.page.locator('[data-analytics-id="homepage-film-open"]').click();
    await fixture.page.frameLocator(playerSelector).getByText("Player protocol fixture").waitFor();
    assert.equal(fixture.requests(), options.blocked ? 1 : 0);
    await closeContext(fixture.instance);
  }
  console.log(
    "Site analytics: static visits, BFCache restoration, semantic events, iframe events, video deduplication, opt-out, local exclusion, and blocked SDK verified with an isolated sink.",
  );
} finally {
  for (const instance of browser.contexts()) await closeContext(instance);
  await browser.close();
  await server.close();
}
