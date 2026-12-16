import { FrameworkPage } from "~/components/frameworks/FrameworkPage";
import { SHOW_CATALOG, type FrameworkLanding, type FrameworkStory } from "~/data/framework-landing";
import { docsHref, NPM } from "~/data/links";
import { frameworkMeta } from "~/lib/meta";

const page: FrameworkLanding = {
  name: "Svelte",
  path: "/frameworks/svelte",
  eyebrow: "Svelte 5 i18n · Vite",
  metaTitle: "Svelte i18n with native macros | Palamedes",
  metaDescription:
    "Write translation macros directly in Svelte 5 component scripts. Native extraction, source maps, PO catalogs, and active-locale catalog delivery through Vite.",
  headline: "Svelte i18n, directly in your components.",
  lede: "Write messages beside your component logic. Palamedes extracts and transforms macros in Svelte scripts before the Svelte compiler runs, then delivers the active language before the component executes.",
  primary: {
    label: "Open the Svelte demo",
    href: "https://svelte-route.examples.palamedes.dev/en",
  },
  secondary: {
    label: "Read the Svelte guide",
    href: docsHref("api/svelte"),
  },
  facts: [
    {
      label: "Integration",
      value: "@palamedes/svelte",
      note: "A Vite preset next to @sveltejs/vite-plugin-svelte.",
    },
    {
      label: "Verified against",
      value: "Svelte 5.57",
      note: "Vite 8 and vite-plugin-svelte 7.",
    },
    {
      label: "Rendering",
      value: "Browser",
      note: "Server rendering is covered by the SvelteKit adapter.",
    },
    {
      label: "Locale models",
      value: "4 demos",
      note: "Cookie, route, subdomain, and top-level domain.",
    },
  ],
  problem: {
    title: "A Svelte component should carry its own messages without carrying every language.",
    lede: "Svelte keeps logic and markup in one file. Translation keys in a separate file break that, and a catalog imported by hand ships languages the visitor never reads.",
    points: [
      "Message text written in a component has to reach the translators' catalogs with its original file location.",
      "A component should load only the messages it uses, in the document's language, before it runs.",
      "Runes update values within a document; the locale of that document must not depend on them.",
    ],
  },
  approach: {
    title: "Compile the scripts and leave the rest of the component to Svelte.",
    lede: "The preset runs the native macro compiler on the instance and module scripts of each .svelte file before Svelte's own compiler sees it. Markup, styles, and source maps pass through unchanged.",
    points: [
      {
        title: "Core macros in scripts",
        body: "Import t, plural, and select from @palamedes/core/macro in an instance script or a module script, in JavaScript or TypeScript, and render the results in the markup.",
      },
      {
        title: "Native extraction",
        body: "pmds extract reads the same .svelte files and writes PO catalogs with references to the original component lines. pmds extract --check reports drift in CI.",
      },
      {
        title: "Active-locale fragments",
        body: "Each component imports a compiled fragment of its own messages for the document's language, also when it is imported dynamically. The application writes no catalog imports and no runtime setup.",
      },
    ],
  },
  code: {
    label: "vite.config.ts + TicketPanel.svelte",
    caption: "One preset in the Vite config; the messages stay in the component.",
    source: `// vite.config.ts
import { palamedesSvelte } from "@palamedes/svelte/vite"
import { svelte } from "@sveltejs/vite-plugin-svelte"
import { defineConfig } from "vite"

export default defineConfig({ plugins: [palamedesSvelte(), svelte()] })

<!-- src/TicketPanel.svelte -->
<script lang="ts">
import { plural, t } from "@palamedes/core/macro"

const title = t\`Choose your tickets\`
let quantity = $state(1)
const label = $derived(plural(quantity, { one: "# ticket", other: "# tickets" }))
</script>

<h1>{title}</h1>
<button onclick={() => quantity++}>{label}</button>`,
    note: "Calls at the top level of an instance script run once per component. In a module script, a macro call has to sit inside a function. Import macros in the script block that uses them.",
  },
  strategies: {
    matrixSlug: "svelte",
    lede: "A Svelte application rendered in the browser reads its locale from the document. The four demos serve one build behind four address schemes; a small blocking script applies the policy and sets the html lang attribute before any component loads.",
  },
  proof: {
    title: "The demo is a browser test suite, in development and production.",
    lede: "The booking demo shares its data and styles with every other framework example. The suite drives a real browser through English, German, French, and Spanish.",
    facts: [
      {
        label: "Fragments",
        value: "3 + 1",
        note: "Three initial component fragments, and one more for a lazy component.",
      },
      {
        label: "Scripts",
        value: "Both kinds",
        note: "Module and instance scripts are verified in one component.",
      },
      {
        label: "Failure paths",
        value: "Checked",
        note: "Failed initial and lazy catalog delivery reach recovery UI.",
      },
      {
        label: "Evidence",
        value: "Live + CI",
        note: "Hosted demos and the checked suite cover all four strategies.",
      },
    ],
  },
  boundary: {
    title: "Messages are written in scripts, and rendering happens in the browser.",
    body: "Macros do not work in markup expressions, markup text is not extracted, and there is no rich-text component that wraps Svelte elements inside a message. Script preprocessors other than JavaScript and TypeScript are not supported, and a catalog edit reloads the page in development. For server rendering, use the SvelteKit adapter.",
    link: {
      label: "Read the Svelte contract",
      href: docsHref("stability#svelte-contract"),
    },
  },
  faq: [
    {
      q: "Can I call t() inside the markup?",
      a: "No. A macro call in a markup expression fails extraction and the build with an error that points at the line. Create the message in a script and render the value.",
    },
    {
      q: "Does the locale react to runes or stores?",
      a: "No. The locale is fixed for a browser document. Svelte reactivity updates plurals, totals, and other values within that document; a language switch navigates to a new one.",
    },
    {
      q: "Why is svelte not a peer dependency of @palamedes/svelte?",
      a: "vite-plugin-svelte treats every package that depends on svelte as a Svelte library and, in development, loads that package's other dependencies outside Vite. The Palamedes runtime imports generated catalog modules that only Vite can resolve, so the preset does not declare the peer.",
    },
    {
      q: "Does this work with SvelteKit?",
      a: "Yes, through @palamedes/sveltekit. It uses the same compiler and adds a server hook for request-local rendering and catalog delivery before hydration.",
    },
  ],
  related: [
    {
      label: "SvelteKit i18n",
      href: "/frameworks/sveltekit",
    },
    {
      label: "Vue i18n",
      href: "/frameworks/vue",
    },
    {
      label: "Vite i18n for React and Solid",
      href: "/frameworks/vite",
    },
  ],
  finalCta: {
    headline: "Keep the messages in the component and let the build do the rest.",
    primary: {
      label: "Open the live route demo",
      href: "https://svelte-route.examples.palamedes.dev/en",
    },
    secondary: {
      label: "View @palamedes/svelte",
      href: NPM("@palamedes/svelte"),
    },
  },
};

