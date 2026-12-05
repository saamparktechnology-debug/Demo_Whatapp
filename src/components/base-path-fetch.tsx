"use client";

import { useEffect } from "react";
import { BASE_PATH, withBasePath } from "@/lib/base-path";

/**
 * When deployed under a subpath (NEXT_PUBLIC_BASE_PATH=/whatsapp),
 * Next.js <Link> and router.push() prepend basePath automatically, but
 * plain client-side `fetch('/api/...')` calls do not. This light wrapper
 * rewrites `/api/...` relative requests once at runtime when BASE_PATH is set.
 */
export function BasePathFetch() {
  useEffect(() => {
    if (!BASE_PATH || typeof window === "undefined") return;
    const origFetch = window.fetch.bind(window);

    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      if (typeof input === "string" && input.startsWith("/api/")) {
        return origFetch(withBasePath(input), init);
      }
      return origFetch(input, init);
    };

    return () => {
      window.fetch = origFetch;
    };
  }, []);

  return null;
}
