"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ApiError, isTransientError } from "@/lib/api";

export interface Resource<T> {
  data: T | undefined;
  error: unknown;
  loading: boolean;
  reload: () => Promise<void>;
  setData: (updater: T | ((current: T | undefined) => T)) => void;
}

/**
 * Remembered results, so a screen the visitor saw a moment ago opens with its data at once and refreshes it in
 * the background (stale-while-revalidate) instead of showing a skeleton again. Kept in memory only, for a few
 * minutes, and dropped entirely after any change the client makes (tm:mutated) and on sign-out (tm:session), so a
 * remembered copy is never older than the last thing this browser did.
 */
const CACHE_TTL_MS = 5 * 60_000;
const CACHE_MAX_ENTRIES = 80;
const resourceCache = new Map<string, { value: unknown; at: number }>();

function readCache<T>(key: string): T | undefined {
  if (typeof window === "undefined") return undefined;
  const entry = resourceCache.get(key);
  if (!entry) return undefined;
  if (Date.now() - entry.at > CACHE_TTL_MS) {
    resourceCache.delete(key);
    return undefined;
  }
  return entry.value as T;
}

function writeCache(key: string, value: unknown) {
  resourceCache.delete(key);
  resourceCache.set(key, { value, at: Date.now() });
  while (resourceCache.size > CACHE_MAX_ENTRIES) {
    const oldest = resourceCache.keys().next().value;
    if (oldest === undefined) break;
    resourceCache.delete(oldest);
  }
}

export function clearResourceCache() {
  resourceCache.clear();
}

if (typeof window !== "undefined") {
  window.addEventListener("tm:mutated", clearResourceCache);
  window.addEventListener("tm:session", (event) => {
    if (!(event as CustomEvent<{ authenticated?: boolean }>).detail?.authenticated) clearResourceCache();
  });
}

export interface ResourceOptions {
  /**
   * Shares remembered data between screens that load the same thing (center lookups). Without it the key is this
   * screen's path, the loader's source and its dependencies.
   */
  cacheKey?: string;
}

/**
 * Loads data for a client screen. A 401 that survives the silent refresh
 * sends the visitor back to sign-in with a return path; every other error is
 * kept for the screen to explain in place. Data seen in the last few minutes
 * shows at once while a fresh copy loads.
 */
export function useResource<T>(loader: () => Promise<T>, deps: unknown[], options: ResourceOptions = {}): Resource<T> {
  const router = useRouter();
  // usePathname, not window.location: during a client navigation the address bar changes only after this renders.
  const pathname = usePathname();
  // Callers pass primitive dependencies; serialising them gives a stable key for the effect.
  const depsKey = JSON.stringify(deps);
  const cacheKey = options.cacheKey
    ? `shared|${options.cacheKey}|${depsKey}`
    : `${pathname}|${loader.toString()}|${depsKey}`;
  const keyRef = useRef(cacheKey);
  const [data, setDataState] = useState<T | undefined>(() => readCache<T>(cacheKey));
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const sequence = useRef(0);
  const loaderRef = useRef(loader);
  useEffect(() => {
    loaderRef.current = loader;
    // Dependencies change the key (another page of results, another filter).
    keyRef.current = cacheKey;
  });

  const run = useCallback(async () => {
    const ticket = ++sequence.current;
    setLoading(true);
    setError(null);
    try {
      const result = await loaderRef.current();
      if (ticket === sequence.current) {
        setDataState(result);
        writeCache(keyRef.current, result);
      }
    } catch (caught) {
      if (ticket !== sequence.current) return;
      if (caught instanceof ApiError && caught.status === 401) {
        const next = `${window.location.pathname}${window.location.search}`;
        router.replace(`/login?next=${encodeURIComponent(next)}`);
        return;
      }
      setError(caught);
    } finally {
      if (ticket === sequence.current) setLoading(false);
    }
    // depsKey stands in for the caller's dependency list; the loader itself is read from a ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, depsKey]);

  useEffect(() => {
    const timer = window.setTimeout(() => void run(), 0);
    return () => window.clearTimeout(timer);
  }, [run]);

  // Back on the tab (tm:resumed): a screen left on a connection error loads by itself. Others keep what they show,
  // so a form being filled in is never reset.
  const failed = isTransientError(error);
  useEffect(() => {
    if (!failed) return;
    const onResumed = () => void run();
    window.addEventListener("tm:resumed", onResumed);
    return () => window.removeEventListener("tm:resumed", onResumed);
  }, [failed, run]);

  const setData = useCallback((updater: T | ((current: T | undefined) => T)) => {
    setDataState((current) =>
      typeof updater === "function" ? (updater as (value: T | undefined) => T)(current) : updater,
    );
  }, []);

  return { data, error, loading, reload: run, setData };
}

export type ActionStatus = "idle" | "pending" | "success" | "error";

/** How long a button keeps its success/error face after the request settles. */
const OUTCOME_MS = { success: 1600, error: 2200 } as const;

/**
 * Wraps a mutation with pending/error state and the same 401 handling. `status`
 * briefly holds the outcome after the request settles so the triggering button
 * can confirm success or flag the failure in place.
 */
export function useAction(options: { redirectOnUnauthorized?: boolean } = {}) {
  const redirectOnUnauthorized = options.redirectOnUnauthorized ?? true;
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [outcome, setOutcome] = useState<"success" | "error" | null>(null);
  const outcomeTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(outcomeTimer.current), []);

  const settle = useCallback((next: "success" | "error") => {
    window.clearTimeout(outcomeTimer.current);
    setOutcome(next);
    outcomeTimer.current = window.setTimeout(() => setOutcome(null), OUTCOME_MS[next]);
  }, []);

  const run = useCallback(
    async <R,>(action: () => Promise<R>): Promise<R | undefined> => {
      window.clearTimeout(outcomeTimer.current);
      setOutcome(null);
      setPending(true);
      setError(null);
      try {
        const result = await action();
        settle("success");
        return result;
      } catch (caught) {
        if (redirectOnUnauthorized && caught instanceof ApiError && caught.status === 401) {
          const next = `${window.location.pathname}${window.location.search}`;
          router.replace(`/login?next=${encodeURIComponent(next)}`);
          return undefined;
        }
        setError(caught);
        settle("error");
        return undefined;
      } finally {
        setPending(false);
      }
    },
    [router, redirectOnUnauthorized, settle],
  );

  const status: ActionStatus = pending ? "pending" : outcome ?? "idle";
  return { pending, status, error, run, clearError: () => setError(null) };
}
