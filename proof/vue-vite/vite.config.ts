import { demoHosts, localeBootstrap } from "../shared-demo/vite.mjs";
import { palamedesVue } from "@palamedes/vue/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

export default defineConfig({
  preview: { allowedHosts: demoHosts("vue") },
  plugins: [localeBootstrap(), palamedesVue(), vue()],
});
