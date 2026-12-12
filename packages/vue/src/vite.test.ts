import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import vue from "@vitejs/plugin-vue";
import { build, type Rollup } from "vite";
import { afterEach, describe, expect, it } from "vitest";

import { palamedesVue } from "./vite";

const fixtureDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    fixtureDirectories
      .splice(0)
      .map((directory) => rm(directory, { force: true, recursive: true })),
  );
});

// Real `vite build` with the real native compiler and the real Vue plugin:
// nothing is mocked, so this proves the preset compiles macros in an SFC.
describe("palamedesVue", () => {
  it("compiles core macros in <script setup> before Vue compiles the component", async () => {
    const root = await createFixture();

    const output = await runBuild(root);
    const code = output
      .map((file) => ("code" in file ? file.code : String(file.source)))
      .join("\n");

    // The macro import is gone and the component loads a compiled catalog
    // fragment for the document's locale.
    expect(code).not.toContain("@palamedes/core/macro");
    expect(code).toContain('from"#pmds/');
    expect(code).toContain('export const locale="de";');
    expect(code).toContain("Wähle deine Tickets");
    // Vue still compiled the template into a render function.
    expect(code).toMatch(/\b(?:openBlock|createElementBlock)\b/u);
  });

  it("selects the framework-neutral contract and leaves MDX off", () => {
    const names = palamedesVue({ projectRoot: "/tmp/unused" }).map((plugin) => plugin.name);

    expect(names).toContain("palamedes:transform");
    expect(names.some((name) => name.startsWith("palamedes:mdx"))).toBe(false);
  });

  it("does not let callers switch the contract back", () => {
    const options = { framework: "react", mdx: {} } as Parameters<typeof palamedesVue>[0];
    const names = palamedesVue(options).map((plugin) => plugin.name);

    expect(names.some((name) => name.startsWith("palamedes:mdx"))).toBe(false);
  });
});

async function runBuild(root: string) {
  const result = (await build({
    configFile: false,
    envFile: false,
    logLevel: "silent",
    root,
    plugins: [palamedesVue({ configPath: path.join(root, "palamedes.yaml") }), vue()],
    build: {
      write: false,
      rollupOptions: {
        external: [/^@palamedes\//u, "vue"],
        input: path.join(root, "entry.js"),
      },
    },
  })) as Rollup.RollupOutput | Rollup.RollupOutput[];
  return (Array.isArray(result) ? result : [result]).flatMap((entry) => entry.output);
}

async function createFixture(): Promise<string> {
  const root = await realpath(await mkdtemp(path.join(os.tmpdir(), "palamedes-vue-preset-")));
  fixtureDirectories.push(root);
  await writeFile(path.join(root, "package.json"), '{"type":"module"}');
  await writeFile(
    path.join(root, "palamedes.yaml"),
    "locales: [en, de]\nsource-locale: en\ncatalogs:\n  - path: locales/{locale}\n    include: [src]\n",
  );
  // Keep the component reachable so the bundler does not drop it.
  await writeFile(
    path.join(root, "entry.js"),
    'import App from "./src/App.vue";\nglobalThis.app = App;\n',
  );
  await mkdir(path.join(root, "src"));
  await writeFile(
    path.join(root, "src/App.vue"),
    `<script setup>
import { t } from "@palamedes/core/macro";

const title = t\`Choose your tickets\`;
</script>

<template>
  <h1 data-testid="title">{{ title }}</h1>
</template>
`,
  );
  await mkdir(path.join(root, "locales"));
  for (const [locale, translation] of [
    ["en", "Choose your tickets"],
    ["de", "Wähle deine Tickets"],
  ]) {
    await writeFile(
      path.join(root, `locales/${locale}.po`),
      `msgid ""\nmsgstr ""\n"Language: ${locale}\\n"\n\nmsgid "Choose your tickets"\nmsgstr ${JSON.stringify(translation)}\n`,
    );
  }
  return root;
}
