/*
 * Headless click-through of the built site (site/build/client). Serves the
 * prerendered output, then crawls every sitemap route, asserts route-heading
 * contracts where they are stable, checks zero console errors, and exercises
 * important interactions. Runs three passes:
 * default, reduced-motion, and JS-disabled.
 *
 * Usage: node scripts/verify-site-routes.mjs  (requires a prior site build)
 */

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "@playwright/test";
import { startSiteStaticServer } from "./site-static-server.mjs";
import { verifyDocOutlines } from "../site/scripts/verify-doc-outlines.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const clientDir = join(repoRoot, "site/build/client");
function portFromEnv(name, fallback) {
  const configured = process.env[name];
  if (configured === undefined) return fallback;
  const port = Number(configured);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(
      `${name} must be an integer between 1 and 65_535, got ${JSON.stringify(configured)}`,
    );
  }
  return port;
}

const PORT = portFromEnv("SITE_VERIFY_PORT", 4102);
const packageScripts = JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8")).scripts;
const browserRuntimeReport = JSON.parse(
  readFileSync(join(repoRoot, "benchmarks/browser-runtime/results.json"), "utf8"),
);
const legacySolidRedirect = readFileSync(
  join(clientDir, "frameworks/solidstart/index.html"),
  "utf8",
);

function hasHtmlTagWithAttributes(html, tagName, expectedAttributes) {
  const tagPattern = new RegExp(`<${tagName}\\b([^>]*)/?>`, "giu");
  const attributePattern = /([^\s"'<>/=]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gu;

  return [...html.matchAll(tagPattern)].some((tagMatch) => {
    const attributes = new Map(
      [...tagMatch[1].matchAll(attributePattern)].map((attributeMatch) => [
        attributeMatch[1].toLowerCase(),
        attributeMatch[2] ?? attributeMatch[3] ?? attributeMatch[4],
      ]),
    );

    return Object.entries(expectedAttributes).every(
      ([name, value]) => attributes.get(name.toLowerCase()) === value,
    );
  });
}

if (
  !hasHtmlTagWithAttributes(legacySolidRedirect, "link", {
    rel: "canonical",
    href: "https://palamedes.dev/frameworks/solid",
  }) ||
  !hasHtmlTagWithAttributes(legacySolidRedirect, "meta", {
    "http-equiv": "refresh",
    content: "0;url=/frameworks/solid",
  })
) {
  throw new Error(
    "verify-site-routes: legacy SolidStart page must redirect and canonicalize to /frameworks/solid",
  );
}

if (packageScripts["bench:e2e"] !== "pnpm benchmark:e2e-workflow") {
  throw new Error("verify-site-routes: pnpm bench:e2e must run the checked end-to-end workflow");
}

/*
 * The home page's figures are read from the guarded data, not repeated here: the
 * race at stop II from bench.ts (itself checked against the report on every
 * build), the runtime size from the retained browser-runtime report.
 */
const realisticMedians = (() => {
  const benchTs = readFileSync(join(repoRoot, "site/app/data/bench.ts"), "utf8");
  const realistic = benchTs.slice(benchTs.indexOf("export const BENCH_REALISTIC"));
  const section = realistic.slice(0, realistic.indexOf("ratios:"));
  const rows = [...section.matchAll(/tool: "([^"]+)",\s*medianMs: ([\d.]+)/gu)].map((match) => ({
    tool: match[1],
    medianMs: Number(match[2]),
  }));
  if (!rows.some((row) => row.tool === "Palamedes")) {
    throw new Error("verify-site-routes: cannot read the BENCH_REALISTIC medians");
  }
  return rows;
})();

/*
 * Prose on the home page states how much longer the other catalog-update tools take as the
 * rounded range in bench.ts (ADR-011), never one run's factor.
 */
const catalogFactorRange = (() => {
  const benchTs = readFileSync(join(repoRoot, "site/app/data/bench.ts"), "utf8");
  const ranges = benchTs.slice(benchTs.indexOf("export const BENCH_FACTOR_RANGES"));
  const bounds = ["fbtee", "lingui", "i18nextCli", "gt"].map((key) => {
    const match = ranges.match(new RegExp(`${key}: \\{ low: (\\d+), high: (\\d+) \\}`, "u"));
    if (!match) throw new Error(`verify-site-routes: cannot read the stated ${key} factor range`);
    return [Number(match[1]), Number(match[2])];
  });
  const low = Math.min(...bounds.map(([value]) => value));
  const high = Math.max(...bounds.map(([, value]) => value));
  return low === high ? `about ${low}×` : `${low}× to ${high}×`;
})();

