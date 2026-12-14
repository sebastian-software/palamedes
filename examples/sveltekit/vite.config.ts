import { palamedesSvelteKit } from "@palamedes/sveltekit/vite";
import adapter from "@sveltejs/adapter-node";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";

export default defineConfig({
  // The shared demo package ships source that the server build must compile.
  ssr: { noExternal: ["@palamedes/example-ui"] },
  plugins: [
    palamedesSvelteKit({ failOnMissing: true }),
    // Catalog import maps need root-relative asset URLs.
    sveltekit({ adapter: adapter(), paths: { relative: false } }),
  ],
});
