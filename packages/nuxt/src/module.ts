import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { addPlugin, addVitePlugin, createResolver, defineNuxtModule, resolvePath } from "@nuxt/kit";
import type { NuxtModule } from "@nuxt/schema";
import { loadPalamedesConfigSync } from "@palamedes/config";
import { createViteCatalogDelivery } from "@palamedes/vite-plugin/delivery";
import { palamedesVue } from "@palamedes/vue/vite";
import type { NitroConfig } from "nitropack";

export type { NuxtI18nOptions, NuxtRequestI18n } from "./request";

/** Options under the `palamedes` key of `nuxt.config.ts`. */
export interface ModuleOptions {
  /**
   * The request policy file. Its default export, typed by `defineRequestI18n()`
   * from `@palamedes/nuxt/request`, resolves each request's locale. Nuxt
   * aliases such as `~~` are supported.
   * @default "~~/server/palamedes"
   */
  request: string;
  /**
   * Fail the build when a message has no translation.
   * @default false
   */
  failOnMissing: boolean;
}

const PALAMEDES_RUNTIME_PACKAGES = /^@palamedes\/(?:core|runtime)(?:\/|$)/u;

const palamedesNuxtModule: NuxtModule<ModuleOptions> = defineNuxtModule<ModuleOptions>({
  meta: {
    name: "@palamedes/nuxt",
    configKey: "palamedes",
    compatibility: { nuxt: ">=4.6.0" },
  },
  defaults: {
    request: "~~/server/palamedes",
    failOnMissing: false,
  },
  async setup(options, nuxt) {
    const resolver = createResolver(import.meta.url);
    // This file is `dist/module.mjs` once built and `src/module.ts` in the
    // package's own tests; the runtime entries sit next to it either way.
    const moduleDirectory = path.dirname(fileURLToPath(import.meta.url));
    const runtimeExtension = path.extname(fileURLToPath(import.meta.url));
    const runtimeFile = (name: string) => resolver.resolve(`./runtime/${name}${runtimeExtension}`);

    const requestModule = await resolvePath(options.request, {
      cwd: nuxt.options.rootDir,
      alias: nuxt.options.alias,
    });
    if (!existsSync(requestModule)) {
      throw new Error(
        `@palamedes/nuxt could not find the request policy file ${JSON.stringify(options.request)} (resolved to ${requestModule}). Create it with a default export from defineRequestI18n(), or set palamedes.request in nuxt.config.`,
      );
    }
    nuxt.options.alias["#palamedes/request"] = requestModule;

    nuxt.options.build.transpile.push(PALAMEDES_RUNTIME_PACKAGES, moduleDirectory);
    addVitePlugin(() => ({
      name: "palamedes:nuxt-server-catalog-owner",
      enforce: "pre",
      resolveId(id, _importer, resolveOptions) {
        if (
          !nuxt.options.dev &&
          id === "virtual:palamedes/server-catalogs" &&
          (resolveOptions?.ssr || this.environment?.name === "ssr")
        ) {
          // Nitro owns one catalog store shared by page rendering and API handlers.
          return { id, external: true };
        }
      },
    }));
    const compilerOptions = {
      projectRoot: nuxt.options.rootDir,
      failOnMissing: options.failOnMissing,
    };
    addVitePlugin(() => palamedesVue(compilerOptions));
    // Catalog import maps use absolute URLs, so the adapter replaces Nuxt's
    // relative Vite base. This is why deployments must be root-mounted.
    addVitePlugin(() => ({
      name: "palamedes:nuxt-base",
      enforce: "post",
      config: () => (nuxt.options.dev ? undefined : { base: "/" }),
    }));
    addPlugin({ src: runtimeFile("plugin.server"), mode: "server", order: -25 });
    addPlugin({ src: runtimeFile("plugin.client"), mode: "client", order: -25 });
    nuxt.hook("nitro:config", (nitroConfig) => {
      // Nuxt types this hook loosely unless Nitro's types are installed next to it.
      const config = nitroConfig as NitroConfig;
      config.alias ||= {};
      config.alias["#palamedes/request"] = requestModule;
      config.publicAssets ||= [];
      if (!nuxt.options.dev) {
        config.publicAssets.push({
          dir: path.join(nuxt.options.buildDir, "dist/client/assets"),
          baseURL: "/assets",
          maxAge: 31_536_000,
        });
      }
      config.plugins ||= [];
      config.plugins.push(runtimeFile("nitro"));
      config.rollupConfig ||= {};
      config.rollupConfig.plugins ||= [];
      const rollupPlugins = config.rollupConfig.plugins;
      if (!Array.isArray(rollupPlugins)) {
        throw new TypeError("@palamedes/nuxt expects nitro.rollupConfig.plugins to be an array.");
      }
      // Nitro compiles server routes with the same macro compiler, as a server build.
      rollupPlugins.push(...palamedesVue({ ...compilerOptions, environment: "server" }));
      config.externals ||= {};
      config.externals.inline ||= [];
      // These packages import generated catalog modules or the request policy,
      // which only the application build can resolve.
      config.externals.inline.push(PALAMEDES_RUNTIME_PACKAGES, moduleDirectory);
      for (const name of ["@palamedes/core", "@palamedes/runtime"]) {
        config.externals.inline.push(path.dirname(fileURLToPath(import.meta.resolve(name))));
      }
      config.virtual ||= {};
      config.virtual["#palamedes/catalog-bindings"] = () => {
        if (nuxt.options.dev) return "export default null;";
        const delivery = createViteCatalogDelivery({
          clientDirectory: path.join(nuxt.options.buildDir, "dist/client"),
        });
        const { locales } = loadPalamedesConfigSync({ projectRoot: nuxt.options.rootDir });
        return `export default ${JSON.stringify(Object.fromEntries(locales.map((locale) => [locale, delivery.getLocaleBinding(locale)])))};`;
      };
    });
  },
});

export default palamedesNuxtModule;
