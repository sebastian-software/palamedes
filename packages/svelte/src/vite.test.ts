import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { svelte } from "@sveltejs/vite-plugin-svelte";
import { build, type Rollup } from "vite";
import { afterEach, describe, expect, it } from "vitest";

import { palamedesSvelte } from "./vite";

const fixtureDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    fixtureDirectories
      .splice(0)
      .map((directory) => rm(directory, { force: true, recursive: true })),
  );
});

// Real `vite build` with the real native compiler and the real Svelte plugin:
// nothing is mocked, so this proves the preset compiles macros in a component.
describe("palamedesSvelte", () => {
  it("compiles core macros in a component script before Svelte compiles the component", async () => {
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
    // Svelte still compiled the markup.
    expect(code).toContain("svelte/internal/client");
  });

  it("selects the framework-neutral contract and leaves MDX off", () => {
    const names = palamedesSvelte({ projectRoot: "/tmp/unused" }).map((plugin) => plugin.name);

    expect(names).toContain("palamedes:transform");
    expect(names.some((name) => name.startsWith("palamedes:mdx"))).toBe(false);
  });

  it("does not let callers switch the contract back", () => {
    const options = { framework: "react", mdx: {} } as Parameters<typeof palamedesSvelte>[0];
    const names = palamedesSvelte(options).map((plugin) => plugin.name);

    expect(names.some((name) => name.startsWith("palamedes:mdx"))).toBe(false);
  });
});

async function runBuild(root: string) {
  const result = (await build({
    configFile: false,
    envFile: false,
    logLevel: "silent",
    root,
    plugins: [
      palamedesSvelte({ configPath: path.join(root, "palamedes.yaml") }),
      svelte({ configFile: false }),
    ],
    build: {
      write: false,
      rollupOptions: {
        external: [/^@palamedes\//u, /^svelte(?:\/|$)/u],
        input: path.join(root, "entry.js"),
      },
    },
  })) as Rollup.RollupOutput | Rollup.RollupOutput[];
  return (Array.isArray(result) ? result : [result]).flatMap((entry) => entry.output);
}

async function createFixture(): Promise<string> {
  const root = await realpath(await mkdtemp(path.join(os.tmpdir(), "palamedes-svelte-preset-")));
  fixtureDirectories.push(root);
  await writeFile(path.join(root, "package.json"), '{"type":"module"}');
  await writeFile(
    path.join(root, "palamedes.yaml"),
    "locales: [en, de]\nsource-locale: en\ncatalogs:\n  - path: locales/{locale}\n    include: [src]\n",
  );
  // Keep the component reachable so the bundler does not drop it.
  await writeFile(
    path.join(root, "entry.js"),
    'import App from "./src/App.svelte";\nglobalThis.app = App;\n',
  );
  await mkdir(path.join(root, "src"));
  await writeFile(
    path.join(root, "src/App.svelte"),
    `<script>
import { t } from "@palamedes/core/macro";

const title = t\`Choose your tickets\`;
</script>

<h1 data-testid="title">{title}</h1>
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
