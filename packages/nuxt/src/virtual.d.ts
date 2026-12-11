// Modules the Nuxt module registers in the application build.

declare module "#palamedes/request" {
  const request: import("./request").NuxtRequestI18n;
  export default request;
}

declare module "#palamedes/catalog-bindings" {
  const bindings: Readonly<
    Record<string, import("@palamedes/vite-plugin/delivery").ViteCatalogBinding | null>
  > | null;
  export default bindings;
}
