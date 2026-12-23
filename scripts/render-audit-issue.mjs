import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const issueBodyLimit = 65_536;

export function renderAuditIssue(report, { RUN_URL, NPM_OUTCOME, CARGO_OUTCOME }) {
  const intro = [
    "The scheduled dependency audit reported findings.",
    "",
    "Check the overrides in `pnpm-workspace.yaml` and the standalone demo lockfiles under `examples/`.",
    "Pin the patched version where the parent dependency allows it.",
    "",
  ].join("\n");
  const footer = `\n\nRun: ${RUN_URL}\n`;
  const body = `${intro}\n${report}${footer}`;
  if (body.length <= issueBodyLimit) return body;

  // Keep the full fenced report in the artifact instead of cutting through an advisory.
  return (
    [
      intro,
      `The npm audit ended in ${NPM_OUTCOME} and the Rust audit ended in ${CARGO_OUTCOME}.`,
      "The report exceeds GitHub's issue limit. Download the `dependency-audit` artifact from the run below.",
    ].join("\n") + footer
  );
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const report = readFileSync("audit-report/audit-report.md", "utf8");
  process.stdout.write(renderAuditIssue(report, process.env));
}
