import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { publicWorkspacePackages } from "./release-packages.mjs";
import { readReleasePolicy } from "./release-policy.mjs";
import {
  exactPinProblems,
  fuzzLockProblems,
  hasReleaseOverrides,
  lookupReleaseState,
  releaseOverrideProblems,
  releaseTagName,
} from "./release-set-rules.mjs";

const root = process.cwd();
const releasePolicy = readReleasePolicy(root);
const nativePackagePattern = /^@palamedes\/(?:core-node|cli)-.+/;
const nativeWrapperPackageNames = new Set(["@palamedes/core-node", "@palamedes/cli"]);

function readJson(file) {
  return JSON.parse(readFileSync(path.join(root, file), "utf8"));
}

function readText(file) {
  return readFileSync(path.join(root, file), "utf8");
}

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

const releaseConfig = readJson(".release-please-config.json");
const releaseManifest = readJson(".release-please-manifest.json");
const publishWorkflow = readText(".github/workflows/publish.yml");
const rootReleasePath = ".";
const rootReleaseConfig = releaseConfig.packages?.[rootReleasePath];
const rootReleaseExtraFiles = rootReleaseConfig?.["extra-files"] ?? [];

const publicPackages = publicWorkspacePackages(root).map(({ directory, name, version }) => ({
  isNative: nativePackagePattern.test(name),
  name,
  path: directory,
  version,
}));

// One globbed extra-file bumps every workspace manifest that carries a version.
// release-please skips manifests without a version string, so private packages
// stay out of the product release by omitting the field.
const expectedVersionFileGlob = "{apps,packages}/*/package.json";
const versionedPrivateManifests = ["apps", "packages"]
  .filter((directory) => existsSync(path.join(root, directory)))
  .flatMap((directory) =>
    readdirSync(path.join(root, directory)).map((name) =>
      path.join(directory, name, "package.json"),
    ),
  )
  .filter((manifestPath) => existsSync(path.join(root, manifestPath)))
  .filter((manifestPath) => {
    const manifest = readJson(manifestPath);
    return manifest.private && manifest.version !== undefined;
  });
// `--filter <name>` selects every workspace project with that name, and the
// private workspace root shares its name with the published umbrella package.
// A bare name filter there silently drags the whole workspace build into the
// publish job, so resolve each filter and reject the ambiguous ones.
const rootPackageName = readJson("package.json").name;
const workflowFilters = new Set(
  Array.from(publishWorkflow.matchAll(/--filter\s+(\S+)/g), (match) =>
    match[1].replaceAll(/^"|"$/g, "").replace(/\.\.\.$/, ""),
  )
    .filter((filter) => !filter.includes("${{"))
    .map((filter) => {
      if (!filter.startsWith("./")) {
        const collisions = [
          ...(filter === rootPackageName ? ["the workspace root"] : []),
          ...publicPackages.filter((info) => info.name === filter).map((info) => info.path),
        ];

        if (collisions.length > 1) {
          fail(
            `publish workflow filters ${filter} by name, which matches ${collisions.join(" and ")}; filter by directory instead`,
          );
        }

        return filter;
      }

      const filteredPackageJson = path.join(root, filter.slice(2), "package.json");

      if (!existsSync(filteredPackageJson)) {
        fail(`publish workflow filters ${filter}, which is not a workspace directory`);
        return filter;
      }

      return JSON.parse(readFileSync(filteredPackageJson, "utf8")).name;
    }),
);
const nativeMatrixPackages = new Set(
  Array.from(publishWorkflow.matchAll(/package_name:\s+"([^"]+)"/g), (match) => match[1]),
);
const rootCargoPath = "Cargo.toml";
const expectedVersion = cargoManifestVersion(rootCargoPath);

function hasExtraFile(expectedFile) {
  return rootReleaseExtraFiles.some(
    (file) =>
      file?.type === expectedFile.type &&
      file?.path === expectedFile.path &&
      file?.jsonpath === expectedFile.jsonpath,
  );
}

