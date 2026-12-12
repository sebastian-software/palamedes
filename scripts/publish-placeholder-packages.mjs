// Reserves new package names on npm, run by a maintainer under their own npm
// login:
//
//   node scripts/publish-placeholder-packages.mjs            # every unpublished @palamedes package
//   node scripts/publish-placeholder-packages.mjs --dry-run  # show the plan, upload nothing
//
// npm can only attach a trusted publisher to a package that already exists, and
// the Publish workflow authenticates through trusted publishing alone. So each
// new package needs one manual publish. This script publishes a two-file 0.0.0
// placeholder (package.json and README.md) for every public @palamedes package
// that npm does not know yet, then prints the trusted-publisher settings to
// enter on npmjs.com. It checks `npm whoami`, shows what it will publish, and
// waits for a typed confirmation. A name that already exists is skipped. npm
// itself asks for the one-time password; the script reads no credentials.
//
// The placeholder cannot collide with a release: versions come from the
// manifests in this repository, the release policy rejects everything below
// major 2, and the pipeline publishes a version only when the registry does
// not have it. The first real publish moves `latest` from 0.0.0 to the release.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline/promises";

import { publicWorkspacePackages, registryLookup } from "./release-packages.mjs";

export const PLACEHOLDER_VERSION = "0.0.0";
const SCOPE = "@palamedes/";
const REGISTRY = "https://registry.npmjs.org/";
const WORKFLOW_FILE = "publish.yml";
const CONFIRMATION = "publish";

export function placeholderFiles(packageInfo) {
  const manifest = {
    name: packageInfo.name,
    version: PLACEHOLDER_VERSION,
    description: `Reserved for ${packageInfo.manifest.description ?? packageInfo.name}.`,
    license: packageInfo.manifest.license,
    repository: packageInfo.manifest.repository,
    publishConfig: { access: "public" },
  };
  const readme = [
    `# ${packageInfo.name}`,
    "",
    "This version is a placeholder. It reserves the package name and contains no code.",
    "",
    "The first real release follows through the normal Palamedes release pipeline and replaces this version. See https://palamedes.dev for the project.",
    "",
  ].join("\n");
  return { "package.json": `${JSON.stringify(manifest, null, 2)}\n`, "README.md": readme };
}

