// Compatibility for older menu imports. Route availability has one source.
import { ROUTE_REGISTRY, isRouteEnabled } from "@/routes/registry";
export { APP_VERSION, isRouteEnabled } from "@/routes/registry";

export interface RouteConfig {
  path: string;
  name: string;
  enabled: boolean;
  requiresAuth?: boolean;
  isPublic?: boolean;
}

export const ROUTES: RouteConfig[] = ROUTE_REGISTRY.map(
  ({ path, label, isPublic, requiresAuth }) => ({
    path,
    name: label,
    isPublic,
    requiresAuth,
    get enabled() {
      return isRouteEnabled(path);
    },
  })
);

export function getEnabledRoutes() {
  return ROUTES.filter((r) => r.enabled);
}
export function getDisabledRoutes() {
  return ROUTES.filter((r) => !r.enabled);
}