function cargoManifestVersion(file) {
  return readText(file).match(/^version = "([^"]+)"/m)?.[1];
}

function cargoLockVersion(packageName) {
  const escapedName = packageName.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return readText("Cargo.lock").match(
    new RegExp(`\\[\\[package\\]\\]\\nname = "${escapedName}"\\nversion = "([^"]+)"`),
  )?.[1];
}

// By default release-please leaves an open release pull request alone while its
// release notes stay the same. Commits of a hidden type (ci, chore, docs, ...)
// never change the notes, so a fix to this config or to a versioned file would
// not reach the release branch.
if (releaseConfig["always-update"] !== true) {
  fail(
    "release config must set always-update: true so the release PR also follows commits that do not appear in the release notes",
  );
}

if (!rootReleaseConfig) {
  fail(`${rootReleasePath} is missing from .release-please-config.json`);
} else {
  const nextVersion = rootReleaseConfig["release-as"];
  if (
    nextVersion !== undefined &&
    (!/^\d+\.\d+\.\d+$/.test(nextVersion) ||
      Number(nextVersion.split(".")[0]) < releasePolicy.minimumMajor)
  ) {
    fail(`release-as must target major >= ${releasePolicy.minimumMajor}, found ${nextVersion}`);
  }
  if (Number(expectedVersion?.split(".")[0]) < releasePolicy.minimumMajor && !nextVersion) {
    fail(
      `the major transition requires an explicit release-as target >= ${releasePolicy.minimumMajor}`,
    );
  }

  if (rootReleaseConfig.component !== "palamedes") {
    fail(`root release component is ${rootReleaseConfig.component}, expected palamedes`);
  }

  if (rootReleaseConfig["release-type"] !== "rust") {
    fail(`root release type is ${rootReleaseConfig["release-type"]}, expected rust`);
  }

  // The rust strategy already bumps every workspace member and Cargo.lock in
  // lockstep. The cargo-workspace plugin would add its own patch-bump releases
  // for crates that depend on palamedes and override that lockstep version.
  if (releaseConfig.plugins?.some((plugin) => (plugin?.type ?? plugin) === "cargo-workspace")) {
    fail("root release config must not enable the cargo-workspace plugin");
  }

  const rootCargo = readText(rootCargoPath);
  if (!/^\[package\]/mu.test(rootCargo)) {
    fail("root Cargo.toml must define the product [package]");
  }
  if (!/path\s*=\s*"crates\/palamedes\/src\/lib\.rs"/mu.test(rootCargo)) {
    fail("root Cargo.toml must keep the palamedes library source at crates/palamedes/src/lib.rs");
  }
}

if (releaseManifest[rootReleasePath] !== expectedVersion) {
  fail(
    `release manifest tracks ${releaseManifest[rootReleasePath]}, but public packages are at ${expectedVersion}`,
  );
}

const manifestVersion = releaseManifest[rootReleasePath];
// Only the overrides need the release tag, so a config without them never
// touches the network.
const { state: releaseState, error: lookupError } = hasReleaseOverrides(releaseConfig)
  ? lookupReleaseState({
      root,
      remote: process.env.PALAMEDES_RELEASE_TAG_REMOTE ?? "origin",
      tag: releaseTagName(releaseConfig, manifestVersion),
    })
  : { state: "unreleased" };
if (releaseState === "unknown") {
  // Publish validates the exact revision it ships and can simply be re-run, so
  // it fails closed. Elsewhere a network or remote problem only warns: an
  // unrelated PR should not go red on a flake, and the next main run checks
  // again.
  if (process.env.PALAMEDES_RELEASE_TAGS === "required") {
    fail(`release-as and last-release-sha cannot be checked: ${lookupError}`);
  } else {
    console.warn(`warning: skipped the post-release override check; ${lookupError}`);
  }
}

for (const problem of releaseOverrideProblems({
  releaseConfig,
  manifestVersion,
  minimumMajor: releasePolicy.minimumMajor,
  releaseState,
})) {
  fail(problem);
}

