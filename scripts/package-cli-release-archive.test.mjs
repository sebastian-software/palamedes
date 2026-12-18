import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";

import {
  CLI_ARCHIVE_TARGETS,
  REQUIRED_UI_LOCALES,
  packageCliReleaseArchive,
} from "./package-cli-release-archive.mjs";

function createFakeCliPackage(rootDir, { binaryName }) {
  const pkgDir = join(rootDir, "pkg");
  const binDir = join(pkgDir, "bin");
  const localesDir = join(binDir, "pmds-locales");
  mkdirSync(localesDir, { recursive: true });
  const binaryPath = join(binDir, binaryName);
  writeFileSync(binaryPath, "#!/bin/sh\necho fake-binary\n", "utf8");
  if (process.platform !== "win32") chmodSync(binaryPath, 0o755);
  for (const locale of REQUIRED_UI_LOCALES) {
    writeFileSync(join(localesDir, `${locale}.pmd.json`), `{"locale":"${locale}"}\n`, "utf8");
  }
  writeFileSync(join(pkgDir, "LICENSE-MIT"), "MIT\n", "utf8");
  writeFileSync(join(pkgDir, "LICENSE-APACHE"), "Apache-2.0\n", "utf8");
  writeFileSync(join(pkgDir, "README.md"), "# CLI\n", "utf8");
  return pkgDir;
}

describe("package-cli-release-archive", () => {
  it("maps all six native CLI packages to distinct target archives", () => {
    const names = Object.keys(CLI_ARCHIVE_TARGETS);
    assert.equal(names.length, 6);
    const archives = new Set(Object.values(CLI_ARCHIVE_TARGETS).map((spec) => spec.archiveName));
    assert.equal(archives.size, 6);
  });

  it("packages Unix CLI binaries with FHS share/palamedes/locales layout", () => {
    const workDir = mkdtempSync(join(tmpdir(), "palamedes-archive-test-"));
    try {
      const pkgDir = createFakeCliPackage(workDir, { binaryName: "pmds" });
      const outDir = join(workDir, "out");
      const { archivePath } = packageCliReleaseArchive({
        packageName: "@palamedes/cli-darwin-arm64",
        packageDir: pkgDir,
        outDir,
        verify: false,
      });

      const listing = execFileSync("tar", ["-tzf", archivePath], { encoding: "utf8" })
        .split(/\r?\n/u)
        .filter(Boolean)
        .map((line) => line.replace(/^\.\//u, ""));

      assert.ok(listing.includes("bin/pmds"), `missing bin/pmds in ${listing.join(", ")}`);
      for (const locale of REQUIRED_UI_LOCALES) {
        assert.ok(
          listing.includes(`share/palamedes/locales/${locale}.pmd.json`),
          `missing share/palamedes/locales/${locale}.pmd.json`,
        );
      }
      assert.ok(
        !listing.some((entry) => entry.includes("pmds-locales")),
        "standalone archive should use share/palamedes/locales instead of bin/pmds-locales",
      );
      assert.ok(listing.includes("LICENSE-MIT"));
      assert.ok(listing.includes("LICENSE-APACHE"));
      assert.ok(listing.includes("README.md"));
    } finally {
      rmSync(workDir, { recursive: true, force: true });
    }
  });

  it("fails when any required UI catalog is missing", () => {
    const workDir = mkdtempSync(join(tmpdir(), "palamedes-archive-missing-"));
    try {
      const pkgDir = createFakeCliPackage(workDir, { binaryName: "pmds" });
      rmSync(join(pkgDir, "bin", "pmds-locales", "fr.pmd.json"));
      assert.throws(
        () =>
          packageCliReleaseArchive({
            packageName: "@palamedes/cli-linux-x64-gnu",
            packageDir: pkgDir,
            outDir: join(workDir, "out"),
          }),
        /Missing CLI UI catalog.*fr\.pmd\.json/u,
      );
    } finally {
      rmSync(workDir, { recursive: true, force: true });
    }
  });
});
