import { FrameworkPage } from "~/components/frameworks/FrameworkPage";
import { SHOW_CATALOG, type FrameworkLanding, type FrameworkStory } from "~/data/framework-landing";
import { docsHref, NPM } from "~/data/links";
import { frameworkMeta } from "~/lib/meta";

const page: FrameworkLanding = {
  name: "Vue",
  path: "/frameworks/vue",
  eyebrow: "Vue 3 i18n · Vite",
  metaTitle: "Vue i18n with macros in single-file components | Palamedes",
  metaDescription:
    "Write translation macros directly in Vue 3 SFC scripts. Native extraction, source maps, PO catalogs, and active-locale catalog delivery through Vite.",
  headline: "Vue i18n, directly in your components.",
  lede: "Author messages in script setup or normal script blocks. The native compiler extracts and transforms them before Vue compiles the component, and Vite delivers the active language before translated code runs.",
  primary: {
    label: "Open the Vue demo",
    href: "https://vue-route.examples.palamedes.dev/en",
  },
  secondary: {
    label: "Read the Vue guide",
    href: docsHref("api/vue"),
  },
  facts: [
    {
      label: "Integration",
      value: "@palamedes/vue",
      note: "A Vite preset next to @vitejs/plugin-vue.",
    },
    {
      label: "Verified against",
      value: "Vue 3.5",
      note: "Vite 8 and @vitejs/plugin-vue 6.",
    },
    {
      label: "Rendering",
      value: "Browser",
      note: "Server rendering is covered by the Nuxt module.",
    },
    {
      label: "Locale models",
      value: "4 demos",
      note: "Cookie, route, subdomain, and top-level domain.",
    },
  ],
  problem: {
    title: "A Vue component should carry its own messages without carrying every language.",
    lede: "Single-file components keep logic, markup, and style together. Translation keys in a separate file break that, and a catalog imported by hand ships languages the visitor never reads.",
    points: [
      "Message text written in a component has to reach the translators' catalogs with its original file location.",
      "A component should load only the messages it uses, in the document's language, before it runs.",
      "An async component needs its messages when it loads, not in the initial bundle.",
    ],
  },
  approach: {
    title: "Compile the script block and leave the rest of the component to Vue.",
    lede: "The preset runs the native macro compiler on the script blocks of each .vue file before Vue's own compiler sees it. Template, style, and source maps pass through unchanged.",
    points: [
      {
        title: "Core macros in script blocks",
        body: "Import t, plural, and select from @palamedes/core/macro in script setup or a normal script block, in JavaScript or TypeScript, and render the results in the template.",
      },
      {
        title: "Native extraction",
        body: "pmds extract reads the same .vue files and writes PO catalogs with references to the original component lines. pmds extract --check reports drift in CI.",
      },
      {
        title: "Active-locale fragments",
        body: "Each component imports a compiled fragment of its own messages for the document's language. The application writes no catalog imports and no runtime setup.",
      },
    ],
  },
  code: {
    label: "vite.config.ts + TicketPanel.vue",
    caption: "One preset in the Vite config; the messages stay in the component.",
    source: `// vite.config.ts
import { palamedesVue } from "@palamedes/vue/vite"
import vue from "@vitejs/plugin-vue"
import { defineConfig } from "vite"

export default defineConfig({ plugins: [palamedesVue(), vue()] })

<!-- src/TicketPanel.vue -->
<script setup lang="ts">
import { computed, ref } from "vue"
import { plural, t } from "@palamedes/core/macro"

const title = t\`Choose your tickets\`
const quantity = ref(1)
const label = computed(() => {
  const count = quantity.value
  return plural(count, { one: "# ticket", other: "# tickets" })
})
</script>

<template>
  <h1>{{ title }}</h1>
  <button @click="quantity++">{{ label }}</button>
</template>`,
    note: "Calls at the top level of script setup run once per component instance. In a normal script block, a macro call has to sit inside a function. There is no app.use() step and no provider.",
  },
  strategies: {
    matrixSlug: "vue",
    lede: "A Vue application rendered in the browser reads its locale from the document. The four demos serve one build behind four address schemes; a small blocking script applies the policy and sets the html lang attribute before any component loads.",
  },
  proof: {
    title: "The demo is a browser test suite, in development and production.",
    lede: "The booking demo shares its data and styles with every other framework example. The suite drives a real browser through English, German, French, and Spanish.",
    facts: [
      {
        label: "Fragments",
        value: "3 + 1",
        note: "Three initial component fragments, and one more for an async component.",
      },
      {
        label: "Extraction",
        value: "Drift checked",
        note: "pmds extract --check runs against the same components.",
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
    body: "Macros do not work in template expressions, template text is not extracted, and there is no rich-text component that wraps Vue elements inside a message. Script preprocessors other than JavaScript and TypeScript are not supported, and a catalog edit reloads the page in development. For server rendering, use the Nuxt module.",
    link: {
      label: "Read the Vue contract",
      href: docsHref("stability#vue-contract"),
    },
  },
  faq: [
    {
      q: "Do I have to install a plugin on the Vue application?",
      a: "No. There is no app.use() step and no provider component. Compiled code reads the active i18n instance through the framework-neutral runtime, and the generated component dependencies initialize it for the document's locale.",
    },
    {
      q: "Can I call t() inside the template?",
      a: "No. A macro call in a template expression fails with a diagnostic that points at the line. Create the message in the script block and render the value.",
    },
    {
      q: "How does a language switch work in Vue?",
      a: "By navigating to a new document. The locale is fixed for a browser document, so a switch loads the page in the other language and Vue state starts fresh.",
    },
    {
      q: "Does this work with Nuxt?",
      a: "Yes, through @palamedes/nuxt. It uses the same compiler and adds server rendering, Nitro handlers, and catalog delivery before hydration.",
    },
  ],
  related: [
    {
      label: "Nuxt i18n",
      href: "/frameworks/nuxt",
    },
    {
      label: "Svelte i18n",
      href: "/frameworks/svelte",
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
      href: "https://vue-route.examples.palamedes.dev/en",
    },
    secondary: {
      label: "View @palamedes/vue",
      href: NPM("@palamedes/vue"),
    },
  },
};

// Commands follow docs/api/vue.md; the entry is from examples/vue/src/locales/de.po.
const story: FrameworkStory = {
  carved: "Vue i18n,",
  follow: "You picked one thread. This is where a component takes it.",
  stops: [
    { place: "Component", point: 0, holds: 1, show: "src/TicketPanel.vue" },
    { place: "Catalog", point: 1, holds: 0, show: SHOW_CATALOG },
    { place: "Browser", point: 2, holds: 2 },
  ],
  mark: "# tickets",
  visitor: { lang: "de", line: "2 Tickets", about: "after one click" },
  catalog: {
    name: "src/locales/de.po",
    about: "the same message, for the translator",
    code: `#: src/TicketPanel.vue
msgid "{quantity, plural, one {# ticket} other {# tickets}}"
+msgstr "{quantity, plural, one {# Ticket} other {# Tickets}}"`,
  },
  install: [
    "pnpm add @palamedes/core @palamedes/runtime",
    "pnpm add -D @palamedes/vue @palamedes/cli @vitejs/plugin-vue",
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
  guide: { label: "The full Vue guide", href: docsHref("api/vue") },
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

export default function VueI18n() {
  return <FrameworkPage page={page} story={story} />;
}
