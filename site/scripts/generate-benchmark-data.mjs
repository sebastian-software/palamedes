import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { reactBenchmarkVersions } from "../../scripts/benchmark-tool-versions.mjs";
import { loadFrameworkBenchData } from "../../scripts/framework-bench-data.mjs";

// Site tests need these imports even when no documentation or native build ran:
// the Publish workflow runs `pnpm test` without building the site. Keep their
// projection shared with the full site prebuild.
export async function writeBenchmarkData(repoRoot) {
  const report = JSON.parse(
    await readFile(join(repoRoot, "benchmarks/e2e-workflow/results/latest.json"), "utf8"),
  );
  const versions = reactBenchmarkVersions(report);
  const frameworks = await loadFrameworkBenchData(repoRoot);
  const browserRuntime = await browserRuntimeData(repoRoot);
  const output = join(repoRoot, "site/app/data/generated");
  await mkdir(output, { recursive: true });
  await writeFile(join(output, "benchmark-versions.json"), `${JSON.stringify(versions)}\n`);
  await writeFile(join(output, "framework-bench.json"), `${JSON.stringify(frameworks, null, 2)}\n`);
  await writeFile(
    join(output, "browser-runtime.json"),
    `${JSON.stringify(browserRuntime, null, 2)}\n`,
  );
}

async function browserRuntimeData(repoRoot) {
  const report = JSON.parse(
    await readFile(join(repoRoot, "benchmarks/browser-runtime/results.json"), "utf8"),
  );
  // Keep the module inventory and provenance in the retained report, outside
  // the site's browser graph. The homepage only needs the measured byte rows.
  return {
    measuredAt: report.measuredAt,
    profiles: report.treeShakenProfiles.map(({ id, bytes }) => ({ id, bytes })),
    catalog: { messages: report.catalog.messages, bytes: report.catalog.bytes },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await writeBenchmarkData(resolve(import.meta.dirname, "../.."));
}