// Commands follow docs/api/svelte.md; the entry is from examples/svelte/src/locales/de.po.
const story: FrameworkStory = {
  carved: "Svelte i18n,",
  follow: "You picked one thread. This is where a component takes it.",
  stops: [
    { place: "Component", point: 0, holds: 2, show: "src/TicketPanel.svelte" },
    { place: "Catalog", point: 1, holds: 0, show: SHOW_CATALOG },
    { place: "Browser", point: 2, holds: 1 },
  ],
  mark: "# tickets",
  visitor: { lang: "de", line: "2 Tickets", about: "after one click" },
  catalog: {
    name: "src/locales/de.po",
    about: "the same message, for the translator",
    code: `#: src/TicketPanel.svelte
msgid "{quantity, plural, one {# ticket} other {# tickets}}"
+msgstr "{quantity, plural, one {# Ticket} other {# Tickets}}"`,
  },
  install: [
    "pnpm add @palamedes/core @palamedes/runtime",
    "pnpm add -D @palamedes/svelte @palamedes/cli @sveltejs/vite-plugin-svelte",
  ],
  config: {
    name: "palamedes.yaml",
    about: "your languages, and where the catalogs live",
    code: `locales: [en, de, fr, es]
source-locale: en
catalogs:
  - path: src/locales/{locale}
    include: [src]`,
  },
  guide: { label: "The full Svelte guide", href: docsHref("api/svelte") },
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

export default function SvelteI18n() {
  return <FrameworkPage page={page} story={story} />;
}
