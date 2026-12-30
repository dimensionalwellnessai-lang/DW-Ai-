import { createRoot } from "react-dom/client";
import { onlineManager } from "@tanstack/react-query";
import App from "./App";
import "./index.css";
import { initializeDemoMode, isDemoMode } from "./lib/demo-mode";
import { installCsrfFetch } from "./lib/csrf-fetch";
import { Capacitor } from "@capacitor/core";

document.documentElement.dataset.platform = Capacitor.getPlatform();

// Attach CSRF tokens to all mutating /api requests app-wide. Must run before
// any component code issues a fetch.
installCsrfFetch();

// A cached shell can mount after the browser's offline event has already fired.
if (typeof navigator.onLine === "boolean") {
  onlineManager.setOnline(navigator.onLine);
}

// Activate Demo Mode via URL query param (?demo=true) – works in web, Capacitor WebView, and
// can also be triggered by a deep link that opens the app with this param in the initial URL.
(function activateDemoFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("demo") === "true" && !isDemoMode()) {
      initializeDemoMode();
    }
  } catch (error) {
    // Non-fatal: ignore if URL parsing fails (e.g. unusual WebView environments)
    if (import.meta.env.DEV) {
      console.warn("[demo] Failed to parse URL params:", error);
    }
  }
})();

createRoot(document.getElementById("root")!).render(<App />);
