// Prepares the one-time placeholder that reserves a new package name on npm.
//
// npm can only attach a trusted publisher to a package that already exists, so
// a new package needs one manual publish before the Publish workflow can take
// over. That publish is a two-file 0.0.0 placeholder under the `bootstrap`
// dist-tag: `latest` first appears with the pipeline's real release, and the
// website treats a 0.0.0 version as "first release pending".
//
// This script writes the placeholder into a temporary directory and prints the
// command to publish it. It never uploads anything.
import { mkdtempSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { publicWorkspacePackages } from "./release-packages.mjs";

export function placeholderFiles(packageInfo) {
  const manifest = {
    name: packageInfo.name,
    version: "0.0.0",
    description: `Reserved for ${packageInfo.manifest.description ?? packageInfo.name}.`,
    license: packageInfo.manifest.license,
    repository: packageInfo.manifest.repository,
    publishConfig: { access: "public" },
  };
  const readme = `# ${packageInfo.name}\n\nThis is a placeholder that reserves the package name. The package is published with the next Palamedes release; see https://palamedes.dev.\n`;
  return { "package.json": `${JSON.stringify(manifest, null, 2)}\n`, "README.md": readme };
}

if (import.meta.main) {
  const names = process.argv.slice(2);
  if (names.length === 0) {
    console.error("Usage: node ./scripts/bootstrap-package.mjs <package-name>...");
    process.exit(1);
  }
  const packages = publicWorkspacePackages();
  for (const name of names) {
    const packageInfo = packages.find((candidate) => candidate.name === name);
    if (!packageInfo) {
      console.error(`${name} is not a public package under packages/.`);
      process.exit(1);
    }
    const slug = name.replaceAll(/[^a-z0-9]+/giu, "-");
    const directory = mkdtempSync(path.join(os.tmpdir(), `palamedes-bootstrap-${slug}-`));
    for (const [file, content] of Object.entries(placeholderFiles(packageInfo))) {
      writeFileSync(path.join(directory, file), content);
    }
    console.log(`npm publish ${directory} --access public --tag bootstrap`);
  }
}
