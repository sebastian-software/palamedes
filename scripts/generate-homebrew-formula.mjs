import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { CLI_ARCHIVE_TARGETS } from "./package-cli-release-archive.mjs";

const TAG_PATTERN = /^palamedes-v(\d+\.\d+\.\d+)$/u;

export const HOMEBREW_ARCHIVE_NAMES = Object.freeze({
  darwinArm64: CLI_ARCHIVE_TARGETS["@palamedes/cli-darwin-arm64"].archiveName,
  linuxArm64: CLI_ARCHIVE_TARGETS["@palamedes/cli-linux-arm64-gnu"].archiveName,
  linuxX64: CLI_ARCHIVE_TARGETS["@palamedes/cli-linux-x64-gnu"].archiveName,
});

export function parseReleaseVersionFromTag(tag) {
  const match = TAG_PATTERN.exec(tag);
  assert.ok(match, `Expected a stable release tag like palamedes-v2.6.0, received: ${tag}`);
  return match[1];
}

export function sha256File(filePath) {
  const digest = createHash("sha256").update(readFileSync(filePath)).digest("hex");
  return digest;
}

export function renderHomebrewFormula({ tag, checksums }) {
  const version = parseReleaseVersionFromTag(tag);
  const darwinSha = checksums[HOMEBREW_ARCHIVE_NAMES.darwinArm64];
  const linuxArmSha = checksums[HOMEBREW_ARCHIVE_NAMES.linuxArm64];
  const linuxX64Sha = checksums[HOMEBREW_ARCHIVE_NAMES.linuxX64];

  assert.match(darwinSha ?? "", /^[a-f0-9]{64}$/u, "Missing valid darwin arm64 archive sha256");
  assert.match(linuxArmSha ?? "", /^[a-f0-9]{64}$/u, "Missing valid linux arm64 archive sha256");
  assert.match(linuxX64Sha ?? "", /^[a-f0-9]{64}$/u, "Missing valid linux x64 archive sha256");

  const baseUrl = `https://github.com/sebastian-software/palamedes/releases/download/${tag}`;

  return [
    "class Palamedes < Formula",
    '  desc "Native CLI for Palamedes i18n"',
    '  homepage "https://palamedes.dev"',
    `  version "${version}"`,
    '  license any_of: ["MIT", "Apache-2.0"]',
    "",
    "  on_macos do",
    "    depends_on arch: :arm64",
    "",
    "    on_arm do",
    `      url "${baseUrl}/${HOMEBREW_ARCHIVE_NAMES.darwinArm64}"`,
    `      sha256 "${darwinSha}"`,
    "    end",
    "  end",
    "",
    "  on_linux do",
    "    on_arm do",
    `      url "${baseUrl}/${HOMEBREW_ARCHIVE_NAMES.linuxArm64}"`,
    `      sha256 "${linuxArmSha}"`,
    "    end",
    "    on_intel do",
    `      url "${baseUrl}/${HOMEBREW_ARCHIVE_NAMES.linuxX64}"`,
    `      sha256 "${linuxX64Sha}"`,
    "    end",
    "  end",
    "",
    "  def install",
    '    bin.install "bin/pmds"',
    '    (share/"palamedes/locales").install Dir["share/palamedes/locales/*.pmd.json"]',
    "  end",
    "",
    "  test do",
    '    assert_match version.to_s, shell_output("#{bin}/pmds --version")',
    '    assert_match "Aufruf:", shell_output("PALAMEDES_UI_LOCALE=de #{bin}/pmds --help")',
    "  end",
    "end",
    "",
  ].join("\n");
}

export function generateCliReleaseMetadata({ dir, tag }) {
  const resolvedDir = resolve(dir);
  parseReleaseVersionFromTag(tag);

  const expectedArchives = Object.values(CLI_ARCHIVE_TARGETS)
    .map((spec) => spec.archiveName)
    .toSorted();

  const checksums = {};
  for (const archiveName of expectedArchives) {
    const archivePath = join(resolvedDir, archiveName);
    assert.ok(existsSync(archivePath), `Missing expected CLI release archive: ${archivePath}`);
    checksums[archiveName] = sha256File(archivePath);
  }

  const formula = renderHomebrewFormula({ tag, checksums });
  const formulaPath = join(resolvedDir, "palamedes.rb");
  writeFileSync(formulaPath, formula, "utf8");
  checksums["palamedes.rb"] = sha256File(formulaPath);

  const checksumLines = Object.keys(checksums)
    .toSorted()
    .map((name) => `${checksums[name]}  ${name}`);
  const checksumsPath = join(resolvedDir, "SHA256SUMS");
  writeFileSync(checksumsPath, `${checksumLines.join("\n")}\n`, "utf8");

  return { formulaPath, checksumsPath, checksums };
}

function parseCliArgs(argv) {
  let dir = "";
  let tag = "";
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === "--dir") {
      dir = argv[++index] ?? "";
    } else if (arg === "--tag") {
      tag = argv[++index] ?? "";
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  assert.ok(
    dir && tag,
    "Usage: node scripts/generate-homebrew-formula.mjs --dir <archives-dir> --tag <palamedes-vX.Y.Z>",
  );
  return { dir, tag };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const { dir, tag } = parseCliArgs(process.argv.slice(2));
  const { formulaPath, checksumsPath } = generateCliReleaseMetadata({ dir, tag });
  console.log(`Generated ${formulaPath} and ${checksumsPath}`);
}
