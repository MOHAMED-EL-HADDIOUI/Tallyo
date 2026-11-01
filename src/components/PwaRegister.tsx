"use client";

import { useEffect } from "react";

/** Registers the service worker once (PWA installability + asset caching). No-op where unsupported. */
export function PwaRegister() {
  useEffect(() => {
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* PWA is an enhancement, never a failure */
      });
    }
  }, []);
  return null;
}
