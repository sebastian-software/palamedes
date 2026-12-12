import { mkdtemp, realpath, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import type { Nuxt } from "@nuxt/schema";
import { afterEach, describe, expect, it } from "vitest";

import palamedesNuxt, { type ModuleOptions } from "./module";

const directories: string[] = [];

afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true })));
});

// The demo application's browser suite covers the module inside a real Nuxt
// build. This checks the one failure a new application meets first.
describe("@palamedes/nuxt", () => {
  it("names the request policy file an application has not created yet", async () => {
    const rootDir = await realpath(await mkdtemp(path.join(os.tmpdir(), "palamedes-nuxt-")));
    directories.push(rootDir);
    const nuxt = {
      _version: "4.6.2",
      options: {
        rootDir,
        alias: { "~~": rootDir },
        build: { transpile: [] },
        dev: true,
        future: { compatibilityVersion: 4 },
        palamedes: {},
      },
      hook() {},
      async callHook() {},
      hooks: { hook() {}, async callHook() {} },
    } as unknown as Nuxt;

    // Nuxt passes the user's partial options; the module fills in its defaults.
    await expect(palamedesNuxt({} as ModuleOptions, nuxt)).rejects.toThrow(
      /could not find the request policy file "~~\/server\/palamedes".*defineRequestI18n\(\)/su,
    );
  });

  it("declares its config key and supported Nuxt range", async () => {
    await expect(palamedesNuxt.getMeta?.()).resolves.toMatchObject({
      name: "@palamedes/nuxt",
      configKey: "palamedes",
      compatibility: { nuxt: ">=4.6.0" },
    });
  });
});