const ROUTE_EXPECTATIONS = [
  // The homepage is verified through its real structural and interaction
  // checks below. Its marketing headline is intentionally not a test contract.
  { path: "/" },
  { path: "/message-splitting", h1: "Load the view. Load its messages." },
  { path: "/frameworks", h1: "Built for the framework you already use." },
  {
    path: "/frameworks/nextjs",
    h1: "Next.js i18n for the App Router, from server to client.",
  },
  {
    path: "/frameworks/tanstack-start",
    h1: "TanStack Start i18n for routes, server functions, and the client.",
  },
  {
    path: "/frameworks/solid",
    h1: "Solid i18n that stays native to Solid.",
  },
  {
    path: "/frameworks/waku",
    h1: "Waku i18n across React Server and Client Components.",
  },
  {
    path: "/frameworks/react-router",
    h1: "React Router i18n for Framework Mode.",
  },
  {
    path: "/frameworks/remix-v3",
    h1: "Remix i18n, from the request to the browser.",
  },
  {
    path: "/frameworks/vite",
    h1: "Vite i18n for React and Solid, in one plugin.",
  },
  { path: "/frameworks/vue", h1: "Vue i18n, directly in your components." },
  { path: "/frameworks/nuxt", h1: "The same Vue messages, from server to browser." },
  { path: "/frameworks/svelte", h1: "Svelte i18n, directly in your components." },
  { path: "/frameworks/sveltekit", h1: "The same Svelte messages, from server to browser." },
  { path: "/proof", h1: "Claims you can re-run." },
  { path: "/get-started", h1: "Your first working translation." },
  { path: "/compare", h1: "Choose the i18n model you can keep." },
  { path: "/compare/lingui", h1: "The same idea, on an engine" },
  { path: "/compare/fbtee", h1: "Grammar in JSX, or standards" },
  { path: "/compare/i18next", h1: "You already know what the string says." },
  { path: "/compare/next-intl", h1: "frameworks wide." },
  { path: "/compare/react-intl", h1: "Keep the ICU rigor. Lose the provider." },
  { path: "/compare/paraglide", h1: "Smaller bundles. Bigger constraints." },
  { path: "/compare/tolgee", h1: "A runtime key, or the sentence itself." },
  {
    path: "/compare/intlayer",
    h1: "Write the dictionary, or write the sentence.",
  },
  { path: "/guides", h1: "The decisions that actually cost you time." },
  {
    path: "/react-server-components-i18n",
    h1: "i18n for React Server Components, without the workaround.",
  },
  {
    path: "/i18n-performance",
    h1: "Extraction should not be the slow part of your build.",
  },
  {
    path: "/icu-messageformat",
    h1: "'Supports ICU' is not a yes-or-no answer.",
  },
  { path: "/locale-routing", h1: "Five ways to carry a locale." },
  { path: "/blog", h1: "Building i18n tooling in the" },
  {
    path: "/blog/measuring-palamedes-honestly",
    h1: "Measuring Palamedes Honestly",
  },
  { path: "/docs", h1: "Documentation" },
  {
    path: "/docs/first-working-translation",
    h1: "First Working Translation",
  },
  {
    path: "/docs/nextjs-first-run",
    h1: "First Working Translation with Next.js",
  },
  { path: "/docs/platform-support", h1: "Platform Support" },
  { path: "/docs/cli", h1: "CLI Reference" },
  { path: "/docs/rust-applications", h1: "Rust Applications (Experimental)" },
  { path: "/docs/example-screenshots", h1: "Example Screenshots" },
  { path: "/decisions", h1: "Decision Records" },
  {
    path: "/decisions/003-source-string-first-message-identity",
    h1: "ADR-003: Source-String-First Message Identity",
  },
  { path: "/api-reference", h1: "Generated API Reference" },
  { path: "/api-reference/core", h1: "Core" },
  { path: "/api-reference/config", h1: "Config" },
  { path: "/api-reference/config/functions", h1: "Functions" },
  { path: "/api-reference/config/types", h1: "Types" },
];

const IA_DISCOVERY_PATHS = [
  "/architecture",
  "/get-started",
  "/guides",
  "/react-server-components-i18n",
  "/i18n-performance",
  "/icu-messageformat",
  "/locale-routing",
];

const sitemapPaths = readSitemapPaths();
const missingDiscoveryPaths = IA_DISCOVERY_PATHS.filter((path) => !sitemapPaths.includes(path));
if (missingDiscoveryPaths.length > 0) {
  throw new Error(
    `verify-site-routes: sitemap is missing IA routes: ${missingDiscoveryPaths.join(", ")}`,
  );
}

verifyApiReferenceRedirects(sitemapPaths);

const staticServer = process.env.PALAMEDES_SITE_URL
  ? null
  : await startSiteStaticServer({ clientDir, port: PORT });
const baseUrl = process.env.PALAMEDES_SITE_URL ?? staticServer.baseUrl;

if (
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE &&
  !existsSync(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE)
) {
  console.warn(
    `  !! PLAYWRIGHT_CHROMIUM_EXECUTABLE is set but does not exist: ${process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}`,
  );
}

const chromiumExecutable = [
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  "/opt/pw-browsers/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
].find((path) => path && existsSync(path));

const browser = await chromium.launch(
  chromiumExecutable ? { executablePath: chromiumExecutable } : undefined,
);
let failures = 0;

function fail(message) {
  failures += 1;
  console.error(`  !! ${message}`);
}

// Every API reference URL the published site listed must still answer: either
// as a current page or as a static redirect to one. Redirect pages are not
// content, so the sitemap must not list them.
function verifyApiReferenceRedirects(sitemapPaths) {
  const { legacyRoutes, redirects } = JSON.parse(
    readFileSync(join(repoRoot, "site/api-reference-redirects.json"), "utf8"),
  );
  const problems = [];
  for (const route of legacyRoutes) {
    const page = join(clientDir, route.slice(1), "index.html");
    if (!existsSync(page)) {
      problems.push(`${route}: no page or redirect in the build`);
      continue;
    }
    const target = redirects[route];
    if (target === undefined) {
      if (!sitemapPaths.includes(route)) problems.push(`${route}: page missing from sitemap`);
      continue;
    }
    if (sitemapPaths.includes(route)) problems.push(`${route}: sitemap lists a redirect page`);
    if (!readFileSync(page, "utf8").includes(`content="0;url=${target}"`)) {
      problems.push(`${route}: redirect does not point to ${target}`);
    }
    if (!sitemapPaths.includes(target))
      problems.push(`${route}: redirect target ${target} is not a page`);
  }
  if (problems.length > 0) {
    throw new Error(`verify-site-routes: API reference redirects:\n${problems.join("\n")}`);
  }
  console.log(
    `  ok ${legacyRoutes.length} published API reference routes (${Object.keys(redirects).length} redirected)`,
  );
}

