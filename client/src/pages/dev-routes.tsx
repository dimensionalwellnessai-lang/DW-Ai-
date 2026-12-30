import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FEATURE_FLAGS, getEnabledFeatures } from "@/config/featureFlags";
import { ROUTE_REGISTRY, getMenuRoutes, isRouteEnabled } from "@/routes/registry";
import routerContract from "@/routes/router-contract.json";
import { CheckCircle, XCircle, AlertTriangle, ExternalLink } from "lucide-react";
import { Link } from "wouter";

export default function DevRoutesPage() {
  const metadataByPath = new Map(ROUTE_REGISTRY.map(route => [route.path, route]));
  const declaredPaths = new Set(routerContract.map(route => route.path));
  const menuRoutes = getMenuRoutes();
  const routeRows = routerContract.map(route => ({ ...route, metadata: metadataByPath.get(route.path) }));
  const metadataOnlyRoutes = ROUTE_REGISTRY.filter(route => !declaredPaths.has(route.path));
  const routesWithGuards = ROUTE_REGISTRY.filter(route => route.guard);
  const routesWithActions = ROUTE_REGISTRY.filter(route => route.actions?.length);
  const enabledRoutes = routeRows.filter(route => route.metadata && isRouteEnabled(route.path));
  const enabledFeatures = getEnabledFeatures();
  const shape = (path: string) => path.split(/[?#]/, 1)[0].replace(/:[^/]+/g, ":param");
  const routeShapes = new Set(routerContract.map(route => shape(route.path)));
  const actionTargets = new Set(routesWithActions.flatMap(route => route.actions?.flatMap(
    action => action.to ? [shape(action.to)] : [],
  ) ?? []));
  const missingTargets = [...actionTargets].filter(target => !routeShapes.has(target));

  return (
    <div className="flex flex-col h-full bg-background">
      <PageHeader title="Route Audit" />
      
      <div className="flex-1 overflow-auto">
        <div className="p-4 max-w-4xl mx-auto space-y-6 pb-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-4 text-center">
                <div className="text-2xl font-bold">{routeRows.length}</div>
                <div className="text-sm text-muted-foreground">Router declarations</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 text-center">
                <div className="text-2xl font-bold text-green-600 dark:text-green-400">{enabledRoutes.length}</div>
                <div className="text-sm text-muted-foreground">Enabled in registry</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 text-center">
                <div className="text-2xl font-bold">{menuRoutes.length}</div>
                <div className="text-sm text-muted-foreground">In menu</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 text-center">
                <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">{enabledFeatures.length} / {Object.keys(FEATURE_FLAGS).length}</div>
                <div className="text-sm text-muted-foreground">Active client flags</div>
              </CardContent>
            </Card>
          </div>

          {missingTargets.length > 0 && (
            <Card className="border-amber-500/50">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  Unmatched Action Targets
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-3">
                  These action targets have no matching declared path.
                </p>
                <div className="flex flex-wrap gap-2">
                  {missingTargets.map(target => (
                    <Badge key={target} variant="outline" className="text-amber-600 dark:text-amber-400">
                      {target}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Declared Router Paths</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {routeRows.map(route => {
                  const { metadata } = route;
                  const enabled = metadata && isRouteEnabled(route.path);
                  return (
                    <div
                      key={route.path}
                      className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-md bg-muted/30"
                      data-testid={metadata ? `route-item-${metadata.id}` : undefined}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {metadata && (enabled
                          ? <CheckCircle className="w-4 h-4 text-green-500 shrink-0" aria-hidden="true" />
                          : <XCircle className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden="true" />)}
                        <div className="min-w-0">
                          {metadata && <div className="font-medium">{metadata.label}</div>}
                          <div className="break-all text-xs text-muted-foreground font-mono">{route.path}</div>
                          <div className="break-words text-xs text-muted-foreground">{route.surface}</div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {metadata ? (
                          <>
                            <Badge variant="outline">{enabled ? "Registry enabled" : "Registry disabled"}</Badge>
                            {metadata.requiredFlag && <Badge variant="outline">{metadata.requiredFlag}</Badge>}
                            {metadata.guard && <Badge variant="outline">Registry guard</Badge>}
                          </>
                        ) : <Badge variant="outline">No registry metadata</Badge>}
                        {enabled && !route.path.includes(":") && (
                          <Link href={route.path} aria-label={`Open ${route.path}`}>
                            <ExternalLink className="w-4 h-4 text-muted-foreground hover:text-foreground" />
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {metadataOnlyRoutes.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Registry Entries Without a Matching Router Path</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {metadataOnlyRoutes.map(route => (
                    <li key={route.id} className="flex flex-wrap items-center gap-2 text-sm">
                      <span>{route.label}</span>
                      <code className="break-all text-xs text-muted-foreground">{route.path}</code>
                      <Badge variant="outline">{route.type}</Badge>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Routes with Actions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {routesWithActions.map(route => (
                  <div key={route.id} className="space-y-2">
                    <div className="font-medium text-foreground">{route.label}</div>
                    <div className="flex flex-wrap gap-2">
                      {route.actions?.map(action => (
                        <Badge 
                          key={action.id} 
                          variant={action.to ? "default" : "secondary"}
                          className="text-xs"
                        >
                          {action.label}
                          {action.to && ` → ${action.to}`}
                          {action.handler && ` (${action.handler})`}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Guarded Routes</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {routesWithGuards.map(route => (
                  <div key={route.id} className="flex items-center justify-between p-2 rounded-md bg-muted/30">
                    <div>
                      <div className="font-medium text-foreground">{route.label}</div>
                      <div className="text-xs text-muted-foreground font-mono">{route.path}</div>
                    </div>
                    <div className="text-xs text-right">
                      {route.guard?.requiredData?.length ? (
                        <div>Requires: {route.guard.requiredData.join(', ')}</div>
                      ) : null}
                      {route.guard?.fallbackTo && (
                        <div className="text-muted-foreground">→ {route.guard.fallbackTo}</div>
                      )}
                      {route.guard?.fallbackHandler && (
                        <div className="text-muted-foreground">→ {route.guard.fallbackHandler}()</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