/** What a maintainer enters under Settings → Trusted publishing on npmjs.com. */
export function trustedPublisherSettings({ manifest, workflowFile, workflowText }) {
  const url =
    typeof manifest.repository === "string" ? manifest.repository : manifest.repository?.url;
  const match = /github(?:\.com)?[:/]([^/\s]+)\/([^/\s#]+?)(?:\.git)?(?:#.*)?$/u.exec(url ?? "");
  if (!match) {
    throw new Error(`${manifest.name} has no GitHub repository URL in its manifest.`);
  }
  // A job-level `environment:` would have to be repeated in the npm entry.
  const environments = new Set(
    Array.from(
      workflowText.matchAll(/^\s+environment:\s*(?:\n\s+name:\s*)?["']?([\w-]+)["']?\s*$/gmu),
      (found) => found[1],
    ),
  );
  return {
    organization: match[1],
    repository: match[2],
    workflow: workflowFile,
    environments: [...environments],
    settingsUrl: `https://www.npmjs.com/package/${manifest.name}/access`,
  };
}

export function describeTrustedPublisher(name, settings) {
  return [
    `${name}`,
    `  Page:                 ${settings.settingsUrl}  (Settings → Trusted publishing → GitHub Actions)`,
    `  Organization or user: ${settings.organization}`,
    `  Repository:           ${settings.repository}`,
    `  Workflow filename:    ${settings.workflow}`,
    `  Environment name:     ${settings.environments.length > 0 ? settings.environments.join(" or ") : "leave empty (the workflow uses none)"}`,
    "  Allowed actions:      tick `npm publish` (the workflow publishes directly)",
    `  CLI alternative:      npm trust github ${name} --repo ${settings.organization}/${settings.repository} --file ${settings.workflow} --allow-publish`,
  ].join("\n");
}

function runNpm(args, options = {}) {
  return spawnSync(process.platform === "win32" ? "npm.cmd" : "npm", args, {
    encoding: "utf8",
    shell: process.platform === "win32",
    ...options,
  });
}

/** Ask on the terminal; `null` when the prompt is closed without an answer. */
async function askOnTerminal(question) {
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await prompt.question(question);
  } catch (error) {
    if (error?.code === "ABORT_ERR") return null;
    throw error;
  } finally {
    prompt.close();
  }
}

/**
 * The whole run, with its side effects passed in so the tests can drive it
 * without a registry. Returns the process exit code.
 */
export async function publishPlaceholders({
  args,
  packages,
  workflowText,
  lookup,
  npm,
  ask,
  isTerminal,
  log = console.log,
  error = console.error,
}) {
  const dryRun = args.includes("--dry-run");
  const names = args.filter((arg) => !arg.startsWith("--"));
  const unknownFlag = args.find((arg) => arg.startsWith("--") && arg !== "--dry-run");
  if (unknownFlag) {
    error(
      `Unknown option ${unknownFlag}.\nUsage: node scripts/publish-placeholder-packages.mjs [--dry-run] [@palamedes/<name>...]`,
    );
    return 1;
  }

  const scoped = packages.filter(({ name }) => name.startsWith(SCOPE));
  const unknownName = names.find((name) => !scoped.some((candidate) => candidate.name === name));
  if (unknownName) {
    error(`${unknownName} is not a public ${SCOPE}* package under packages/.`);
    return 1;
  }
  const targets =
    names.length === 0 ? scoped : scoped.filter((candidate) => names.includes(candidate.name));

  // Only a registry "not found" makes a name publishable. A lookup that failed
  // for another reason says nothing about the name, so it stops the run.
  const pending = [];
  const existing = [];
  for (const packageInfo of targets) {
    const state = lookup(packageInfo.name);
    if (state.state === "error") {
      error(`Could not read the registry state of ${packageInfo.name}:\n${state.detail}`);
      return 1;
    }
    (state.state === "missing" ? pending : existing).push(packageInfo);
  }

  if (names.length > 0) {
    for (const packageInfo of existing) {
      log(`${packageInfo.name} already exists on npm; skipping.`);
    }
  }
  const settingsFor = (packageInfo) =>
    describeTrustedPublisher(
      packageInfo.name,
      trustedPublisherSettings({
        manifest: packageInfo.manifest,
        workflowFile: WORKFLOW_FILE,
        workflowText,
      }),
    );

  if (pending.length === 0) {
    log(
      names.length === 0
        ? `All ${targets.length} public ${SCOPE}* package names exist on npm. Nothing to publish.`
        : "Nothing to publish.",
    );
    if (names.length > 0) {
      log("\nTrusted-publisher settings:\n");
      log(existing.map(settingsFor).join("\n\n"));
    }
    return 0;
  }

  const whoami = npm(["whoami", "--registry", REGISTRY]);
  const loggedIn = !whoami.error && whoami.status === 0;
  if (!loggedIn && !dryRun) {
    error(
      `Nobody is logged in to ${REGISTRY}. Run \`npm login\` and start this script again.\n${(whoami.stderr ?? "").trim()}`,
    );
    return 1;
  }
  const user = loggedIn ? whoami.stdout.trim() : undefined;

  log(
    loggedIn
      ? `Logged in to ${REGISTRY} as ${user}.\n`
      : `Nobody is logged in to ${REGISTRY}; a real run stops here until \`npm login\` has run.\n`,
  );
  log(
    `${dryRun ? "A real run would" : "About to"} publish ${pending.length} placeholder package(s) with public access, under the "latest" dist-tag:\n`,
  );
  for (const packageInfo of pending) {
    log(`  ${packageInfo.name}@${PLACEHOLDER_VERSION}`);
  }
  log("\nEach contains two files. For the first package they are:\n");
  for (const [file, content] of Object.entries(placeholderFiles(pending[0]))) {
    log(`--- ${file}\n${content}`);
  }

  if (dryRun) {
    log("Dry run: nothing was published.");
    return 0;
  }
  if (!isTerminal) {
    error("This script needs a terminal to ask for confirmation. Nothing was published.");
    return 1;
  }
  const answer = await ask(`Type "${CONFIRMATION}" to publish them as ${user}: `);
  if (answer?.trim() !== CONFIRMATION) {
    log("Not confirmed. Nothing was published.");
    return 0;
  }

  const published = [];
  for (const packageInfo of pending) {
    const directory = mkdtempSync(path.join(os.tmpdir(), "palamedes-placeholder-"));
    try {
      for (const [file, content] of Object.entries(placeholderFiles(packageInfo))) {
        writeFileSync(path.join(directory, file), content);
      }
      log(`\nPublishing ${packageInfo.name}@${PLACEHOLDER_VERSION} ...`);
      // npm owns the terminal here, so it can ask for the one-time password.
      const result = npm(["publish", directory, "--access", "public", "--registry", REGISTRY], {
        stdio: "inherit",
      });
      if (result.error || result.status !== 0) {
        error(`\nnpm publish failed for ${packageInfo.name}.`);
        error(
          published.length > 0
            ? `Published before the failure: ${published.map(({ name }) => name).join(", ")}.`
            : "No package was published.",
        );
        error("Fix the cause and start the script again; existing names are skipped.");
        return 1;
      }
      published.push(packageInfo);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  }

  log(`\nPublished ${published.length} placeholder package(s).`);
  log("\nNow add a trusted publisher for each one on npmjs.com:\n");
  log(published.map(settingsFor).join("\n\n"));
  log(
    "\nnpm does not validate these entries when they are saved, and its documentation says a new entry expires unless a publish succeeds within two days. Afterwards, `node scripts/check-first-publish.mjs` confirms that every name exists.",
  );
  return 0;
}

if (import.meta.main) {
  const root = process.cwd();
  process.exit(
    await publishPlaceholders({
      args: process.argv.slice(2),
      packages: publicWorkspacePackages(root),
      workflowText: readFileSync(path.join(root, ".github/workflows", WORKFLOW_FILE), "utf8"),
      lookup: (name) => registryLookup(name, "name", root),
      npm: runNpm,
      ask: askOnTerminal,
      isTerminal: Boolean(process.stdin.isTTY),
    }),
  );
}
