import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";

import { generateCliReleaseMetadata } from "./generate-homebrew-formula.mjs";
import { CLI_ARCHIVE_TARGETS } from "./package-cli-release-archive.mjs";
import {
  EXPECTED_RELEASE_ASSET_NAMES,
  publishCliReleaseAssets,
  verifyLocalReleaseAssets,
} from "./publish-cli-release-assets.mjs";

function createCompleteAssetDir(tag = "palamedes-v2.8.0") {
  const dir = mkdtempSync(join(tmpdir(), "palamedes-release-assets-test-"));
  for (const spec of Object.values(CLI_ARCHIVE_TARGETS)) {
    writeFileSync(join(dir, spec.archiveName), `archive-bytes:${spec.archiveName}\n`, "utf8");
  }
  generateCliReleaseMetadata({ dir, tag });
  return dir;
}

describe("publish-cli-release-assets", () => {
  it("verifies a complete generated CLI release asset directory", () => {
    const dir = createCompleteAssetDir();
    try {
      const result = verifyLocalReleaseAssets(dir);
      assert.deepEqual(result.assets, [...EXPECTED_RELEASE_ASSET_NAMES]);
      assert.equal(Object.keys(result.checksums).length, 8);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("rejects checksum mismatches and stray files", () => {
    const dir = createCompleteAssetDir();
    try {
      writeFileSync(join(dir, "extra.txt"), "stray", "utf8");
      assert.throws(() => verifyLocalReleaseAssets(dir), /Expected exact CLI release asset set/u);

      rmSync(join(dir, "extra.txt"));
      const firstArchive = Object.values(CLI_ARCHIVE_TARGETS)[0].archiveName;
      writeFileSync(join(dir, firstArchive), "tampered", "utf8");
      assert.throws(() => verifyLocalReleaseAssets(dir), /SHA256SUMS mismatch/u);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("waits for a draft release, replaces stale draft assets, uploads verified assets, and publishes", async () => {
    const dir = createCompleteAssetDir("palamedes-v2.8.0");
    try {
      const { checksums } = verifyLocalReleaseAssets(dir);
      const calls = [];
      let viewCount = 0;
      let uploadedAssets = [
        { name: "SHA256SUMS", digest: "sha256:0000" },
        { name: "palamedes.rb", digest: "sha256:0000" },
      ];

      const runGh = (args) => {
        calls.push(args);
        if (args[0] === "release" && args[1] === "view") {
          viewCount += 1;
          if (viewCount === 1) {
            throw new Error("release not found");
          }
          return JSON.stringify({
            isDraft: true,
            tagName: "palamedes-v2.8.0",
            assets: uploadedAssets,
          });
        }
        if (args[0] === "release" && args[1] === "delete-asset") {
          uploadedAssets = uploadedAssets.filter((asset) => asset.name !== args[3]);
          return "";
        }
        if (args[0] === "release" && args[1] === "upload") {
          uploadedAssets = EXPECTED_RELEASE_ASSET_NAMES.map((name) => ({
            name,
            digest: `sha256:${checksums[name]}`,
          }));
          return "";
        }
        if (args[0] === "release" && args[1] === "edit") {
          return "";
        }
        throw new Error(`Unexpected gh args: ${args.join(" ")}`);
      };

      let sleeps = 0;
      const result = await publishCliReleaseAssets({
        dir,
        tag: "palamedes-v2.8.0",
        runGh,
        async sleep() {
          sleeps += 1;
        },
        maxAttempts: 3,
        delayMs: 1,
      });

      assert.equal(result.status, "published");
      assert.equal(sleeps, 1);
      assert.deepEqual(
        calls.map((args) => args.slice(0, 2)),
        [
          ["release", "view"],
          ["release", "view"],
          ["release", "delete-asset"],
          ["release", "delete-asset"],
          ["release", "upload"],
          ["release", "view"],
          ["release", "edit"],
        ],
      );
      assert.deepEqual(calls.at(-1), ["release", "edit", "palamedes-v2.8.0", "--draft=false"]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("treats an already-published release with matching digests as idempotent success", async () => {
    const dir = createCompleteAssetDir("palamedes-v2.8.0");
    try {
      const { checksums } = verifyLocalReleaseAssets(dir);
      const calls = [];
      const result = await publishCliReleaseAssets({
        dir,
        tag: "palamedes-v2.8.0",
        runGh(args) {
          calls.push(args);
          return JSON.stringify({
            isDraft: false,
            tagName: "palamedes-v2.8.0",
            assets: EXPECTED_RELEASE_ASSET_NAMES.map((name) => ({
              name,
              digest: `sha256:${checksums[name]}`,
            })),
          });
        },
        async sleep() {},
      });

      assert.equal(result.status, "already-published");
      assert.equal(calls.length, 1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("fails clearly when a release is already published without the expected assets", async () => {
    const dir = createCompleteAssetDir("palamedes-v2.8.0");
    try {
      await assert.rejects(
        () =>
          publishCliReleaseAssets({
            dir,
            tag: "palamedes-v2.8.0",
            runGh: () =>
              JSON.stringify({
                isDraft: false,
                tagName: "palamedes-v2.8.0",
                assets: [],
              }),
            async sleep() {},
          }),
        /already published \(immutable\)/u,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("refuses to touch a draft release containing unexpected assets", async () => {
    const dir = createCompleteAssetDir("palamedes-v2.8.0");
    try {
      await assert.rejects(
        () =>
          publishCliReleaseAssets({
            dir,
            tag: "palamedes-v2.8.0",
            runGh: () =>
              JSON.stringify({
                isDraft: true,
                tagName: "palamedes-v2.8.0",
                assets: [{ name: "unexpected.bin", digest: "sha256:abcd" }],
              }),
            async sleep() {},
          }),
        /contains unexpected assets/u,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
