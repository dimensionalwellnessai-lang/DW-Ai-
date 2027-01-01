import { forwardRef, useLayoutEffect, type ComponentPropsWithoutRef, type RefObject } from "react";
import { Link, useLocation, useSearch } from "wouter";

type JourneyEntry = { from: string; to: string };

function localAddress(href: string) {
  if (!href.startsWith("/") || /^\/[\/\\]/.test(href)) return null;
  const url = new URL(href, window.location.origin);
  return url.origin === window.location.origin ? url.pathname + url.search + url.hash : null;
}

function browserAddress() {
  return window.location.pathname + window.location.search + window.location.hash;
}

function journeyState(from: string, to: string) {
  const safeFrom = localAddress(from);
  const safeTo = localAddress(to);
  return safeFrom && safeTo && safeFrom !== safeTo ? { dwJourney: { from: safeFrom, to: safeTo } } : undefined;
}

function entryToCurrentView(): JourneyEntry | null {
  const entry = window.history.state?.dwJourney;
  if (entry && typeof entry.from === "string" && localAddress(entry.from) === entry.from && entry.to === browserAddress()) return entry;
  return null;
}

export function useJourneyNavigation() {
  const [path, navigate] = useLocation();
  const search = useSearch();
  const address = path + (search ? "?" + search : "");
  const origin = typeof window !== "undefined" ? entryToCurrentView()?.from : undefined;
  return {
    hasOrigin: !!origin,
    origin,
    open(href: string) {
      if (localAddress(href) === browserAddress()) return;
      navigate(href, { state: journeyState(browserAddress(), href) });
    },
    back(fallback: string, options: { replace?: boolean } = {}) {
      if (entryToCurrentView()) window.history.back();
      else navigate(fallback, { replace: options.replace ?? true });
    },
    replace(href: string) {
      const entry = entryToCurrentView();
      navigate(href, { replace: true, state: entry ? journeyState(entry.from, href) : undefined });
    },
    address,
  };
}

export const JourneyLink = forwardRef<HTMLAnchorElement, ComponentPropsWithoutRef<"a"> & { href: string }>(
  function JourneyLink({ href, ...props }, ref) {
    const { address } = useJourneyNavigation();
    const state = typeof window === "undefined" ? undefined : journeyState(address + window.location.hash, href);
    return <Link {...props} ref={ref} href={href} state={state} />;
  },
);

// In-memory only. Search and filter values belong to the URL; scroll positions
// belong to the current app session and must never be shared between owners.
const positions = new Map<string, number>();

export function useJourneyScroll(key: string, ref?: RefObject<HTMLElement | null>, ready = true, initial: "start" | "end" = "start") {
  useLayoutEffect(() => {
    if (!ready) return;
    const scroll = ref?.current ?? document.getElementById("root");
    if (!scroll) return;
    scroll.scrollTop = positions.get(key) ?? (initial === "end" ? scroll.scrollHeight : 0);

    function remember() {
      if (!scroll) return;
      positions.delete(key);
      positions.set(key, scroll.scrollTop);
      if (positions.size > 100) {
        const first = positions.keys().next().value;
        if (first !== undefined) positions.delete(first);
      }
    }

    // A tap, keyboard activation or Back can unmount a view before the next
    // animation frame dispatches its scroll event. Snapshot while it is visible.
    scroll.addEventListener("click", remember, true);
    scroll.addEventListener("scroll", remember, { passive: true });
    return () => {
      scroll.removeEventListener("click", remember, true);
      scroll.removeEventListener("scroll", remember);
    };
  }, [key, ready, ref, initial]);
}
