import { demoHosts, localeBootstrap } from "@palamedes/example-ui/vite";
import { palamedesSvelte } from "@palamedes/svelte/vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";

export default defineConfig({
  preview: { allowedHosts: demoHosts("svelte") },
  plugins: [localeBootstrap(), palamedesSvelte(), svelte()],
});