for (const problem of exactPinProblems({
  rootCargo: readText(rootCargoPath),
  buildCargo: readText("crates/palamedes-build/Cargo.toml"),
  version: expectedVersion,
  extraFiles: rootReleaseExtraFiles,
})) {
  fail(problem);
}

for (const problem of fuzzLockProblems({
  fuzzLock: readText("fuzz/Cargo.lock"),
  fuzzPackageName: readText("fuzz/Cargo.toml").match(/^name = "([^"]+)"/m)?.[1],
  version: expectedVersion,
  extraFiles: rootReleaseExtraFiles,
})) {
  fail(problem);
}

const versionFileEntries = rootReleaseExtraFiles.filter((file) => file?.type === "json");
if (
  versionFileEntries.length !== 1 ||
  versionFileEntries[0].path !== expectedVersionFileGlob ||
  versionFileEntries[0].glob !== true ||
  versionFileEntries[0].jsonpath !== "$.version"
) {
  fail(
    `root release extra-files must contain exactly one json entry with glob: true, jsonpath: "$.version", and path: "${expectedVersionFileGlob}"`,
  );
}

for (const manifestPath of versionedPrivateManifests) {
  fail(
    `${manifestPath} is private but has a version field; remove it so the release glob skips the package`,
  );
}

for (const [name, version] of [
  ["palamedes", cargoManifestVersion("Cargo.toml")],
  ["palamedes-node", cargoManifestVersion("crates/palamedes-node/Cargo.toml")],
  ["palamedes-cli", cargoManifestVersion("crates/palamedes-cli/Cargo.toml")],
  ["palamedes-plugin", cargoManifestVersion("crates/palamedes-plugin/Cargo.toml")],
  ["palamedes-build", cargoManifestVersion("crates/palamedes-build/Cargo.toml")],
  ["palamedes-i18n", cargoManifestVersion("crates/palamedes-i18n/Cargo.toml")],
  ["Cargo.lock palamedes", cargoLockVersion("palamedes")],
  ["Cargo.lock palamedes-node", cargoLockVersion("palamedes-node")],
  ["Cargo.lock palamedes-cli", cargoLockVersion("palamedes-cli")],
  ["Cargo.lock palamedes-plugin", cargoLockVersion("palamedes-plugin")],
  ["Cargo.lock palamedes-build", cargoLockVersion("palamedes-build")],
  ["Cargo.lock palamedes-i18n", cargoLockVersion("palamedes-i18n")],
]) {
  if (version !== expectedVersion) {
    fail(`${name} has version ${version}, expected ${expectedVersion}`);
  }
}

for (const packageInfo of publicPackages) {
  if (packageInfo.version !== expectedVersion) {
    fail(`${packageInfo.name} has version ${packageInfo.version}, expected ${expectedVersion}`);
  }

  if (packageInfo.isNative) {
    if (!nativeMatrixPackages.has(packageInfo.name)) {
      fail(`${packageInfo.name} is missing from the native publish matrix`);
    }
  } else if (!workflowFilters.has(packageInfo.name)) {
    fail(`${packageInfo.name} is missing from the JavaScript publish filters`);
  }

  if (nativeWrapperPackageNames.has(packageInfo.name)) {
    const platformDependencies = Object.entries(
      readJson(path.join(packageInfo.path, "package.json")).optionalDependencies ?? {},
    ).filter(([name]) => name.startsWith(`${packageInfo.name}-`));
    const platformPackageCount = publicPackages.filter((info) =>
      info.name.startsWith(`${packageInfo.name}-`),
    ).length;
    if (platformDependencies.length !== platformPackageCount) {
      fail(
        `${packageInfo.name} must declare all ${platformPackageCount} native platform dependencies`,
      );
    }
    for (const [name, version] of platformDependencies) {
      if (version !== "workspace:*") {
        fail(`${packageInfo.name} must use workspace:* for ${name}, found ${version}`);
      }
    }
  }
}

if (process.exitCode) {
  process.exit(process.exitCode);
}

console.log(
  `Release set is consistent for ${publicPackages.length} public packages at ${expectedVersion}.`,
);
