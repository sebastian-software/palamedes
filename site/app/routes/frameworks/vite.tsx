import { FrameworkPage } from "~/components/frameworks/FrameworkPage";
import { SHOW_CATALOG, type FrameworkLanding, type FrameworkStory } from "~/data/framework-landing";
import { docsHref, repoHref } from "~/data/links";
import { installCommands } from "~/data/steps";
import { frameworkMeta } from "~/lib/meta";

const page: FrameworkLanding = {
  name: "Vite",
  path: "/frameworks/vite",
  eyebrow: "Vite i18n · React and Solid",
  metaTitle: "Vite i18n for React and Solid | Palamedes",
  metaDescription:
    "Add i18n to Vite with TypeScript macros, React or Solid runtime packages, PO catalogs, native transforms, extraction, and build-time diagnostics.",
  headline: "Vite i18n for React and Solid, in one plugin.",
  lede: "Add Palamedes beside your renderer plugin and write messages inside TypeScript and JSX. The v2 adapter derives the active locale's compiled fragments before translated code runs, including lazy modules. You keep your existing routing and locale policy.",
  primary: {
    label: "Set up your first translation",
    href: docsHref("first-working-translation"),
  },
  secondary: {
    label: "Browse the plugin source",
    href: repoHref("packages/vite-plugin", "tree"),
  },
  facts: [
    {
      label: "Integration",
      value: "@palamedes/vite-plugin",
      note: "One transform and catalog loader for Vite projects.",
    },
    {
      label: "Renderer packages",
      value: "React + Solid",
      note: "Choose the runtime module that matches the UI.",
    },
    {
      label: "Version range",
      value: "Vite 8",
      note: "The plugin requires Vite 8, which the matrix runs on.",
    },
    {
      label: "Catalog workflow",
      value: "PO + FCL",
      note: "PO imports today; PO or FCL for CLI catalog storage.",
    },
  ],
  problem: {
    title: "Vite supplies a fast module pipeline, not an internationalization architecture.",
    lede: "A useful Vite i18n setup still needs an authoring model, extraction, catalogs, ICU validation, renderer integration, and an active runtime. Adding unrelated plugins for each step creates boundaries that fail at different times.",
    points: [
      "Message syntax has to transform before React or Solid consumes the TypeScript module.",
      "Catalog imports need to become executable modules while missing or invalid translations remain visible during builds.",
      "The browser runtime, extraction CLI, and catalog updater must agree on message identity instead of defining separate formats.",
    ],
  },
  approach: {
    title: "Use Vite as the host for a complete local i18n workflow.",
    lede: "The plugin is only the build boundary. Palamedes connects it to the same native transform, catalog engine, runtime contract, and CLI used by the framework adapters.",
    points: [
      {
        title: "Transform before the renderer",
        body: "Place palamedes() before the React plugin, or add it to Solid's Vite configuration with the Solid runtime module.",
      },
      {
        title: "Ready-made rich-message components",
        body: "React and Solid expose Trans, Plural, Select, and SelectOrdinal macros over the same compiled message model. The adapter initializes browser delivery; applications do not maintain catalog maps or loading boundaries.",
      },
      {
        title: "Keep extraction out of the browser build",
        body: "The native pmds CLI extracts and updates catalogs explicitly, while Vite focuses on turning application modules into runnable code.",
      },
    ],
  },
  code: {
    label: "vite.config.ts",
    caption: "The only difference between React and Solid is the renderer boundary.",
    source: `// React
import react from "@vitejs/plugin-react"
import { palamedes } from "@palamedes/vite-plugin"
import { defineConfig } from "vite"

export default defineConfig({
  plugins: [
    palamedes(),
    react(),
  ],
})

// Solid
import solid from "@solidjs/vite-plugin"

export default defineConfig({
  plugins: [
    palamedes({ framework: "solid" }),
    solid(),
  ],
})`,
    note: "Both paths use TypeScript macros, the same palamedes.yaml format, and the same extraction CLI. The renderer package supplies rich-message and client-locale primitives where the UI models differ.",
  },
  strategies: {
    lede: "Vite does not prescribe routing or server request APIs. Cookie, route, subdomain, and top-level-domain locale policies remain application concerns; Palamedes keeps the translation pipeline stable underneath whichever policy your React or Solid host implements.",
  },
  proof: {
    title: "The plugin is exercised through several full-stack hosts, not just a fixture.",
    lede: "TanStack Start, Solid, Waku, and React Router use @palamedes/vite-plugin throughout the browser-verified framework matrix. Package tests cover the transform and loader boundary directly.",
    facts: [
      {
        label: "React hosts",
        value: "3 families",
        note: "TanStack Start, Waku, and React Router.",
      },
      {
        label: "Solid hosts",
        value: "1 family",
        note: "Solid uses the Solid runtime integration.",
      },
      {
        label: "Build behavior",
        value: "Dev + build",
        note: "The same plugin handles transforms and PO imports.",
      },
      {
        label: "Diagnostics",
        value: "Native",
        note: "Macro, placeholder, and ICU problems surface early.",
      },
    ],
  },
  boundary: {
    title: "Vite support does not mean every Vite renderer is supported.",
    body: "Palamedes ships rich-message UI packages for React and Solid. Vue and Svelte have their own presets for macros in component scripts, without rich-text components; Nuxt and SvelteKit add server rendering. Preact, Lit, and other Vite templates do not receive an adapter merely because the plugin transforms TypeScript. Direct application catalog imports use PO files.",
    link: {
      label: "Read the Vite plugin guide",
      href: docsHref("api/vite-plugin"),
    },
  },
  faq: [
    {
      q: "Does Vite have built-in internationalization?",
      a: "No. Vite supplies a development server, module transforms, and production builds. Palamedes adds message authoring, catalog loading, extraction, validation, runtime access, and renderer integrations on top of that pipeline.",
    },
    {
      q: "Should the Palamedes plugin run before the React or Solid plugin?",
      a: "Yes. Put palamedes() before the renderer plugin so message macros are transformed while their original TypeScript and JSX structure is still available.",
    },
    {
      q: "Does Palamedes type-check my Vite application?",
      a: "No. Like Vite itself, the plugin transforms source modules rather than running whole-program type checking. Keep tsc --noEmit or your existing type-check command in development and CI.",
    },
    {
      q: "Can I use Palamedes with Vue or Svelte?",
      a: "Yes. @palamedes/vue and @palamedes/svelte are presets of this plugin: core macros work directly in component script blocks, with native extraction and automatic catalog delivery. @palamedes/nuxt and @palamedes/sveltekit add server rendering. Messages in templates and rich-text components are not supported for either. See the Vue, Nuxt, Svelte, and SvelteKit pages for the setup and the limits.",
    },
  ],
  related: [
    { label: "TanStack Start i18n", href: "/frameworks/tanstack-start" },
    { label: "Vue i18n", href: "/frameworks/vue" },
    { label: "React Router i18n in Framework Mode", href: "/frameworks/react-router" },
  ],
  finalCta: {
    headline: "Add one Vite plugin, then keep the whole translation workflow coherent.",
    primary: {
      label: "Try the TypeScript quickstart",
      href: docsHref("first-working-translation"),
    },
    secondary: {
      label: "Set up Vite/React with your agent",
      href: docsHref("agent-skill"),
    },
  },
};

// The German line and the commands follow docs/first-working-translation.md and the quickstart data.
const story: FrameworkStory = {
  carved: "Vite i18n",
  follow: "You picked one thread. This is where a component takes it.",
  stops: [
    { place: "Build", point: 0, holds: 0, show: "vite.config.ts" },
    { place: "Catalog", point: 2, holds: 1, show: SHOW_CATALOG },
    { place: "Component", point: 1, holds: 2 },
  ],
  visitor: { lang: "de", line: "Willkommen bei Palamedes", about: "after pnpm dev" },
  catalog: {
    name: "src/locales/de.po",
    about: "one line to fill in",
    code: `#: src/App.tsx
msgid "Welcome to Palamedes"
+msgstr "Willkommen bei Palamedes"`,
  },
  install: installCommands("react"),
  config: {
    name: "palamedes.yaml",
    about: "your languages, and where the catalogs live",
    code: `locales: [en, de]
source-locale: en
catalogs:
  - path: src/locales/{locale}
    include: [src]`,
  },
  guide: { label: "Your first working translation", href: docsHref("first-working-translation") },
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

export default function ViteI18n() {
  return <FrameworkPage page={page} story={story} />;
}
