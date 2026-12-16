import npmStats from "~/data/generated/npm-stats.json";
import { NPM } from "~/data/links";

const PACKAGE_BY_PATH: Record<string, string> = {
  "/frameworks/nextjs": "@palamedes/next-plugin",
  "/frameworks/nuxt": "@palamedes/nuxt",
  "/frameworks/react-router": "@palamedes/react-router",
  "/frameworks/remix-v3": "@palamedes/remix",
  "/frameworks/solid": "@palamedes/solid",
  "/frameworks/svelte": "@palamedes/svelte",
  "/frameworks/sveltekit": "@palamedes/sveltekit",
  "/frameworks/tanstack-start": "@palamedes/tanstack",
  "/frameworks/vite": "@palamedes/vite-plugin",
  "/frameworks/vue": "@palamedes/vue",
  "/frameworks/waku": "@palamedes/waku",
};

const downloadsFormat = new Intl.NumberFormat("en", {
  notation: "compact",
  maximumFractionDigits: 1,
});

/** The package behind a framework page, with the figures of the last npm snapshot. */
export function frameworkPackage(path: string) {
  const name = PACKAGE_BY_PATH[path];
  const stats = npmStats.packages.find((entry) => entry.name === name);
  if (!name || !stats) return null;
  return {
    name,
    href: NPM(name),
    version: stats.source !== "unavailable" && stats.version ? `v${stats.version}` : undefined,
    pending: stats.released === false,
    downloads:
      stats.monthlyDownloads == null ? undefined : downloadsFormat.format(stats.monthlyDownloads),
  };
}
