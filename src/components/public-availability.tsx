"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

type Check = { location: string; startedFrom?: string; failed?: boolean };
let check: Check | null = null;
const subscribers = new Set<() => void>();

function publish(next: Check | null) {
  check = next;
  for (const subscriber of subscribers) subscriber();
}

function subscribe(subscriber: () => void) {
  subscribers.add(subscriber);
  return () => {
    subscribers.delete(subscriber);
  };
}

function currentLocation() {
  const search = new URLSearchParams(window.location.search).toString();
  return locationWithSearch(window.location.pathname, search);
}

function locationWithSearch(path: string, search: string) {
  return search ? `${path}?${search}` : path;
}

function begin(location = currentLocation()) {
  if (check?.location === location && !check.failed) return;
  publish({ location });
}

export function PublicAvailabilityEvents() {
  useEffect(() => {
    function restorePage(event: PageTransitionEvent) {
      if (event.persisted) begin();
    }
    function returnToTab() {
      if (document.visibilityState === "visible") begin();
    }
    window.addEventListener("popstate", beginHistoryCheck);
    window.addEventListener("pageshow", restorePage);
    document.addEventListener("visibilitychange", returnToTab);
    return () => {
      window.removeEventListener("popstate", beginHistoryCheck);
      window.removeEventListener("pageshow", restorePage);
      document.removeEventListener("visibilitychange", returnToTab);
    };
  }, []);
  return null;
}

function beginHistoryCheck() {
  begin();
}

export function PublicAvailability({
  snapshot,
  checkedAt,
  expiries = [],
  children,
}: {
  snapshot: string;
  checkedAt: number;
  expiries?: (number | undefined)[];
  children: ReactNode;
}) {
  const router = useRouter();
  const path = usePathname();
  const search = useSearchParams().toString();
  const location = locationWithSearch(path, search);
  const signal = useSyncExternalStore(
    subscribe,
    () => check,
    () => null,
  );
  const active = signal?.location === location ? signal : null;
  const nextExpiry = Math.min(
    ...expiries.filter((value): value is number => value !== undefined),
  );

  useEffect(() => {
    if (!active) return;
    if (active.startedFrom && active.startedFrom !== snapshot) {
      if (check === active) publish(null);
      return;
    }
    if (active.failed) return;
    if (!active.startedFrom && check === active) {
      publish({ ...active, startedFrom: snapshot });
      router.refresh();
      return;
    }
    const timeout = window.setTimeout(() => {
      if (check === active) publish({ ...active, failed: true });
    }, 10000);
    return () => window.clearTimeout(timeout);
  }, [active, router, snapshot]);

  useEffect(() => {
    if (!Number.isFinite(nextExpiry)) return;
    const due = performance.now() + Math.max(0, nextExpiry - checkedAt);
    let timer: number;
    function checkExpiry() {
      const remaining = due - performance.now();
      if (remaining > 0)
        timer = window.setTimeout(
          checkExpiry,
          Math.min(remaining, 2_147_483_647),
        );
      else if (currentLocation() === location) begin(location);
    }
    checkExpiry();
    return () => window.clearTimeout(timer);
  }, [checkedAt, location, nextExpiry]);

  if (
    active &&
    (active.startedFrom === undefined || active.startedFrom === snapshot)
  ) {
    return (
      <div className="container page-space">
        {active.failed ? (
          <div className="stack" role="alert">
            <p>Could not verify availability.</p>
            <button
              className="button secondary"
              onClick={() => begin(location)}
            >
              Try again
            </button>
          </div>
        ) : (
          <p className="notice" role="status">
            Checking availability…
          </p>
        )}
      </div>
    );
  }

  return children;
}
