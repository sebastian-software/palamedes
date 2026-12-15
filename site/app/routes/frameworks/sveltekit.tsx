import { FrameworkPage } from "~/components/frameworks/FrameworkPage";
import type { FrameworkLanding, FrameworkStory } from "~/data/framework-landing";
import { docsHref, NPM } from "~/data/links";
import { frameworkMeta } from "~/lib/meta";

const page: FrameworkLanding = {
  name: "SvelteKit",
  path: "/frameworks/sveltekit",
  eyebrow: "SvelteKit 3 i18n · Node",
  metaTitle: "SvelteKit i18n with server rendering | Palamedes",
  metaDescription:
    "Internationalize SvelteKit 3 with macros in Svelte scripts and server modules, one handle hook for request-local rendering, PO catalogs, and active-locale catalogs before hydration.",
  headline: "The same Svelte messages, from server to browser.",
  lede: "Write messages in Svelte scripts and server modules. One handle hook gives every request its own translation runtime and delivers that locale's catalogs before SvelteKit hydrates.",
  primary: {
    label: "Open the SvelteKit demo",
    href: "https://sveltekit-route.examples.palamedes.dev/en",
  },
  secondary: {
    label: "Read the SvelteKit guide",
    href: docsHref("api/sveltekit"),
  },
  facts: [
    {
      label: "Integration",
      value: "@palamedes/sveltekit",
      note: "A server handle hook and a Vite preset.",
    },
    {
      label: "Verified against",
      value: "SvelteKit 3.1",
      note: "Svelte 5, Vite 8, and adapter-node 6.",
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
    title: "Server loads, endpoints, and components all need the request's language.",
    lede: "SvelteKit runs load functions, form actions, endpoints, and the page render for one request, then hydrates the result. A locale kept in module state would leak between overlapping requests.",
    points: [
      "Every server boundary must read the locale of its own request, also after an await.",
      "The browser has to load the same locale's catalogs before SvelteKit's hydration imports execute.",
      "Lazy routes and dynamically imported components need their messages when they load.",
    ],
  },
  approach: {
    title: "One hook around resolve, one preset in the Vite config.",
    lede: "SvelteKit keeps routing, loading, and rendering. The adapter wraps the request in an i18n scope and passes the HTML through catalog delivery; the application decides which locale a request gets.",
    points: [
      {
        title: "Compile components and server modules",
        body: "The preset adds the macro compiler before SvelteKit, so messages in .svelte scripts, load functions, and endpoints reach the same catalogs.",
      },
      {
        title: "Scope the whole request",
        body: "The handle hook resolves the locale, creates an i18n instance over the shared server catalog, and runs SvelteKit's resolve inside that scope. Loads, actions, endpoints, and the render read it through getI18n().",
      },
      {
        title: "Catalogs before hydration",
        body: "For HTML responses the hook writes the locale and time zone to the html element and adds that locale's import map, so components load their compiled messages before they execute.",
      },
    ],
  },
  code: {
    label: "vite.config.ts + src/hooks.server.ts + routes/api/proof/+server.ts",
    caption: "The application owns the locale policy; the adapter owns the request scope.",
    source: `// vite.config.ts
import { palamedesSvelteKit } from "@palamedes/sveltekit/vite"

export default defineConfig({
  plugins: [
    palamedesSvelteKit(),
    sveltekit({ adapter: adapter(), paths: { relative: false } }),
  ],
})

// src/hooks.server.ts
import { createSvelteKitI18n } from "@palamedes/sveltekit"

const i18n = createSvelteKitI18n({
  resolveLocale: (event) => resolveLocaleFromEvent(event),
  i18nOptions: { timeZone: "Europe/Berlin" },
})

export const handle = i18n.handle

// src/routes/api/proof/+server.ts
import { t } from "@palamedes/core/macro"
import { getI18n } from "@palamedes/runtime"

export const GET = () => {
  const locale = getI18n().locale
  return Response.json({ message: t\`Server query confirmed locale \${locale}.\` })
}`,
    note: "Server code needs no wrapper: the hook covers everything SvelteKit resolves for the request. paths.relative must be false, because the catalog import map needs root-relative asset URLs.",
  },
  strategies: {
    matrixSlug: "sveltekit",
    lede: "resolveLocale receives SvelteKit's request event, so it can read a cookie, a path prefix, or the host. The four demos run one build with four policies; components and catalogs are identical.",
  },
  proof: {
    title: "Tested as a server and a browser application, in development and production.",
    lede: "The suite builds the Node output and drives real browsers against both modes, in English, German, French, and Spanish.",
    facts: [
      {
        label: "Initial response",
        value: "SSR checked",
        note: "Translated HTML is correct without JavaScript.",
      },
      {
        label: "Isolation",
        value: "24 + 24",
        note: "Overlapping page and endpoint requests keep their own locale.",
      },
      {
        label: "Standalone output",
        value: "Checked",
        note: "The build runs outside the checkout without source catalogs.",
      },
      {
        label: "Evidence",
        value: "Live + CI",
        note: "Hosted demos and the checked suite cover all four strategies.",
      },
    ],
  },
  boundary: {
    title: "Verified with the Node adapter, mounted at the root of its origin.",
    body: "The adapter is verified with @sveltejs/adapter-node and paths.relative set to false. Other adapters, a paths.base, and assets on a CDN are not verified. Neither are prerendering, streamed load promises, remote functions, and a CSP nonce for the import map. The Svelte component limits apply: macros in scripts only, and no rich-text component.",
    link: {
      label: "Read the SvelteKit contract",
      href: docsHref("stability#sveltekit-contract"),
    },
  },
  faq: [
    {
      q: "Where does SvelteKit resolve the locale?",
      a: "In the resolveLocale function passed to createSvelteKitI18n. It receives the request event, so it can read a cookie, a path segment, or the host. The handle hook calls it once per request.",
    },
    {
      q: "Do load functions and endpoints need a wrapper?",
      a: "No. The hook runs SvelteKit's resolve inside the request scope, so server loads, form actions, and endpoints read the request's i18n instance through getI18n() and through compiled macros.",
    },
    {
      q: "Can I combine the hook with my own hooks?",
      a: "Yes, with sequence() from @sveltejs/kit/hooks. A hook that redirects to a locale path belongs before the Palamedes hook.",
    },
    {
      q: "Does it work with adapters other than adapter-node?",
      a: "That is not verified. The production server reads the client build from build/client, which is where adapter-node writes it.",
    },
  ],
  related: [
    {
      label: "Svelte i18n",
      href: "/frameworks/svelte",
    },
    {
      label: "Nuxt i18n",
      href: "/frameworks/nuxt",
    },
    {
      label: "React Router i18n",
      href: "/frameworks/react-router",
    },
  ],
  finalCta: {
    headline: "Let SvelteKit own the request and one runtime own the messages.",
    primary: {
      label: "Open the live route demo",
      href: "https://sveltekit-route.examples.palamedes.dev/en",
    },
    secondary: {
      label: "View @palamedes/sveltekit",
      href: NPM("@palamedes/sveltekit"),
    },
  },
};

// Commands follow docs/api/sveltekit.md; the entry is from examples/sveltekit/locales/de.po.
const story: FrameworkStory = {
  carved: "SvelteKit i18n",
  follow: "You picked one thread. This is where a request takes it.",
  stops: [
    { place: "Build", point: 0, holds: 2, show: "vite.config.ts" },
    { place: "Request", point: 1, holds: 0, show: "src/hooks.server.ts" },
    { place: "Browser", point: 2, holds: 1 },
  ],
  mark: "Server query confirmed locale",
  visitor: { lang: "de", line: "Server-Query bestätigte Sprache de.", about: "from an endpoint" },
  catalog: {
    name: "locales/de.po",
    about: "the entry the visitor sees",
    code: `#: src/routes/api/proof/+server.ts
msgid "Server query confirmed locale {locale}."
+msgstr "Server-Query bestätigte Sprache {locale}."`,
  },
  install: [
    "pnpm add @palamedes/core @palamedes/runtime",
    "pnpm add -D @palamedes/sveltekit @palamedes/cli",
  ],
  config: {
    name: "palamedes.yaml",
    about: "your languages, and where the catalogs live",
    code: `locales: [en, de, fr, es]
source-locale: en
catalogs:
  - path: locales/{locale}
    include: [src]`,
  },
  guide: { label: "The full SvelteKit guide", href: docsHref("api/sveltekit") },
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

export default function SvelteKitI18n() {
  return <FrameworkPage page={page} story={story} />;
}
