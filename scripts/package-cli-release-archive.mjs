import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const REQUIRED_UI_LOCALES = Object.freeze(["en", "de", "es", "fr"]);

export const CLI_ARCHIVE_TARGETS = Object.freeze({
  "@palamedes/cli-darwin-arm64": Object.freeze({
    packageDir: "packages/cli-darwin-arm64",
    target: "aarch64-apple-darwin",
    binaryName: "pmds",
    format: "tar.gz",
    archiveName: "palamedes-aarch64-apple-darwin.tar.gz",
  }),
  "@palamedes/cli-linux-x64-gnu": Object.freeze({
    packageDir: "packages/cli-linux-x64-gnu",
    target: "x86_64-unknown-linux-gnu",
    binaryName: "pmds",
    format: "tar.gz",
    archiveName: "palamedes-x86_64-unknown-linux-gnu.tar.gz",
  }),
  "@palamedes/cli-linux-arm64-gnu": Object.freeze({
    packageDir: "packages/cli-linux-arm64-gnu",
    target: "aarch64-unknown-linux-gnu",
    binaryName: "pmds",
    format: "tar.gz",
    archiveName: "palamedes-aarch64-unknown-linux-gnu.tar.gz",
  }),
  "@palamedes/cli-linux-x64-musl": Object.freeze({
    packageDir: "packages/cli-linux-x64-musl",
    target: "x86_64-unknown-linux-musl",
    binaryName: "pmds",
    format: "tar.gz",
    archiveName: "palamedes-x86_64-unknown-linux-musl.tar.gz",
  }),
  "@palamedes/cli-linux-arm64-musl": Object.freeze({
    packageDir: "packages/cli-linux-arm64-musl",
    target: "aarch64-unknown-linux-musl",
    binaryName: "pmds",
    format: "tar.gz",
    archiveName: "palamedes-aarch64-unknown-linux-musl.tar.gz",
  }),
  "@palamedes/cli-win32-x64-msvc": Object.freeze({
    packageDir: "packages/cli-win32-x64-msvc",
    target: "x86_64-pc-windows-msvc",
    binaryName: "pmds.exe",
    format: "zip",
    archiveName: "palamedes-x86_64-pc-windows-msvc.zip",
  }),
});

const SUPPORT_FILES = ["LICENSE-MIT", "LICENSE-APACHE", "README.md"];

export function archiveEntriesForTarget() {
  return ["bin", "share", ...SUPPORT_FILES];
}

function createArchive(stageDir, archivePath, format) {
  const entries = archiveEntriesForTarget();
  if (format === "tar.gz") {
    execFileSync("tar", ["-czf", archivePath, "-C", stageDir, ...entries], {
      stdio: "inherit",
    });
    return;
  }
  if (format === "zip") {
    if (process.platform === "win32") {
      execFileSync("tar", ["-a", "-cf", archivePath, "-C", stageDir, ...entries], {
        stdio: "inherit",
      });
    } else {
      execFileSync("zip", ["-rq", archivePath, ...entries], {
        cwd: stageDir,
        stdio: "inherit",
      });
    }
    return;
  }
  throw new Error(`Unsupported archive format: ${format}`);
}

function extractArchive(archivePath, destinationDir, format) {
  if (format === "tar.gz") {
    execFileSync("tar", ["-xzf", archivePath, "-C", destinationDir], {
      stdio: "inherit",
    });
    return;
  }
  if (format === "zip") {
    if (process.platform === "win32") {
      execFileSync("tar", ["-xf", archivePath, "-C", destinationDir], {
        stdio: "inherit",
      });
    } else {
      execFileSync("unzip", ["-q", archivePath, "-d", destinationDir], {
        stdio: "inherit",
      });
    }
    return;
  }
  throw new Error(`Unsupported archive format: ${format}`);
}

