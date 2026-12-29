declare module "palamedes:routes" {
  import type { RouteManifest, RouteManifestData } from "@palamedes/core/routes";

  export const routeManifestData: RouteManifestData;
  export const routeManifest: RouteManifest;
  export default routeManifest;
}
