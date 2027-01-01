// This build serves static assets at capacitor://localhost. There is no
// HTTP API behind this custom scheme. A web or hosted session must still
// verify its identity, including during network outages.
export function isBundledIOS(location: Pick<Location, "protocol" | "hostname"> = window.location) {
  return location.protocol === "capacitor:" && location.hostname === "localhost";
}

export function bundledAPI(input: RequestInfo | URL) {
  if (!isBundledIOS()) return false;
  const value = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const url = new URL(value, window.location.href);
  return isBundledIOS(url) && (url.pathname === "/api" || url.pathname.startsWith("/api/"));
}
