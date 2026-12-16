import { FrameworkPage } from "~/components/frameworks/FrameworkPage";
import type { FrameworkLanding, FrameworkStory } from "~/data/framework-landing";
import { docsHref, NPM } from "~/data/links";
import { frameworkMeta } from "~/lib/meta";

const page: FrameworkLanding = {
  name: "Nuxt",
  path: "/frameworks/nuxt",
  eyebrow: "Nuxt 4 i18n · Nitro",
  metaTitle: "Nuxt i18n with server rendering and Nitro | Palamedes",
  metaDescription:
    "Internationalize Nuxt 4 with macros in Vue SFC scripts and Nitro handlers, request-local server rendering, PO catalogs, and active-locale catalogs before hydration.",
  headline: "The same Vue messages, from server to browser.",
  lede: "Write core macros in Vue SFC scripts and Nitro handlers. The Nuxt module gives every rendered request its own translation runtime and delivers that locale's catalogs before hydration.",
  primary: {
    label: "Open the Nuxt demo",
    href: "https://nuxt-route.examples.palamedes.dev/en",
  },
  secondary: {
    label: "Read the Nuxt guide",
    href: docsHref("api/nuxt"),
  },
  facts: [
    {
      label: "Integration",
      value: "@palamedes/nuxt",
      note: "One Nuxt module and a request policy file.",
    },
    {
      label: "Verified against",
      value: "Nuxt 4.6",
      note: "Vue 3.5, Vite 8, and Nitro 2 on Node.js.",
    },
    {
      label: "Rendering",
      value: "SSR + client",
      note: "One locale per document, shared by server and browser.",
    },
    {
      label: "Locale models",
      value: "4 demos",
      note: "Cookie, route, subdomain, and top-level domain.",
    },
  ],
  problem: {
    title: "A Nuxt request crosses three runtimes, and the locale has to survive all of them.",
    lede: "Vue renders on the server, Nitro answers API calls, and the browser hydrates the result. Each needs the same language without sharing mutable global state.",
    points: [
      "Overlapping requests must not see each other's locale, also after an await.",
      "The browser has to initialize the same locale and time zone before hydration, or the markup will not match.",
      "Lazy pages and async components need their messages when they load, in the document's language.",
    ],
  },
  approach: {
    title: "The module owns the lifecycle. The application owns the policy.",
    lede: "Nuxt keeps routing, rendering, and Nitro. The module connects the compiler and the runtime to those stages; one file in the application decides which locale a request gets.",
    points: [
      {
        title: "Compile components and Nitro code",
        body: "The module adds the macro compiler to Nuxt's Vite build and, as a server build, to Nitro's. Messages in components and in server handlers reach the same catalogs.",
      },
      {
        title: "A fresh runtime per request",
        body: "A server plugin resolves the locale through the request policy, creates an i18n instance over the shared server catalog, and activates it for the render. Nitro handlers get the same through runWithI18n().",
      },
      {
        title: "Catalogs before hydration",
        body: "The server writes the locale into the document and into Nuxt's payload. The response receives that locale's import map, and the client plugin initializes the runtime before page setup.",
      },
    ],
  },
  code: {
    label: "nuxt.config.ts + server/palamedes.ts + server/api/proof.get.ts",
    caption: "The application owns the locale policy; the module owns the request scope.",
    source: `// nuxt.config.ts
export default defineNuxtConfig({
  modules: ["@palamedes/nuxt"],
})

// server/palamedes.ts
import { defineRequestI18n } from "@palamedes/nuxt/request"

export default defineRequestI18n({
  resolveLocale: (event) => resolveLocaleFromEvent(event),
  i18nOptions: { timeZone: "Europe/Berlin" },
})

// server/api/proof.get.ts
import { t } from "@palamedes/core/macro"
import { runWithI18n } from "@palamedes/nuxt/server"
import { getI18n } from "@palamedes/runtime"

export default defineEventHandler((event) =>
  runWithI18n(event, () => {
    const locale = getI18n().locale
    return { message: t\`Server query confirmed locale \${locale}.\` }
  }),
)`,
    note: "Components contain no catalog loaders. Locale bindings are embedded at build time, so the deployed server needs the .output directory only: it reads neither the source catalogs nor the native compiler.",
  },
  strategies: {
    matrixSlug: "nuxt",
    lede: "The request policy receives the H3 event, so it can read a cookie, a path prefix, or the host. The four demos run one build with four policies; components and catalogs are identical.",
  },
  proof: {
    title: "Tested as a server and a browser application, in development and production.",
    lede: "The suite builds the Nitro output and drives real browsers against both modes, in English, German, French, and Spanish.",
    facts: [
      {
        label: "Initial response",
        value: "SSR checked",
        note: "Translated HTML is correct without JavaScript.",
      },
      {
        label: "Isolation",
        value: "24 + 24",
        note: "Overlapping page and API requests keep their own locale.",
      },
      {
        label: "Lazy loading",
        value: "Pages + components",
        note: "Each loads one more active-language fragment.",
      },
      {
        label: "Evidence",
        value: "Live + CI",
        note: "Hosted demos and the checked suite cover all four strategies.",
      },
    ],
  },
  boundary: {
    title: "Verified on a Node server, mounted at the root of its origin.",
    body: "The module is verified with Nitro's node-server preset. It sets Vite's production base to / because the catalog import map needs absolute URLs, so an app.baseURL, assets on a CDN, and other Nitro presets are not verified. Neither are prerendering, streaming, server islands, and a CSP nonce for the import map. The Vue component limits apply: macros in script blocks only, and no rich-text component.",
    link: {
      label: "Read the Nuxt contract",
      href: docsHref("stability#nuxt-contract"),
    },
  },
  faq: [
    {
      q: "Where does Nuxt resolve the locale?",
      a: "In the request policy file, server/palamedes.ts by default. Its resolveLocale function receives the H3 event, so it can read a cookie, a path segment, or the host. The module calls it for every rendered request and for every runWithI18n() call.",
    },
    {
      q: "Can Nitro API routes return translated messages?",
      a: "Yes. Macros compile in server code, and runWithI18n(event, work) runs a handler's work with the request's i18n instance, also across awaits.",
    },
    {
      q: "Does navigation between pages reload the document?",
      a: "Not within one language. Links keep the locale and stay in the Nuxt router, and a lazy page loads its own catalog fragment. A language switch navigates to a new document.",
    },
    {
      q: "Can I deploy under a base path or to a serverless preset?",
      a: "That is not verified. The module is tested with Nitro's node-server preset at the root of an origin, and it sets Vite's production base to /.",
    },
  ],
  related: [
    {
      label: "Vue i18n",
      href: "/frameworks/vue",
    },
    {
      label: "SvelteKit i18n",
      href: "/frameworks/sveltekit",
    },
    {
      label: "Next.js i18n",
      href: "/frameworks/nextjs",
    },
  ],
  finalCta: {
    headline: "Let Nuxt own the request and one runtime own the messages.",
    primary: {
      label: "Open the live route demo",
      href: "https://nuxt-route.examples.palamedes.dev/en",
    },
    secondary: {
      label: "View @palamedes/nuxt",
      href: NPM("@palamedes/nuxt"),
    },
  },
};

