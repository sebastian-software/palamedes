import { FrameworkPage } from "~/components/frameworks/FrameworkPage";
import type { FrameworkLanding, FrameworkStory } from "~/data/framework-landing";
import { docsHref, NPM, repoHref } from "~/data/links";
import { frameworkMeta } from "~/lib/meta";

const page: FrameworkLanding = {
  name: "TanStack Start",
  path: "/frameworks/tanstack-start",
  eyebrow: "TanStack Start i18n · TypeScript",
  metaTitle: "TanStack Start i18n with TypeScript | Palamedes",
  metaDescription:
    "Add i18n to TanStack Start routes and server functions with TypeScript macros, PO catalogs, a Vite integration, and verified locale switching.",
  headline: "TanStack Start i18n for routes, server functions, and the client.",
  lede: "Palamedes connects TanStack Start's type-safe router and server functions to one source-string-first translation workflow. Locale routing stays in TanStack; macro transforms, catalogs, diagnostics, and runtime access stay coherent across the request.",
  primary: {
    label: "Open the TanStack Start demo",
    href: "https://tanstack-route.examples.palamedes.dev/en",
  },
  secondary: {
    label: "Browse the TypeScript source",
    href: repoHref("examples/tanstack-route", "tree"),
  },
  facts: [
    {
      label: "Integration",
      value: "@palamedes/vite-plugin",
      note: "Transforms macros before the React and Start pipeline.",
    },
    {
      label: "Verified against",
      value: "React Start 1.169.4",
      note: "With TanStack Router 1.170.46 and Vite 8.2.4.",
    },
    {
      label: "Server model",
      value: "Server Functions",
      note: "Request data activates the matching server runtime.",
    },
    {
      label: "Locale models",
      value: "4 examples",
      note: "Cookie, route, subdomain, and top-level domain.",
    },
  ],
  problem: {
    title: "A typed locale route is useful only when the server function speaks the same locale.",
    lede: "TanStack Router can model localized URLs precisely. An i18n integration still has to carry that decision into SSR, server functions, browser hydration, and later client interactions without turning the router into a translation store.",
    points: [
      "Route params and locale redirects need to stay type-safe without coupling message catalogs to route generation.",
      "Each server function must activate the locale for its own request before a translated macro executes.",
      "The client runtime must follow navigation and switching while keeping the server-rendered language stable during hydration.",
    ],
  },
  approach: {
    title: "Let TanStack own navigation and Palamedes own translation semantics.",
    lede: "The integration composes at the Vite and request boundaries. It does not replace TanStack Router's route tree, rewrites, params, or metadata APIs.",
    points: [
      {
        title: "A normal Vite plugin",
        body: "The Palamedes plugin runs in the existing TanStack Start toolchain and compiles TypeScript macros plus imported PO catalogs.",
      },
      {
        title: "Explicit server activation",
        body: "The server request middleware resolves the locale and supplies isolated request state over shared immutable catalogs. Server functions then use the same t macro as application code.",
      },
      {
        title: "Router-native locale URLs",
        body: "Use required, optional, or rewritten locale params in TanStack Router. Palamedes follows the resolved locale instead of prescribing the URL.",
      },
    ],
  },
  code: {
    label: "vite.config.ts + server-functions.ts",
    caption: "The Vite adapter and server function meet at one runtime contract.",
    source: `// vite.config.ts
import { tanstackStart } from "@tanstack/react-start/plugin/vite"
import react from "@vitejs/plugin-react"
import { palamedes } from "@palamedes/vite-plugin"

export default {
  plugins: [
    tanstackStart(),
    palamedes(),
    react(),
  ],
}

// src/start.ts
import { createIsomorphicFn, createStart } from "@tanstack/react-start"
import { createTanStackServerI18nRequestMiddleware } from "@palamedes/tanstack"

const i18nMiddleware = createIsomorphicFn().server(() =>
  createTanStackServerI18nRequestMiddleware({
    async resolveLocale(request) {
      const { resolveLocaleFromRequest } = await import("./lib/i18n.server")
      return resolveLocaleFromRequest(request)
    },
  }),
)()!

export const startInstance = createStart(() => ({
  requestMiddleware: [i18nMiddleware],
}))

// src/lib/server-functions.ts
import { createServerFn } from "@tanstack/react-start"
import { t } from "@palamedes/core/macro"
import { getI18n } from "@palamedes/runtime"

export const getStatus = createServerFn({ method: "GET" })
  .handler(async () => {
    const locale = getI18n().locale
    return t\`Server function confirmed locale \${locale}.\`
  })`,
    note: "resolveLocaleFromRequest() is the checked example's application policy. The adapter shares compiled server catalogs and delivers active-locale browser fragments automatically. Locale switches navigate to a new document.",
  },
  strategies: {
    matrixSlug: "tanstack",
    lede: "TanStack Router supports several localized URL patterns, including optional path params and rewrites. The Palamedes matrix keeps message handling identical while each example changes only the locale-resolution strategy.",
  },
  proof: {
    title: "Verified across the initial request and a later server-function call.",
    lede: "The browser flow checks more than rendered text. It proves that route resolution, client switching, and server work agree on one active locale.",
    facts: [
      {
        label: "Routing",
        value: "Redirect checked",
        note: "Accept-Language reaches the configured locale URL.",
      },
      {
        label: "Initial response",
        value: "SSR checked",
        note: "Localized content is present before client interaction.",
      },
      {
        label: "Server behavior",
        value: "Function checked",
        note: "A later server function returns translated output.",
      },
      {
        label: "Evidence",
        value: "4 app shapes",
        note: "Every locale strategy has source and CI coverage.",
      },
    ],
  },
  boundary: {
    title: "Palamedes translates content; TanStack Router still localizes URLs.",
    body: "Route rewrites, translated pathnames, alternate links, and metadata remain application or router concerns. Palamedes supplies locale helpers and translated messages without taking ownership of the route tree.",
    link: {
      label: "Read the locale strategy guide",
      href: docsHref("locale-strategies"),
    },
  },
  faq: [
    {
      q: "Does this verification include Solid Start?",
      a: "TanStack Start is verified with React Start 1.169.4. Solid is verified separately through the Solid 2 Start Mode/Nitro demos. Both families are executable integration tests covering SSR, hydration, navigation, locale changes, and catalog recovery. TanStack Solid Start is outside the v2 scope; these examples do not establish support for that combination.",
    },
    {
      q: "Does Palamedes replace TanStack Router's i18n routing patterns?",
      a: "No. Keep locale params, rewrites, redirects, and links in TanStack Router. Palamedes turns the locale resolved by those routes into the active catalog for server and client code.",
    },
    {
      q: "Can Palamedes translate TanStack Start server functions?",
      a: "Yes. Validate or normalize the locale at the server-function boundary, activate a request-local i18n instance, and use the same transformed macros as the rest of the application.",
    },
    {
      q: "Does it work with server-side rendering?",
      a: "Yes. The example matrix verifies localized SSR output and then checks client switching plus a localized server-function response.",
    },
    {
      q: "How does this compare with Paraglide in the TanStack guide?",
      a: "Paraglide offers a generated, typesafe message API and dedicated URL-localization helpers. Palamedes uses source-string-first PO or FCL catalogs, macro-style authoring, a native catalog toolchain, and one runtime model shared with its other supported hosts.",
    },
  ],
  related: [
    { label: "React Router i18n in Framework Mode", href: "/frameworks/react-router" },
    { label: "Vite i18n for React and Solid", href: "/frameworks/vite" },
    { label: "Next.js App Router i18n", href: "/frameworks/nextjs" },
  ],
  finalCta: {
    headline: "Keep TanStack's route types and add a coherent translation toolchain.",
    primary: {
      label: "Open the live route demo",
      href: "https://tanstack-route.examples.palamedes.dev/en",
    },
    secondary: {
      label: "View @palamedes/vite-plugin",
      href: NPM("@palamedes/vite-plugin"),
    },
  },
};

