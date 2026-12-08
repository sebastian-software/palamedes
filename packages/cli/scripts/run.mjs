import { spawnNative } from "./native.mjs";
import { resolveNativeExecutable } from "./platform.mjs";

export async function runCli(argv, options = {}) {
  const resolveExecutable = options.resolveNativeExecutable ?? resolveNativeExecutable;
  const runNative = options.runNative ?? spawnNative;
  let nativeExecutable = options.nativeExecutable;
  try {
    nativeExecutable ??= resolveExecutable();
  } catch (error) {
    const stderr = options.io?.stderr ?? ((value) => process.stderr.write(value));
    stderr(`${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  }
  try {
    const env = { ...process.env };
    delete env.PALAMEDES_NPM_NODE_MAJOR;
    if (process.versions.node && !process.versions.bun && !process.versions.deno) {
      const major = process.versions.node.split(".")[0];
      if (/^[1-9][0-9]{0,2}$/.test(major)) env.PALAMEDES_NPM_NODE_MAJOR = major;
    }
    return await runNative(argv, {
      cwd: options.cwd ?? process.cwd(),
      nativeExecutable,
      env,
    });
  } catch (error) {
    const stderr = options.io?.stderr ?? ((value) => process.stderr.write(value));
    stderr(
      `Could not run Palamedes native CLI: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    return 1;
  }
}
