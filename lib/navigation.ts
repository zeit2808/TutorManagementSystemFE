"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";

/**
 * A client-side route change can stall with no error: the page sits on its old screen (in dev the indicator says
 * "Rendering") until the visitor reloads. Known causes include a router transition that never commits (Next.js
 * 16 segment-cache bugs, vercel/next.js#100489 and #99651), a view transition the browser never finishes, and a
 * tab that went stale while idle (new build or HMR rebuilds since it loaded). None of them throws, so nothing in
 * the app could react.
 *
 * The watchdog notices instead: if the address bar is still where it was well after a navigation started, it
 * repeats the navigation as a full page load, which needs nothing from the stuck router. Our slowest legitimate
 * navigation (first compile of a page in dev) takes about 2 s; a real one always moves the address bar, even
 * when the page then redirects elsewhere.
 */
const LIMIT_MS = 8000;

type LoadMode = "assign" | "replace";

let watch: { id: number; timer: number } | null = null;
let nextId = 0;

function currentPath() {
  return `${window.location.pathname}${window.location.search}`;
}

function stopWatching() {
  if (watch) window.clearTimeout(watch.timer);
  watch = null;
}

/** Starts (or restarts) the watchdog for a navigation to `href` that has just been handed to the router. */
export function watchNavigation(href: string, mode: LoadMode = "assign") {
  if (typeof window === "undefined") return;
  const target = new URL(href, window.location.href);
  stopWatching();
  if (target.origin !== window.location.origin) return;
  const from = currentPath();
  // Same address (a refresh of the current screen, a search param already set): nothing would move.
  if (`${target.pathname}${target.search}` === from) return;

  const id = ++nextId;
  const check = () => {
    if (watch?.id !== id) return;
    // A hidden tab may pause the transition on purpose; judge it once the visitor is looking again.
    if (document.visibilityState === "hidden") {
      document.addEventListener("visibilitychange", () => {
        if (watch?.id === id) watch.timer = window.setTimeout(check, LIMIT_MS);
      }, { once: true });
      return;
    }
    stopWatching();
    if (currentPath() === from) window.location[mode](target.href);
  };
  watch = { id, timer: window.setTimeout(check, LIMIT_MS) };
}

/** `router.push` / `router.replace` with the watchdog above. */
export function useReliableRouter() {
  const router = useRouter();
  return useMemo(
    () => ({
      push(href: string) {
        router.push(href);
        watchNavigation(href, "assign");
      },
      replace(href: string) {
        router.replace(href);
        watchNavigation(href, "replace");
      },
    }),
    [router],
  );
}

/**
 * Enters the app after sign-in (password, Google, accepting an invitation) with a full page load, the same way
 * sign-out leaves it. The sign-in page is the one most often left open for hours, so its code and router state
 * are the stalest in the browser; a full load starts the signed-in app from the current build and cannot hang on
 * the old page's router. The new page restores the access token from the refresh cookie.
 */
export function enterSignedIn(path: string) {
  stopWatching();
  window.location.replace(path);
}

function isPlainLinkClick(event: MouseEvent): HTMLAnchorElement | null {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
  if (!anchor || anchor.hasAttribute("download")) return null;
  if (anchor.target && anchor.target !== "_self") return null;
  const url = new URL(anchor.href, window.location.href);
  if (url.origin !== window.location.origin) return null;
  // In-page anchors (#quy-trinh) never change the path.
  if (url.pathname === window.location.pathname && url.search === window.location.search) return null;
  return anchor;
}

if (typeof document !== "undefined") {
  const marked = document as Document & { __tmNavigationWatchdog?: true };
  if (!marked.__tmNavigationWatchdog) {
    marked.__tmNavigationWatchdog = true;
    // Every <Link> click goes through the router too. Capture phase: Next's own handler prevents the default.
    document.addEventListener("click", (event) => {
      const anchor = isPlainLinkClick(event);
      if (anchor) watchNavigation(anchor.href, "assign");
    }, true);
    // Back/forward moves the address bar itself; a watch started before it is no longer meaningful.
    window.addEventListener("popstate", stopWatching);
  }
}