// Commands follow docs/api/tanstack.md; config and entry are from examples/tanstack-route.
const story: FrameworkStory = {
  carved: "TanStack Start i18n",
  follow: "You picked one thread. This is where a request takes it.",
  stops: [
    { place: "Build", point: 0, holds: 0, show: "vite.config.ts" },
    { place: "Server function", point: 1, holds: 1, show: "src/lib/server-functions.ts" },
    { place: "Route", point: 2, holds: 2 },
  ],
  mark: "Server function confirmed locale",
  visitor: {
    lang: "de",
    line: "Serverfunktion bestätigte Sprache de.",
    about: "from a server function",
  },
  catalog: {
    name: "src/locales/de.po",
    about: "the entry the visitor sees",
    code: `#: src/lib/server-functions.ts
msgid "Server function confirmed locale {locale}."
+msgstr "Serverfunktion bestätigte Sprache {locale}."`,
  },
  install: [
    "pnpm add @palamedes/core @palamedes/runtime @palamedes/tanstack @tanstack/react-start",
  ],
  config: {
    name: "palamedes.yaml",
    about: "your languages, and where the catalogs live",
    code: `locales: [en, de, es, fr]
source-locale: en
catalogs:
  - path: src/locales/{locale}
    include: [src]`,
  },
  guide: { label: "The TanStack Start guide", href: docsHref("api/tanstack") },
};

export const handle = { layout: "bare" };

export function meta() {
  return frameworkMeta({
    title: page.metaTitle,
    description: page.metaDescription,
    path: page.path,
    framework: page.name,
    faq: page.faq,
  });
}

export default function TanstackStartI18n() {
  return <FrameworkPage page={page} story={story} />;
}
