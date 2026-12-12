import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";

/**
 * Packs a workspace package the way `pnpm publish` does and installs the
 * archive into a temporary consumer. Package tests assert on what consumers
 * receive, not on the source tree.
 */
export function installPackedPackage(context, packageDir) {
  const sourceManifest = JSON.parse(readFileSync(path.join(packageDir, "package.json"), "utf8"));
  const slug = sourceManifest.name.replaceAll(/[^a-z0-9]+/giu, "-");
  const archiveDir = mkdtempSync(path.join(os.tmpdir(), `palamedes-pack-${slug}-`));
  const consumerRoot = mkdtempSync(path.join(os.tmpdir(), `palamedes-consumer-${slug}-`));
  context.after(() => {
    rmSync(archiveDir, { recursive: true, force: true });
    rmSync(consumerRoot, { recursive: true, force: true });
  });

  execFileSync(
    process.platform === "win32" ? "pnpm.cmd" : "pnpm",
    ["pack", "--pack-destination", archiveDir],
    {
      cwd: packageDir,
      env: { ...process.env, npm_config_cache: path.join(archiveDir, "npm-cache") },
      shell: process.platform === "win32",
      stdio: "pipe",
    },
  );
  const archive = readdirSync(archiveDir).find((entry) => entry.endsWith(".tgz"));
  assert.ok(archive, "pnpm pack did not produce an archive");
  execFileSync("tar", ["-xzf", path.join(archiveDir, archive), "-C", consumerRoot], {
    stdio: "pipe",
  });
  const packedPackage = path.join(consumerRoot, "node_modules", ...sourceManifest.name.split("/"));
  mkdirSync(path.dirname(packedPackage), { recursive: true });
  renameSync(path.join(consumerRoot, "package"), packedPackage);
  const manifest = JSON.parse(readFileSync(path.join(packedPackage, "package.json"), "utf8"));

  return {
    consumerRoot,
    manifest,
    packedPackage,
    /** Read a file from the installed package. */
    read: (file) => readFileSync(path.join(packedPackage, file), "utf8"),
    /** Make another package resolvable from the consumer. */
    link(packageName, target) {
      const linkPath = path.join(consumerRoot, "node_modules", ...packageName.split("/"));
      mkdirSync(path.dirname(linkPath), { recursive: true });
      symlinkSync(target, linkPath, process.platform === "win32" ? "junction" : "dir");
    },
    /** Run a module in the consumer; returns the finished process. */
    run(fileName, source) {
      const file = path.join(consumerRoot, fileName);
      writeFileSync(file, source);
      return spawnSync(process.execPath, [file], { cwd: consumerRoot, encoding: "utf8" });
    },
  };
}

/** An ESM-only package: `import` conditions only, no CommonJS files or fields. */
export function assertEsmOnly({ manifest, packedPackage }) {
  assert.equal(manifest.main, undefined);
  assert.equal(manifest.module, undefined);
  for (const [subpath, condition] of Object.entries(manifest.exports)) {
    assert.deepEqual(Object.keys(condition), ["types", "import"], `exports["${subpath}"]`);
  }
  const files = readdirSync(path.join(packedPackage, "dist"), { recursive: true });
  assert.equal(
    files.some((entry) => String(entry).endsWith(".cjs")),
    false,
    "dist must not contain CommonJS files",
  );
}

/** pnpm must replace every workspace range before the package reaches npm. */
export function assertNoWorkspaceRanges(manifest) {
  for (const field of ["dependencies", "peerDependencies", "optionalDependencies"]) {
    for (const [name, range] of Object.entries(manifest[field] ?? {})) {
      assert.ok(!range.startsWith("workspace:"), `${field}.${name} still uses ${range}`);
    }
  }
}
