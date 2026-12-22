"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

// Keep native credential controls disabled until the client can handle submission.
export function useAuthFormReady() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
