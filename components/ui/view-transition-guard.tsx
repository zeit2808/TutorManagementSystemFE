"use client";

/**
 * React holds a route change open until its view transition finishes: effects of the
 * new page (data loading included) run only then, and the next navigation waits behind
 * it. If the browser never finishes the animation (a paused or throttled tab, DevTools,
 * a glitch in the pseudo-element tree), the app looks frozen on "Rendering". Our longest
 * route animation is 260 ms, so any transition still running well past that is skipped:
 * the new page shows at once, without the animation.
 */
const LIMIT_MS = 1500;

type Starter = Document["startViewTransition"];

if (typeof document !== "undefined" && typeof document.startViewTransition === "function") {
  const marked = document as Document & { __tmTransitionGuard?: true };
  if (!marked.__tmTransitionGuard) {
    marked.__tmTransitionGuard = true;
    const start = document.startViewTransition.bind(document) as Starter;
    document.startViewTransition = ((arg?: Parameters<Starter>[0]) => {
      const transition = start(arg as Parameters<Starter>[0]);
      const timer = window.setTimeout(() => transition.skipTransition(), LIMIT_MS);
      const clear = () => window.clearTimeout(timer);
      transition.finished.then(clear, clear);
      return transition;
    }) as Starter;
  }
}

/** Mount once in the root layout so the guard is installed before the first navigation. */
export function ViewTransitionGuard() {
  return null;
}