// Commands follow docs/api/nuxt.md; the entry is from examples/nuxt/locales/de.po.
const story: FrameworkStory = {
  carved: "Nuxt i18n",
  follow: "You picked one thread. This is where a request takes it.",
  stops: [
    { place: "Build", point: 0, holds: 2, show: "nuxt.config.ts" },
    { place: "Request", point: 1, holds: 0, show: "server/api/proof.get.ts" },
    { place: "Browser", point: 2, holds: 1 },
  ],
  mark: "Server query confirmed locale",
  visitor: {
    lang: "de",
    line: "Server-Query bestätigte Sprache de.",
    about: "from a Nitro handler",
  },
  catalog: {
    name: "locales/de.po",
    about: "the entry the visitor sees",
    code: `#: server/api/proof.get.ts
msgid "Server query confirmed locale {locale}."
+msgstr "Server-Query bestätigte Sprache {locale}."`,
  },
  install: [
    "pnpm add @palamedes/core @palamedes/nuxt @palamedes/runtime",
    "pnpm add -D @palamedes/cli",
  ],
  config: {
    name: "palamedes.yaml",
    about: "your languages, and where the catalogs live",
    code: `locales: [en, de, fr, es]
source-locale: en
catalogs:
  - path: locales/{locale}
    include: [app, server]`,
  },
  guide: { label: "The full Nuxt guide", href: docsHref("api/nuxt") },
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

export default function NuxtI18n() {
  return <FrameworkPage page={page} story={story} />;
}
