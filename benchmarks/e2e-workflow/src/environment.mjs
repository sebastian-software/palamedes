import os from "node:os";

/*
 * One report is published per benchmark, so the report itself has to say where
 * it was measured. On a GitHub-hosted runner that is the runner image and the
 * workflow run; anywhere else it is the machine.
 */
export function machineEnvironment(env = process.env) {
  const hosted = env.GITHUB_ACTIONS === "true";
  return {
    cpu: os.cpus()[0]?.model ?? "unknown",
    cpuCount: os.cpus().length,
    memoryBytes: os.totalmem(),
    os: `${os.type()} ${os.release()}`,
    runner: hosted
      ? {
          provider: "github-hosted",
          label: env.BENCHMARK_RUNNER_LABEL ?? null,
          image: env.ImageOS ?? null,
          imageVersion: env.ImageVersion ?? null,
          runUrl:
            env.GITHUB_SERVER_URL && env.GITHUB_REPOSITORY && env.GITHUB_RUN_ID
              ? `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}/attempts/${env.GITHUB_RUN_ATTEMPT ?? "1"}`
              : null,
          revision: env.GITHUB_SHA ?? null,
        }
      : null,
  };
}

/*
 * "Intel(R) Xeon(R) Platinum 8370C CPU @ 2.80GHz" reads as "Intel Xeon Platinum
 * 8370C", and "AMD EPYC 7763 64-Core Processor" as "AMD EPYC 7763": the runner
 * is a four-CPU slice of that chip, so the chip's own core count would mislead.
 */
function cpuName(model) {
  return model
    .replaceAll(/\((?:R|TM)\)/giu, "")
    .replace(/\s+CPU\b/u, "")
    .replace(/\s*@.*$/u, "")
    .replace(/\s+\d+-Core Processor$/u, "")
    .replaceAll(/\s+/gu, " ")
    .trim();
}

export function describeMachine(environment) {
  const memory = `${Math.round(environment.memoryBytes / 2 ** 30)} GB`;
  const hardware = `${cpuName(environment.cpu)}, ${environment.cpuCount} logical CPUs, ${memory}`;
  if (!environment.runner) return `${hardware}, ${environment.os}`;
  const label = environment.runner.label ?? environment.runner.image ?? "runner";
  return `GitHub-hosted ${label} runner (${hardware})`;
}

/*
 * Hosted runners are shared machines, so a report is only published when its
 * samples agree with each other. The spread of a lane is the range of its
 * samples after dropping the lowest and highest 15 %, relative to the median:
 * with seven samples that is the range of the middle five. A single slow
 * sample does not move a median, and it does not fail this check either; a
 * lane whose samples drift apart does.
 */
export const STEADY_SPREAD_PERCENT = 10;

export function trimmedSpreadPercent(samples) {
  const sorted = [...samples].sort((left, right) => left - right);
  const trim = Math.floor(sorted.length * 0.15);
  const kept = sorted.slice(trim, sorted.length - trim);
  const median = sorted[Math.floor(sorted.length / 2)];
  return ((kept.at(-1) - kept[0]) / median) * 100;
}

export function assessSteadiness(lanes, thresholdPercent = STEADY_SPREAD_PERCENT) {
  const unsteady = lanes
    .map((lane) => ({ ...lane, spreadPercent: trimmedSpreadPercent(lane.samplesMs) }))
    .filter((lane) => lane.spreadPercent > thresholdPercent)
    .map(({ label, spreadPercent }) => ({ label, spreadPercent }));
  return {
    metric:
      "range of the samples after dropping the lowest and highest 15 %, relative to the median",
    thresholdPercent,
    steady: unsteady.length === 0,
    unsteady,
  };
}

/*
 * Every timed lane of a report: the cold samples of each tool and, where the
 * suite measures one, the warm samples. Both report shapes list their rows
 * under `profiles[].results`.
 */
export function timedLanes(report) {
  return report.profiles.flatMap((profile) =>
    profile.results.flatMap((row) => {
      const label = [profile.profile, row.framework, row.tool].filter(Boolean).join(" ");
      const cold = row.rawSamplesMs ?? row.samplesMs;
      return [
        ...(cold?.length ? [{ label: `${label} cold`, samplesMs: cold }] : []),
        ...(row.warm?.samplesMs?.length
          ? [{ label: `${label} warm`, samplesMs: row.warm.samplesMs }]
          : []),
      ];
    }),
  );
}
