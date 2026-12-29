import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { parseReleaseVersionFromTag, sha256File } from "./generate-homebrew-formula.mjs";
import { CLI_ARCHIVE_TARGETS } from "./package-cli-release-archive.mjs";

const ARCHIVE_NAMES = Object.values(CLI_ARCHIVE_TARGETS)
  .map((spec) => spec.archiveName)
  .toSorted();

export const EXPECTED_RELEASE_PAYLOAD_NAMES = Object.freeze(
  [...ARCHIVE_NAMES, "palamedes.rb"].toSorted(),
);

export const EXPECTED_RELEASE_ASSET_NAMES = Object.freeze(
  [...EXPECTED_RELEASE_PAYLOAD_NAMES, "SHA256SUMS"].toSorted(),
);

function defaultRunGh(args) {
  return execFileSync("gh", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function defaultSleep(ms) {
  return new Promise((resolvePromise) => {
    setTimeout(resolvePromise, ms);
  });
}

function sameNameSet(actualNames, expectedNames) {
  const actualSorted = [...actualNames].toSorted();
  const expectedSorted = [...expectedNames].toSorted();
  return (
    actualSorted.length === expectedSorted.length &&
    actualSorted.every((name, index) => name === expectedSorted[index])
  );
}

export function verifyLocalReleaseAssets(dir) {
  const resolvedDir = resolve(dir);
  const actualEntries = readdirSync(resolvedDir).toSorted();
  assert.ok(
    sameNameSet(actualEntries, EXPECTED_RELEASE_ASSET_NAMES),
    `Expected exact CLI release asset set [${EXPECTED_RELEASE_ASSET_NAMES.join(", ")}], found [${actualEntries.join(", ")}]`,
  );

  const checksumsFile = join(resolvedDir, "SHA256SUMS");
  const checksumsStat = lstatSync(checksumsFile);
  assert.ok(
    !checksumsStat.isSymbolicLink() && checksumsStat.isFile() && checksumsStat.size > 0,
    "SHA256SUMS must be a non-empty regular file",
  );

  const recordedChecksums = {};
  const lines = readFileSync(checksumsFile, "utf8")
    .split(/\r?\n/u)
    .filter((line) => line.length > 0);
  for (const line of lines) {
    const match = /^([a-f0-9]{64}) {2}(.+)$/u.exec(line);
    assert.ok(match, `Invalid SHA256SUMS entry: ${line}`);
    const [, digest, filename] = match;
    assert.ok(!(filename in recordedChecksums), `Duplicate SHA256SUMS entry: ${filename}`);
    recordedChecksums[filename] = digest;
  }

  assert.ok(
    sameNameSet(Object.keys(recordedChecksums), EXPECTED_RELEASE_PAYLOAD_NAMES),
    `SHA256SUMS must cover [${EXPECTED_RELEASE_PAYLOAD_NAMES.join(", ")}], found [${Object.keys(recordedChecksums).toSorted().join(", ")}]`,
  );

  const checksums = {};
  for (const filename of EXPECTED_RELEASE_PAYLOAD_NAMES) {
    const filePath = join(resolvedDir, filename);
    const stat = lstatSync(filePath);
    assert.ok(
      !stat.isSymbolicLink() && stat.isFile() && stat.size > 0,
      `Expected a non-empty regular release asset: ${filename}`,
    );
    const actualDigest = sha256File(filePath);
    assert.equal(actualDigest, recordedChecksums[filename], `SHA256SUMS mismatch for ${filename}`);
    checksums[filename] = actualDigest;
  }
  checksums.SHA256SUMS = sha256File(checksumsFile);

  return {
    resolvedDir,
    assets: [...EXPECTED_RELEASE_ASSET_NAMES],
    checksums,
  };
}

function viewRelease(tag, runGh) {
  const output = runGh(["release", "view", tag, "--json", "isDraft,tagName,assets"]);
  const state = JSON.parse(output);
  assert.equal(state.tagName, tag, `Unexpected release tag: ${state.tagName}`);
  assert.equal(typeof state.isDraft, "boolean", "Release view must report boolean isDraft");
  assert.ok(Array.isArray(state.assets), "Release view must report an assets array");
  return state;
}

function assetsMatchLocal(remoteAssets, localChecksums) {
  const remoteNames = remoteAssets.map((asset) => asset.name);
  if (!sameNameSet(remoteNames, EXPECTED_RELEASE_ASSET_NAMES)) {
    return false;
  }
  for (const asset of remoteAssets) {
    if (typeof asset.digest === "string" && asset.digest.length > 0) {
      const expected = `sha256:${localChecksums[asset.name]}`;
      if (asset.digest !== expected) {
        return false;
      }
    }
  }
  return true;
}

export async function publishCliReleaseAssets({
  dir,
  tag,
  runGh = defaultRunGh,
  sleep = defaultSleep,
  maxAttempts = 18,
  delayMs = 10_000,
}) {
  parseReleaseVersionFromTag(tag);
  const { resolvedDir, assets, checksums } = verifyLocalReleaseAssets(dir);

  let releaseState = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      releaseState = viewRelease(tag, runGh);
      break;
    } catch (error) {
      if (attempt === maxAttempts) {
        throw new Error(
          `GitHub release ${tag} did not appear within ${maxAttempts} attempts: ${error instanceof Error ? error.message : String(error)}`,
          { cause: error },
        );
      }
      console.log(`Waiting for GitHub release ${tag} (attempt ${attempt}/${maxAttempts})...`);
      await sleep(delayMs);
    }
  }

  if (!releaseState.isDraft) {
    if (assetsMatchLocal(releaseState.assets, checksums)) {
      console.log(`GitHub release ${tag} is already published with the verified CLI asset set.`);
      return { status: "already-published", tag, assets };
    }
    throw new Error(
      `GitHub release ${tag} is already published (immutable) and does not match the expected CLI asset set.`,
    );
  }

  const expectedSet = new Set(EXPECTED_RELEASE_ASSET_NAMES);
  const unexpectedExisting = releaseState.assets
    .map((asset) => asset.name)
    .filter((name) => !expectedSet.has(name));
  assert.equal(
    unexpectedExisting.length,
    0,
    `Draft release ${tag} contains unexpected assets: ${unexpectedExisting.join(", ")}`,
  );

  for (const existing of releaseState.assets) {
    runGh(["release", "delete-asset", tag, existing.name, "--yes"]);
  }

  runGh(["release", "upload", tag, ...assets.map((name) => join(resolvedDir, name))]);

  const uploadedState = viewRelease(tag, runGh);
  assert.ok(uploadedState.isDraft, `Expected ${tag} to remain a draft before final verification`);
  assert.ok(
    assetsMatchLocal(uploadedState.assets, checksums),
    `Uploaded assets on draft release ${tag} did not match the expected local asset digests`,
  );

  runGh(["release", "edit", tag, "--draft=false"]);
  console.log(`Uploaded ${assets.length} verified CLI assets and published GitHub release ${tag}.`);
  return { status: "published", tag, assets };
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
    "Usage: node scripts/publish-cli-release-assets.mjs --dir <archives-dir> --tag <palamedes-vX.Y.Z>",
  );
  return { dir, tag };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const { dir, tag } = parseCliArgs(process.argv.slice(2));
  await publishCliReleaseAssets({ dir, tag });
}