// Ardo links to directory-style static pages, adding a slash before a fragment.
function normalizeRouteHref(href) {
  if (!href?.startsWith("/")) return href;
  const [, path, suffix] = /^([^?#]*)(.*)$/u.exec(href);
  return (path.replace(/\/+$/u, "") || "/") + suffix;
}

function routeLinkSelector(href) {
  const [, path, suffix] = /^([^?#]*)(.*)$/u.exec(href);
  return `a[href="${href}"], a[href="${path.replace(/\/+$/u, "")}/${suffix}"]`;
}

function readSitemapPaths() {
  const sitemapPath = join(clientDir, "sitemap.xml");
  if (!existsSync(sitemapPath)) {
    console.error(`missing ${sitemapPath}; run pnpm build:site first`);
    process.exit(1);
  }
  const sitemap = readFileSync(sitemapPath, "utf8");
  const paths = [...sitemap.matchAll(/<loc>https:\/\/palamedes\.dev([^<]+)<\/loc>/gu)]
    .map((match) => match[1])
    .filter((path) => path !== "/404");
  if (paths.length === 0) {
    console.error("sitemap.xml did not contain any palamedes.dev routes");
    process.exit(1);
  }
  return [...new Set(paths)].sort((left, right) => left.localeCompare(right));
}

async function checkRoutes(context, label, { expectHydration }) {
  console.log(`— pass: ${label}`);
  const consoleErrors = [];

  if (!expectHydration) {
    for (const path of sitemapPaths) {
      const page = await context.newPage();
      trackPageErrors(page, () => path, consoleErrors);
      const response = await gotoAndSettle(page, path, { settleMs: 100 });
      if (response?.status() !== 200) {
        fail(`${label} ${path}: expected HTTP 200, got ${response?.status() ?? "no response"}`);
        await page.close();
        continue;
      }
      const bodyText = await page.locator("body").innerText();
      if (bodyText.trim().length === 0) {
        fail(`${label} ${path}: empty body`);
      }
      await page.close();
    }
    console.log(`  ok crawled ${sitemapPaths.length} sitemap routes`);
  }

  for (const route of ROUTE_EXPECTATIONS) {
    const routePage = await context.newPage();
    trackPageErrors(routePage, () => route.path, consoleErrors);
    await gotoAndSettle(routePage, route.path, { settleMs: 1500 });
    const h1 = await routePage.locator("h1").first().textContent();
    if (!h1?.trim()) {
      fail(`${label} ${route.path}: missing heading`);
    } else if (route.h1 && !h1.includes(route.h1)) {
      fail(`${label} ${route.path}: h1 mismatch, got "${h1}"`);
    } else {
      console.log(`  ok ${route.path} — "${h1.trim().slice(0, 48)}"`);
    }
    if (route.path === "/proof" || IA_DISCOVERY_PATHS.includes(route.path)) {
      const expectedUrl = `https://palamedes.dev${route.path}`;
      const metadata = await routePage.evaluate(() => ({
        canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href"),
        ogImage: document.querySelector('meta[property="og:image"]')?.getAttribute("content"),
        ogTitle: document.querySelector('meta[property="og:title"]')?.getAttribute("content"),
        ogUrl: document.querySelector('meta[property="og:url"]')?.getAttribute("content"),
      }));
      if (metadata.canonical !== expectedUrl || metadata.ogUrl !== expectedUrl) {
        fail(`${label} ${route.path}: canonical/OG URL does not match ${expectedUrl}`);
      }
      if (!metadata.ogTitle || !metadata.ogImage?.startsWith("https://palamedes.dev/")) {
        fail(`${label} ${route.path}: Open Graph title or image is missing`);
      }
    }
    if (["/", "/frameworks", "/get-started", "/frameworks/remix-v3"].includes(route.path)) {
      const branding = await routePage.evaluate(() =>
        [
          document.body.textContent,
          document.title,
          document.querySelector('meta[name="description"]')?.content,
        ].join(" "),
      );
      if (/Remix v3/u.test(branding)) {
        fail(`${label} ${route.path}: framework branding must use Remix without a version suffix`);
      }
    }
    if (route.path === "/frameworks") {
      const remixRow = routePage.getByRole("row").filter({
        has: routePage.getByRole("link", { name: "Remix", exact: true }),
      });
      const cells = remixRow.locator("td");
      const linkCounts = await cells.evaluateAll((entries) =>
        entries.map((cell) => cell.querySelectorAll('a[href^="https://"]').length),
      );
      if (JSON.stringify(linkCounts) !== JSON.stringify([1, 4, 4, 4])) {
        fail(
          `${label} /frameworks: Remix must expose all four demos and thirteen locale links, got ${JSON.stringify(linkCounts)}`,
        );
      }
      if ((await remixRow.getByText(/host pending/u).count()) !== 0) {
        fail(`${label} /frameworks: the verified Remix demos must be marked live`);
      }
    }
    await routePage.close();
  }

  const proofPage = await context.newPage();
  trackPageErrors(proofPage, () => "/proof", consoleErrors);
  await gotoAndSettle(proofPage, "/proof", { settleMs: expectHydration ? 500 : 100 });
  await checkProofStructure(proofPage, label);
  if (expectHydration) {
    const performanceHref = await proofPage
      .getByRole("link", { name: "i18n performance", exact: true })
      .getAttribute("href");
    if (normalizeRouteHref(performanceHref) !== "/i18n-performance") {
      fail(`proof ${label}: performance evidence link drifted (${performanceHref ?? "missing"})`);
    }
    await gotoAndSettle(proofPage, "/i18n-performance", { settleMs: 100 });
    await proofPage.goBack({ waitUntil: "networkidle" });
    await proofPage.getByRole("heading", { level: 1, name: "Claims you can re-run." }).waitFor();
    await checkProofStructure(proofPage, `${label} history return`);
    await proofPage.goForward({ waitUntil: "networkidle" });
    await proofPage
      .getByRole("heading", {
        level: 1,
        name: "Extraction should not be the slow part of your build.",
      })
      .waitFor();
  }
  await proofPage.close();

  const page = await context.newPage();
  let currentPath = "(startup)";
  trackPageErrors(page, () => currentPath, consoleErrors);

  if (expectHydration) {
    currentPath = "/";
    await gotoAndSettle(page, "/", { settleMs: 1500 });
    await checkHomeStory(page, label, { expectHydration: true });
    // Comparison pages distinguish measured workflows from dated research.
    // The rival template follows two yarns through four stops, from what the
    // other tool earned to the decision; the opening links straight to that
    // decision. The native-toolchain argument belongs on the hub, not repeated
    // on every rival page.
    const comparePage = await context.newPage();
    trackPageErrors(comparePage, () => "/compare", consoleErrors);
    await gotoAndSettle(comparePage, "/compare", { settleMs: 1500 });
    const ledgerHeaders = await comparePage
      .locator("table")
      .first()
      .locator("thead th")
      .allTextContents();
    if (!ledgerHeaders.includes("Measured") || !ledgerHeaders.includes("Researched")) {
      fail("compare ledger: measured and researched columns missing");
    }
    const noClaim = await comparePage
      .getByText("Not measured — no claim implied.", { exact: true })
      .count();
    if (noClaim === 0) {
      fail("compare ledger: explicit no-claim cell missing");
    }
    const hubShift = await comparePage
      .getByRole("heading", {
        name: "The toolchain already moved. i18n tooling mostly hasn't.",
      })
      .count();
    if (hubShift !== 1) {
      fail("compare hub: native-toolchain explanation missing");
    }
    const rivalPaths = [
      "/compare/lingui",
      "/compare/fbtee",
      "/compare/i18next",
      "/compare/next-intl",
      "/compare/react-intl",
      "/compare/paraglide",
      "/compare/tolgee",
      "/compare/intlayer",
    ];
    for (const path of rivalPaths) {
      await gotoAndSettle(comparePage, path, { settleMs: 1500 });
      const stops = (await comparePage.locator("[data-stop]").allTextContents()).map((text) =>
        text.replace(/^[IVX]+(?:Stop \d+: )?/u, "").trim(),
      );
      if (stops.join("|") !== "Earned|Parted|Daily work|Weighed") {
        fail(`${path}: comparison stops drifted (${stops.join(", ")})`);
      }
      const decisionLink = await comparePage.locator('a[href="#decide"]').count();
      if (decisionLink === 0 || (await comparePage.locator("#decide").count()) !== 1) {
        fail(`${path}: the opening must link to the decision`);
      }
      if (
        (await comparePage.getByRole("heading", { name: /Pick Palamedes when/u }).count()) !== 1
      ) {
        fail(`${path}: missing Palamedes decision path`);
      }
      if ((await comparePage.locator("[data-faq-list] li").count()) !== 5) {
        fail(`${path}: expected five comparison-specific FAQs`);
      }
      const faqSchemaCount = await comparePage
        .locator('script[type="application/ld+json"]')
        .evaluateAll(
          (scripts) =>
            scripts
              .map((script) => JSON.parse(script.textContent ?? "{}"))
              .filter((entry) => entry["@type"] === "FAQPage")
              .flatMap((entry) => entry.mainEntity ?? []).length,
        );
      if (faqSchemaCount !== 5) {
        fail(`${path}: FAQ schema must match the five visible questions`);
      }
    }
    const repeatedShift = await comparePage
      .getByRole("heading", {
        name: "The toolchain already moved. i18n tooling mostly hasn't.",
      })
      .count();
    if (repeatedShift > 0) {
      fail("rival template: repeated shift or obsolete section remains");
    }
    await comparePage.close();
    // The verified framework matrix on /frameworks renders all 40 cells.
    currentPath = "/frameworks";
    await gotoAndSettle(page, "/frameworks", { settleMs: 1000 });
    const cells = await page.locator("table").first().locator("tbody td").count();
    if (cells !== 40) {
      fail(`framework matrix: expected 40 cells, got ${cells}`);
    }
    // Get-started keeps the diagram, stack picker, and forward route as distinct
    // numbered sections. Each stack gives the package caveat its own numbered
    // step immediately after the install command.
    currentPath = "/get-started";
    await gotoAndSettle(page, "/get-started", { settleMs: 1500 });
    await checkGetStartedStructure(page, label);
    const reactTab = page.getByRole("tab", { name: "Vite + React" });
    const solidTab = page.getByRole("tab", { name: "Vite + Solid" });
    await reactTab.focus();
    await page.keyboard.press("ArrowRight");
    if (!(await solidTab.evaluate((element) => element === document.activeElement))) {
      fail(`get-started ${label}: ArrowRight did not focus the Solid stack tab`);
    }
    await page.keyboard.press("Enter");
    if ((await solidTab.getAttribute("aria-selected")) !== "true") {
      fail(`get-started ${label}: Enter did not select the focused Solid stack tab`);
    }
    const solidVisible = await page.getByText("@solidjs/vite-plugin").first().isVisible();
    if (!solidVisible) {
      fail("get-started: Solid tab did not reveal Solid setup");
    }
    await page.getByRole("tab", { name: "Next.js" }).click();
    const nextVisible = await page.getByText("@palamedes/next-plugin").first().isVisible();
    if (!nextVisible) {
      fail("get-started: Next.js tab did not reveal Next setup");
    }
    // Client-side nav via the top navigation. With viewTransition the URL
    // updates before the render commits, so wait for the target heading.
    await page.getByRole("banner").getByRole("link", { name: "Architecture", exact: true }).click();
    try {
      await page
        .getByRole("heading", { level: 1, name: "One model, from your code to every runtime." })
        .waitFor({ timeout: 5000 });
    } catch {
      fail("client-side navigation to /architecture failed");
    }

    // Regression for #863: generated docs must survive a marketing-to-docs
    // client transition as well as history navigation and reload. The issue
    // presented as a failed dynamic import followed by an invalid hook call in
    // ArdoPageDataProvider, both of which are captured by trackPageErrors.
    currentPath = "/";
    await gotoAndSettle(page, "/", { settleMs: 500 });
    await page.getByRole("banner").getByRole("link", { name: "Docs", exact: true }).click();
    currentPath = "/docs";
    await page.getByRole("heading", { level: 1, name: "Documentation" }).waitFor();
    await page
      .getByRole("article")
      .getByRole("link", { name: "First Working Translation" })
      .first()
      .click();
    await page.waitForURL(
      (url) => url.pathname.replace(/\/+$/u, "") === "/docs/first-working-translation",
    );
    currentPath = "/docs/first-working-translation";
    await page.getByRole("heading", { level: 1, name: /First Working Translation/u }).waitFor();
    await page.goBack({ waitUntil: "networkidle" });
    currentPath = "/docs";
    await page.getByRole("heading", { level: 1, name: "Documentation" }).waitFor();
    await page.goForward({ waitUntil: "networkidle" });
    currentPath = "/docs/first-working-translation";
    await page.getByRole("heading", { level: 1, name: /First Working Translation/u }).waitFor();
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("heading", { level: 1, name: /First Working Translation/u }).waitFor();

    // The guide hub remains the active resource for direct topic entry and
    // browser history, while search still reaches the generated docs index.
    currentPath = "/icu-messageformat";
    await gotoAndSettle(page, "/icu-messageformat", { settleMs: 500 });
    const guidesNavigation = page
      .getByRole("banner")
      .getByRole("link", { name: "Guides", exact: true });
    if ((await guidesNavigation.getAttribute("aria-current")) !== "page") {
      fail("topic navigation: Guides is not exposed as the current resource");
    }
    await guidesNavigation.click();
    currentPath = "/guides";
    await page.getByRole("heading", { level: 1, name: /decisions that actually cost/u }).waitFor();
    await page.locator(routeLinkSelector("/react-server-components-i18n")).first().click();
    currentPath = "/react-server-components-i18n";
    await page.getByRole("heading", { level: 1, name: /React Server Components/u }).waitFor();
    await page.goBack({ waitUntil: "networkidle" });
    currentPath = "/guides";
    await page.getByRole("heading", { level: 1, name: /decisions that actually cost/u }).waitFor();
    await page.goForward({ waitUntil: "networkidle" });
    currentPath = "/react-server-components-i18n";
    await page.getByRole("heading", { level: 1, name: /React Server Components/u }).waitFor();

    // Search lives in the bar under the header on document pages.
    currentPath = "/docs";
    await gotoAndSettle(page, "/docs", { settleMs: 500 });
    await page.getByRole("button", { name: "Search", exact: true }).click();
    const search = page
      .getByRole("dialog", { name: "Search", exact: true })
      .getByRole("combobox", { name: "Search" });
    await search.fill("First Working Translation");
    const searchResults = page.getByRole("listbox", { name: "Search results" });
    await searchResults.getByRole("option").first().waitFor();
    if ((await searchResults.getByRole("option").count()) === 0) {
      fail("header search: expected a result for First Working Translation");
    }
  } else {
    // The story, its figures, the weave of demos, and the questions are static HTML.
    currentPath = "/";
    await gotoAndSettle(page, "/", { settleMs: 100 });
    await checkHomeStory(page, label, { expectHydration: false });
    const firstLevelNavigation = await page
      .getByRole("banner")
      .getByRole("navigation")
      .getByRole("link")
      .allTextContents();
    if (firstLevelNavigation.join("|") !== "Frameworks|Architecture|Guides|Docs|GitHub") {
      fail(`no-JS: first-level navigation drifted (${firstLevelNavigation.join(", ")})`);
    }
    currentPath = "/get-started";
    await gotoAndSettle(page, "/get-started", { settleMs: 100 });
    await checkGetStartedStructure(page, label);
    currentPath = "/guides";
    await gotoAndSettle(page, "/guides", { settleMs: 100 });
    const guideTopicLinks = await page
      .locator(
        [
          "/react-server-components-i18n",
          "/i18n-performance",
          "/icu-messageformat",
          "/locale-routing",
        ]
          .map(routeLinkSelector)
          .join(", "),
      )
      .count();
    if (guideTopicLinks !== 4) {
      fail(`no-JS: guides hub expected four topic links, got ${guideTopicLinks}`);
    }
  }

  if (consoleErrors.length > 0) {
    fail(`${label}: console errors: ${consoleErrors.slice(0, 3).join(" | ")}`);
  }
  await page.close();
}

/*
 * The home page follows one sentence from the component to the reader. These
 * are the parts it must keep, with and without JavaScript: the two ways in,
 * the stops in order, figures that match the guarded data, a live demo for
 * every framework and strategy, the comparison cards, and the questions.
 */
async function checkHomeStory(page, label, { expectHydration }) {
  const where = `home ${label}`;
  const story = await page.evaluate(() => {
    const text = (element) => element?.textContent.replaceAll(/\s+/gu, " ").trim() ?? null;
    const order = [
      "written",
      "collected",
      "translated",
      "compiled",
      "shipped",
      "weight",
      "read",
      "woven",
      "demos",
      "elsewhere",
      "later",
      "machine",
      "others",
      "agent",
      "questions",
    ];
    const stops = order.map((id) => document.getElementById(id));
    return {
      h1: text(document.querySelector("h1")),
      ways: [...document.querySelectorAll(".opening a")].map((link) => [
        text(link),
        link.getAttribute("href"),
      ]),
      stopsInOrder:
        stops.every(Boolean) &&
        stops.every(
          (stop, index) =>
            index === 0 ||
            stops[index - 1].compareDocumentPosition(stop) & Node.DOCUMENT_POSITION_FOLLOWING,
        ),
      missingStops: order.filter((id, index) => !stops[index]),
      race: [...document.querySelectorAll(".race li")].map((row) => [
        text(row.querySelector(".race-tool")),
        text(row.querySelector(".race-val")),
      ]),
      claim: text(document.querySelector(".measure-claim")),
      runtime: text(document.querySelector("#weight .size-also")),
      weave: [...document.querySelectorAll("table.weave tbody tr")].map((row) => ({
        guide: row.querySelector("th a")?.getAttribute("href"),
        name: text(row.querySelector("th")),
        demos: [...row.querySelectorAll("td")].map(
          (cell) => cell.querySelector('a[href^="https://"]')?.getAttribute("href") ?? null,
        ),
      })),
      cards: [...document.querySelectorAll(".cards .card__name a")].map((link) =>
        link.getAttribute("href"),
      ),
      questions: document.querySelectorAll("button.askq").length,
      answers: document.querySelectorAll(".bubble--faq[popover]").length,
    };
  });

  if (story.h1 !== "Just write the sentence.")
    fail(`${where}: opening heading drifted (${story.h1})`);
  const ways = Object.fromEntries(story.ways);
  if (
    normalizeRouteHref(ways["Find your starting point"]) !== "/frameworks" ||
    ways["Follow the sentence ↓"] !== "#written"
  ) {
    fail(`${where}: the opening must lead to /frameworks and into the story`);
  }
  if (!story.stopsInOrder) {
    fail(`${where}: stops missing or out of order (${story.missingStops.join(", ")})`);
  }

  const expectedRace = [...realisticMedians]
    .sort((a, b) => a.medianMs - b.medianMs)
    .map((row) => {
      const ms = Math.round(row.medianMs);
      return ms < 1000
        ? `${ms.toLocaleString("en-US")} ms`
        : `${(row.medianMs / 1000).toFixed(1)} s`;
    });
  if (JSON.stringify(story.race.map(([, value]) => value)) !== JSON.stringify(expectedRace)) {
    fail(`${where}: the race must show the guarded medians (${JSON.stringify(story.race)})`);
  }
  if (story.race[0]?.[0] !== "Palamedes") fail(`${where}: Palamedes must lead the race`);
  if (!story.claim?.includes(`took ${catalogFactorRange} as long`)) {
    fail(`${where}: the race copy must state the rounded factor range (${story.claim})`);
  }

  const core = browserRuntimeReport.treeShakenProfiles.find((profile) => profile.id === "core");
  const coreSize = core && `${(core.bytes.gzip / 1000).toFixed(1)} kB`;
  if (!coreSize || !story.runtime?.includes(`The core is ${coreSize} gzipped`)) {
    fail(`${where}: the runtime size must match the retained report (${story.runtime})`);
  }

  if (story.weave.length !== 10) fail(`${where}: expected ten frameworks in the weave`);
  for (const row of story.weave) {
    if (!row.guide?.startsWith("/frameworks/")) fail(`${where}: ${row.name} needs its guide`);
    if (row.demos.length !== 4 || row.demos.some((href) => !href)) {
      fail(`${where}: ${row.name} needs a live demo for each of the four strategies`);
    }
  }
  if (story.weave.find((row) => row.name === "Remix")?.guide !== "/frameworks/remix-v3") {
    fail(`${where}: Remix must lead to its guide`);
  }

  const rivals = [
    "lingui",
    "i18next",
    "next-intl",
    "react-intl",
    "fbtee",
    "paraglide",
    "tolgee",
    "intlayer",
  ].map((slug) => `/compare/${slug}`);
  if (JSON.stringify(story.cards.map(normalizeRouteHref)) !== JSON.stringify(rivals)) {
    fail(`${where}: comparison cards drifted (${story.cards.join(", ")})`);
  }
  if (story.questions !== 12 || story.answers !== 12) {
    fail(`${where}: expected twelve short questions with their answers`);
  }

  // A question opens its answer: a native popover without JavaScript, beside
  // the question with it. Escape closes it and returns focus to the question.
  const question = page.getByRole("button", { name: "Is it ready for production use?" });
  await question.scrollIntoViewIfNeeded();
  await question.click();
  const answer = page.locator("#faq-1");
  if (!(await answer.evaluate((element) => element.matches(":popover-open")))) {
    fail(`${where}: the first question did not open its answer`);
  }
  if (expectHydration) {
    const [questionBox, answerBox] = await Promise.all([
      question.boundingBox(),
      answer.boundingBox(),
    ]);
    if (
      page.viewportSize().width >= 1024 &&
      (!questionBox || !answerBox || answerBox.x < questionBox.x + questionBox.width)
    ) {
      fail(`${where}: the answer must open beside its question`);
    }
  }
  await page.keyboard.press("Escape");
  if (await answer.evaluate((element) => element.matches(":popover-open"))) {
    fail(`${where}: Escape did not close the answer`);
  }
  if (
    expectHydration &&
    !(await question.evaluate((element) => element === document.activeElement))
  ) {
    fail(`${where}: closing the answer must return focus to its question`);
  }
}

async function checkProofStructure(page, label) {
  const command = page.getByText("pnpm bench:e2e", { exact: true });
  if ((await command.count()) !== 2) {
    fail(`proof ${label}: expected the short re-run command in the hero and honest note`);
  }

  const corpusLedger = page.getByRole("region", {
    name: "Cold, warm, and same-scope benchmark summary",
  });
  const headers = (await corpusLedger.getByRole("columnheader").allTextContents()).map((text) =>
    text.trim(),
  );
  const expectedHeaders = ["Corpus", "Palamedes cold", "Palamedes warm", "Same-scope tools"];
  if (!expectedHeaders.every((header, index) => headers[index]?.startsWith(header))) {
    fail(`proof ${label}: corpus ledger columns drifted (${headers.join(", ")})`);
  }
  if ((await corpusLedger.getByRole("row").count()) !== 4) {
    fail(`proof ${label}: expected one header and three corpus rows`);
  }
  const environmentHeader = await page
    .getByText(/ runner \(.+\) · Node v\d+\.\d+\.\d+ · median of \d+/u)
    .count();
  if (environmentHeader !== 1) {
    fail(`proof ${label}: BENCH_META environment header missing or duplicated`);
  }

  const decisionLedger = page.getByRole("region", { name: "Architecture decision ledger" });
  const decisionHeadings = (
    await decisionLedger.locator(":scope > div").first().locator("span").allTextContents()
  )
    .join(" ")
    .replaceAll(/\s+/gu, " ")
    .trim();
  if (decisionHeadings !== "No. Decision Status") {
    fail(`proof ${label}: decision ledger headings drifted (${decisionHeadings})`);
  }
  if ((await decisionLedger.locator("ol > li").count()) === 0) {
    fail(`proof ${label}: decision ledger has no numbered records`);
  }

  const emphasisRails = page.locator('[data-note="emphasis"]');
  if (
    (await emphasisRails.count()) !== 2 ||
    (await emphasisRails.getByText("Honest note", { exact: true }).count()) !== 1 ||
    (await emphasisRails.getByText("Exact boundary", { exact: true }).count()) !== 1
  ) {
    fail(`proof ${label}: honest-note or exact-boundary emphasis note drifted`);
  }
  if ((await page.getByText(/5[- ]minute/u).count()) > 0) {
    fail(`proof ${label}: completion-time promise returned`);
  }
}

async function checkGetStartedStructure(page, label) {
  // Each chapter stop reads "<numeral>Stop <n>: <name>"; compare the spoken part.
  const sectionNumbers = (await page.locator("[data-stop]").allTextContents()).map((text) =>
    text.replace(/^[IVX]+/u, "").trim(),
  );
  const expectedSections = ["Stop 1: The loop", "Stop 2: Choose a host", "Stop 3: Next"];
  if (sectionNumbers.join("|") !== expectedSections.join("|")) {
    fail(`get-started ${label}: numbered sections drifted (${sectionNumbers.join(", ")})`);
  }

  const visiblePanel = page.getByRole("tabpanel").first();
  const listItems = visiblePanel.getByRole("listitem");
  const expectedSteps = [
    { number: "01", heading: "Install" },
    { number: "02", heading: "Use the scoped packages" },
    { number: "03", heading: "Configure" },
  ];
  for (const [index, expected] of expectedSteps.entries()) {
    const item = listItems.nth(index);
    const numberCount = await item.getByText(expected.number, { exact: true }).count();
    const headingCount = await item
      .getByRole("heading", { name: expected.heading, exact: true })
      .count();
    if (numberCount !== 1 || headingCount !== 1) {
      fail(
        `get-started ${label}: step ${index + 1} order drifted (number ${numberCount}, heading ${headingCount})`,
      );
    }
  }
  const listItemCount = await listItems.count();
  if (listItemCount !== 7) {
    fail(`get-started ${label}: expected seven guided steps, got ${listItemCount}`);
  }
  if ((await listItems.nth(1).getByText("Package boundary", { exact: true }).count()) !== 1) {
    fail(`get-started ${label}: package boundary rail is missing from step 02`);
  }

  const frameworkHrefs = await page
    .getByRole("link", { name: "Choose your framework", exact: true })
    .evaluateAll((links) => links.map((link) => link.getAttribute("href")))
    .then((hrefs) => hrefs.map(normalizeRouteHref));
  if (
    !frameworkHrefs.includes("#install") ||
    (await page.locator("#loop").count()) !== 1 ||
    (await page.locator("#install").count()) !== 1
  ) {
    fail(`get-started ${label}: manual setup must reach the preserved install anchor`);
  }

  const skillHref = await page
    .getByRole("link", { name: "Set up with your agent", exact: true })
    .getAttribute("href");
  const localeHref = await page
    .getByRole("link", { name: "Explore locale architecture", exact: true })
    .getAttribute("href");
  if (
    !frameworkHrefs.includes("/frameworks") ||
    normalizeRouteHref(localeHref) !== "/locale-routing" ||
    normalizeRouteHref(skillHref) !== "/docs/agent-skill"
  ) {
    fail(`get-started ${label}: framework, locale, or agent setup route is missing`);
  }
}

async function checkGetStartedTextResize(browser) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  const response = await gotoAndSettle(page, "/get-started", { settleMs: 1500 });
  if (response?.status() !== 200) {
    fail(
      `get-started 390px/200% text: expected HTTP 200, got ${response?.status() ?? "no response"}`,
    );
    await context.close();
    return;
  }

  await page.addStyleTag({ content: ":root { font-size: 200% !important; }" });
  await page.waitForTimeout(100);

  const metrics = await page.evaluate(() => ({
    contentWidth: document.documentElement.scrollWidth,
    rootFontSize: Number.parseFloat(getComputedStyle(document.documentElement).fontSize),
    tabLabels: [...document.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent?.trim()),
    tabs: [...document.querySelectorAll('[role="tab"]')].map((tab) => {
      const rect = tab.getBoundingClientRect();
      return { height: rect.height, left: rect.left, right: rect.right, width: rect.width };
    }),
    viewportWidth: document.documentElement.clientWidth,
  }));

  if (metrics.rootFontSize !== 32) {
    fail(`get-started 390px/200% text: expected 32px root font, got ${metrics.rootFontSize}px`);
  }
  if (metrics.contentWidth > metrics.viewportWidth + 1) {
    fail(
      `get-started 390px/200% text: horizontal overflow ${metrics.contentWidth}px > ${metrics.viewportWidth}px`,
    );
  }
  const expectedLabels = ["Vite + React", "Vite + Solid", "Next.js"];
  if (metrics.tabLabels.join("|") !== expectedLabels.join("|")) {
    fail(`get-started 390px/200% text: tab source order drifted (${metrics.tabLabels.join(", ")})`);
  }
  for (const [index, box] of metrics.tabs.entries()) {
    if (
      box.left < -1 ||
      box.right > metrics.viewportWidth + 1 ||
      box.width < 44 ||
      box.height < 44
    ) {
      fail(
        `get-started 390px/200% text: tab ${index + 1} is not viewport-contained and 44px reachable (${JSON.stringify(box)})`,
      );
    }
  }

  const reactTab = page.getByRole("tab", { name: "Vite + React" });
  const solidTab = page.getByRole("tab", { name: "Vite + Solid" });
  const nextTab = page.getByRole("tab", { name: "Next.js" });
  await reactTab.focus();
  await page.keyboard.press("ArrowRight");
  if (!(await solidTab.evaluate((element) => element === document.activeElement))) {
    fail("get-started 390px/200% text: ArrowRight did not reach the Solid tab");
  }
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowRight");
  if (!(await nextTab.evaluate((element) => element === document.activeElement))) {
    fail("get-started 390px/200% text: ArrowRight did not reach the wrapped Next.js tab");
  }
  const focusStyle = await nextTab.evaluate((element) => {
    const style = getComputedStyle(element);
    return { outlineStyle: style.outlineStyle, outlineWidth: style.outlineWidth };
  });
  if (focusStyle.outlineStyle === "none" || focusStyle.outlineWidth === "0px") {
    fail("get-started 390px/200% text: wrapped Next.js tab has no visible keyboard focus");
  }
  await page.keyboard.press("Enter");
  if ((await nextTab.getAttribute("aria-selected")) !== "true") {
    fail("get-started 390px/200% text: Enter did not select the wrapped Next.js tab");
  }
  if (!(await page.getByText("@palamedes/next-plugin").first().isVisible())) {
    fail("get-started 390px/200% text: wrapped Next.js tab did not reveal its panel");
  }

  console.log(
    `  get-started 390px/200% text: ${metrics.contentWidth}px content, all tabs keyboard-reachable`,
  );
  await context.close();
}

async function checkProofViewport(browser, width, { textScale = 1 } = {}) {
  const label = `proof ${width}px${textScale === 2 ? "/200% text" : ""}`;
  const context = await browser.newContext({ viewport: { width, height: 844 } });
  const page = await context.newPage();
  const response = await gotoAndSettle(page, "/proof", { settleMs: 500 });
  if (response?.status() !== 200) {
    fail(`${label}: expected HTTP 200, got ${response?.status() ?? "no response"}`);
    await context.close();
    return;
  }
  if (textScale === 2) {
    await page.addStyleTag({ content: ":root { font-size: 200% !important; }" });
    await page.waitForTimeout(100);
  }

  const copyButton = page.getByRole("button", { name: "Copy command: pnpm bench:e2e" });
  const corpusLedger = page.getByRole("region", {
    name: "Cold, warm, and same-scope benchmark summary",
  });
  const metrics = await page.evaluate(() => ({
    contentWidth: document.documentElement.scrollWidth,
    rootFontSize: Number.parseFloat(getComputedStyle(document.documentElement).fontSize),
    viewportWidth: document.documentElement.clientWidth,
  }));
  if (metrics.contentWidth > metrics.viewportWidth + 1) {
    fail(`${label}: horizontal overflow ${metrics.contentWidth}px > ${metrics.viewportWidth}px`);
  }
  if (textScale === 2 && metrics.rootFontSize !== 32) {
    fail(`${label}: expected 32px root font, got ${metrics.rootFontSize}px`);
  }

  const copyBox = await copyButton.boundingBox();
  if (!copyBox || copyBox.height < 44 || copyBox.x < -1 || copyBox.x + copyBox.width > width + 1) {
    fail(`${label}: copy control is not viewport-contained and at least 44px tall`);
  }
  const ledgerMetrics = await corpusLedger.evaluate((element) => ({
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
  }));
  if (ledgerMetrics.scrollWidth <= ledgerMetrics.clientWidth) {
    fail(`${label}: wide corpus ledger is not exposed as a local scroll region`);
  }
  await corpusLedger.focus();
  const initialScroll = await corpusLedger.evaluate((element) => element.scrollLeft);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(100);
  if ((await corpusLedger.evaluate((element) => element.scrollLeft)) <= initialScroll) {
    fail(`${label}: keyboard did not scroll the focused corpus ledger`);
  }

  console.log(`  ${label}: responsive ledger and copy control passed`);
  await context.close();
}

async function checkHomepageSetupViewport(browser, width) {
  const context = await browser.newContext({
    viewport: { width, height: 844 },
  });
  const page = await context.newPage();
  const response = await gotoAndSettle(page, "/", { settleMs: 1500 });
  if (response?.status() !== 200) {
    fail(`home ${width}px: expected HTTP 200, got ${response?.status() ?? "no response"}`);
  } else {
    const metrics = await page.evaluate(() => {
      const start = [...document.querySelectorAll(".opening a")].find(
        (link) => link.textContent.trim() === "Find your starting point",
      );
      return {
        contentWidth: document.documentElement.scrollWidth,
        viewportWidth: document.documentElement.clientWidth,
        viewportHeight: window.innerHeight,
        startBottom: start ? Math.round(start.getBoundingClientRect().bottom) : null,
      };
    });
    if (metrics.startBottom === null || metrics.startBottom > metrics.viewportHeight) {
      fail(`home ${width}px: "Find your starting point" is outside the first viewport`);
    }
    if (metrics.contentWidth > metrics.viewportWidth + 1) {
      fail(
        `home ${width}px: horizontal overflow ${metrics.contentWidth}px > ${metrics.viewportWidth}px`,
      );
    }
    console.log(`  homepage ${width}px: starting point visible at ${metrics.startBottom}px`);
  }
  await context.close();
}

async function checkNativeDocsOutline(browser) {
  verifyDocOutlines(clientDir);
  for (const javaScriptEnabled of [true, false]) {
    const context = await browser.newContext({
      javaScriptEnabled,
      viewport: { width: 390, height: 844 },
    });
    const page = await context.newPage();
    await gotoAndSettle(page, "/docs/configuration", { settleMs: 100 });
    const details = page
      .locator("details")
      .filter({ has: page.locator("summary", { hasText: "Page outline" }) });
    const summary = details.locator("summary");
    await summary.focus();
    await page.keyboard.press("Enter");
    if (!(await details.evaluate((element) => element.open)))
      fail("native outline: keyboard disclosure did not open");
    await details.getByRole("link", { name: "Other Data Formats", exact: true }).click();
    if (new URL(page.url()).hash !== "#other-data-formats")
      fail("native outline: heading navigation failed");
    await context.close();
  }
}

function trackPageErrors(page, getPath, consoleErrors) {
  page.on("pageerror", (error) => {
    consoleErrors.push(`${getPath()}: ${error.message}`);
  });
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(`${getPath()}: ${message.text()}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 400) {
      consoleErrors.push(`${getPath()}: HTTP ${response.status()} ${response.url()}`);
    }
  });
}

async function gotoAndSettle(page, path, { settleMs }) {
  const response = await page.goto(`${baseUrl}${path}`);
  await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(settleMs);
  return response;
}

async function checkDecisionRedirects() {
  const redirects = JSON.parse(
    readFileSync(join(repoRoot, "site/decision-redirects.json"), "utf8"),
  );
  const context = await browser.newContext();
  try {
    for (const [source, target] of Object.entries(redirects)) {
      const response = await context.request.get(`${baseUrl}/decisions/${source}/`);
      const html = await response.text();
      if (
        response.status() !== 200 ||
        !html.includes(`content="0;url=/decisions/${target}"`) ||
        !html.includes(`rel="canonical" href="https://palamedes.dev/decisions/${target}"`)
      ) {
        fail(`decision redirect: ${source} must lead directly to ${target}`);
      }
    }
  } finally {
    await context.close();
  }

  const [source, target] = Object.entries(redirects)[0];
  for (const javaScriptEnabled of [true, false]) {
    const redirectContext = await browser.newContext({ javaScriptEnabled });
    try {
      const page = await redirectContext.newPage();
      await page.goto(`${baseUrl}/decisions/${source}/`);
      await page.waitForURL(`${baseUrl}/decisions/${target}`);
      const heading = await page.locator("h1").first().textContent();
      if (!heading?.startsWith(`ADR-${target.slice(0, 3)}:`)) {
        fail(`decision redirect: wrong destination heading with JavaScript ${javaScriptEnabled}`);
      }
    } finally {
      await redirectContext.close();
    }
  }
  console.log(
    `  ${Object.keys(redirects).length} decision redirects verified; JS and no-JS navigation passed`,
  );
}

await checkDecisionRedirects();
await checkRoutes(await browser.newContext(), "default", {
  expectHydration: true,
});
await checkRoutes(await browser.newContext({ reducedMotion: "reduce" }), "reduced-motion", {
  expectHydration: true,
});
await checkRoutes(await browser.newContext({ javaScriptEnabled: false }), "no-js", {
  expectHydration: false,
});
await checkGetStartedTextResize(browser);
await checkProofViewport(browser, 320);
await checkProofViewport(browser, 390);
await checkProofViewport(browser, 430);
await checkProofViewport(browser, 390, { textScale: 2 });
await checkHomepageSetupViewport(browser, 320);
await checkHomepageSetupViewport(browser, 390);
await checkNativeDocsOutline(browser);

await browser.close();
await staticServer?.close();

if (failures > 0) {
  console.error(`verify-site-routes: ${failures} failure(s)`);
  process.exit(1);
}
console.log("verify-site-routes: all checks passed");
