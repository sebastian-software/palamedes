import { demoHosts, localeBootstrap } from "@palamedes/example-ui/vite";
import { palamedesVue } from "@palamedes/vue/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

export default defineConfig({
  preview: { allowedHosts: demoHosts("vue") },
  plugins: [localeBootstrap(), palamedesVue(), vue()],
});
