"use client";

// Importing the module installs the link-click watchdog (lib/navigation.ts) on the client.
import "@/lib/navigation";

/** Mount once in the root layout so every route change, link or router call, has a way out of a stall. */
export function NavigationWatchdog() {
  return null;
}