export function packageCliReleaseArchive({ packageName, packageDir, outDir, verify = false }) {
  const spec = CLI_ARCHIVE_TARGETS[packageName];
  if (!spec) {
    throw new Error(`Unsupported CLI archive package: ${packageName}`);
  }
  const resolvedPackageDir = resolve(packageDir ?? spec.packageDir);
  const resolvedOutDir = resolve(outDir);
  const sourceBinary = join(resolvedPackageDir, "bin", spec.binaryName);
  const sourceLocalesDir = join(resolvedPackageDir, "bin", "pmds-locales");

  assert.ok(existsSync(sourceBinary), `Missing CLI binary: ${sourceBinary}`);
  for (const locale of REQUIRED_UI_LOCALES) {
    const catalogPath = join(sourceLocalesDir, `${locale}.pmd.json`);
    assert.ok(existsSync(catalogPath), `Missing CLI UI catalog: ${catalogPath}`);
  }
  for (const file of SUPPORT_FILES) {
    const filePath = join(resolvedPackageDir, file);
    assert.ok(existsSync(filePath), `Missing package support file: ${filePath}`);
  }

  mkdirSync(resolvedOutDir, { recursive: true });
  const workDir = mkdtempSync(join(tmpdir(), "palamedes-cli-archive-"));
  const stageDir = join(workDir, "stage");
  const archivePath = join(resolvedOutDir, spec.archiveName);

  try {
    const stageBinDir = join(stageDir, "bin");
    const stageLocalesDir = join(stageDir, "share", "palamedes", "locales");
    mkdirSync(stageBinDir, { recursive: true });
    mkdirSync(stageLocalesDir, { recursive: true });

    const stagedBinary = join(stageBinDir, spec.binaryName);
    copyFileSync(sourceBinary, stagedBinary);
    if (process.platform !== "win32" && spec.format === "tar.gz") {
      chmodSync(stagedBinary, 0o755);
    }

    for (const locale of REQUIRED_UI_LOCALES) {
      copyFileSync(
        join(sourceLocalesDir, `${locale}.pmd.json`),
        join(stageLocalesDir, `${locale}.pmd.json`),
      );
    }
    for (const file of SUPPORT_FILES) {
      copyFileSync(join(resolvedPackageDir, file), join(stageDir, file));
    }

    rmSync(archivePath, { force: true });
    createArchive(stageDir, archivePath, spec.format);

    if (verify) {
      const verifyDir = join(workDir, "verify");
      mkdirSync(verifyDir, { recursive: true });
      extractArchive(archivePath, verifyDir, spec.format);
      const extractedBinary = join(verifyDir, "bin", spec.binaryName);
      assert.ok(existsSync(extractedBinary), `Extracted archive is missing ${extractedBinary}`);
      assert.ok(
        !existsSync(join(verifyDir, "bin", "pmds-locales")),
        "Standalone FHS archive must place catalogs in share/palamedes/locales, not bin/pmds-locales",
      );
      for (const locale of REQUIRED_UI_LOCALES) {
        assert.ok(
          existsSync(join(verifyDir, "share", "palamedes", "locales", `${locale}.pmd.json`)),
          `Extracted archive is missing share/palamedes/locales/${locale}.pmd.json`,
        );
      }

      const env = { ...process.env, PALAMEDES_UPDATE_CHECK: "0" };
      delete env.PALAMEDES_UI_CATALOG_DIR;
      delete env.PALAMEDES_UI_LOCALE;
      delete env.LC_ALL;
      delete env.LC_MESSAGES;
      delete env.LANG;

      const versionOutput = execFileSync(extractedBinary, ["version"], {
        cwd: verifyDir,
        env,
        encoding: "utf8",
      });
      assert.ok(
        versionOutput.includes("pmds (Palamedes)"),
        `Unexpected version output from standalone archive: ${versionOutput}`,
      );

      const germanHelp = execFileSync(extractedBinary, ["--help"], {
        cwd: verifyDir,
        env: { ...env, PALAMEDES_UI_LOCALE: "de" },
        encoding: "utf8",
      });
      assert.ok(
        germanHelp.includes("Aufruf:"),
        `Expected localized German help from FHS share/palamedes/locales: ${germanHelp}`,
      );
    }
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }

  return { archivePath, spec };
}

function parseCliArgs(argv) {
  let packageName = "";
  let packageDir;
  let outDir = "dist/cli-archives";
  let verify = false;

  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === "--package") {
      packageName = argv[++index] ?? "";
    } else if (arg === "--package-dir") {
      packageDir = argv[++index];
    } else if (arg === "--out-dir") {
      outDir = argv[++index] ?? outDir;
    } else if (arg === "--verify") {
      verify = true;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  assert.ok(
    packageName,
    "Usage: node scripts/package-cli-release-archive.mjs --package <@palamedes/cli-...> [--package-dir <dir>] [--out-dir <dir>] [--verify]",
  );
  return { packageName, packageDir, outDir, verify };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const options = parseCliArgs(process.argv.slice(2));
  const { archivePath } = packageCliReleaseArchive(options);
  console.log(`Packaged standalone CLI archive: ${archivePath}`);
}
