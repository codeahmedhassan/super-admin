"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export default function TopProgressBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams?.toString() ?? ""}`;

  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);

  const isNavigatingRef = useRef(false);
  const prevRouteRef = useRef(routeKey);
  const trickleTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const completeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearAllTimers = useCallback(() => {
    if (trickleTimerRef.current) {
      clearInterval(trickleTimerRef.current);
      trickleTimerRef.current = null;
    }
    if (completeTimerRef.current) {
      clearTimeout(completeTimerRef.current);
      completeTimerRef.current = null;
    }
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const done = useCallback(() => {
    if (!isNavigatingRef.current) return;
    isNavigatingRef.current = false;
    clearAllTimers();
    setProgress(100);

    completeTimerRef.current = setTimeout(() => {
      setVisible(false);
      resetTimerRef.current = setTimeout(() => {
        setProgress(0);
      }, 220);
    }, 200);
  }, [clearAllTimers]);

  const start = useCallback(() => {
    if (isNavigatingRef.current) return;
    clearAllTimers();
    isNavigatingRef.current = true;
    setVisible(true);
    setProgress(16);

    trickleTimerRef.current = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 92) return prev;
        const step = Math.max(0.8, (92 - prev) * 0.16);
        return Math.min(92, Number((prev + step).toFixed(1)));
      });
    }, 150);

    safetyTimerRef.current = setTimeout(() => {
      done();
    }, 12000);
  }, [clearAllTimers, done]);

  useEffect(() => {
    if (prevRouteRef.current !== routeKey) {
      prevRouteRef.current = routeKey;
      done();
    }
  }, [routeKey, done]);

  useEffect(() => {
    const getCurrentRoute = () =>
      `${window.location.pathname}${window.location.search}`;

    const handleClick = (event: MouseEvent) => {
      if (
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const rawHref = anchor.getAttribute("href");
      if (
        !rawHref ||
        rawHref.startsWith("#") ||
        rawHref.startsWith("mailto:") ||
        rawHref.startsWith("tel:") ||
        rawHref.startsWith("javascript:")
      ) {
        return;
      }

      try {
        const nextUrl = new URL(anchor.href, window.location.href);
        if (nextUrl.origin !== window.location.origin) return;
        const nextRoute = `${nextUrl.pathname}${nextUrl.search}`;
        if (nextRoute === getCurrentRoute()) return;
        start();
      } catch {
        // Ignore malformed URLs
      }
    };

    const handlePopState = () => {
      start();
    };

    const handleBeforeUnload = () => {
      start();
    };

    const originalPushState = window.history.pushState.bind(window.history);
    const originalReplaceState = window.history.replaceState.bind(window.history);

    const wrapHistoryMethod =
      (original: typeof window.history.pushState): typeof window.history.pushState =>
      (data, unused, url) => {
        const beforeRoute = getCurrentRoute();
        original(data, unused, url);
        if (url != null) {
          try {
            const nextUrl = new URL(String(url), window.location.href);
            const nextRoute = `${nextUrl.pathname}${nextUrl.search}`;
            if (nextRoute !== beforeRoute) {
              queueMicrotask(() => {
                start();
              });
            }
          } catch {
            // Ignore malformed URLs
          }
        }
      };

    window.history.pushState = wrapHistoryMethod(originalPushState);
    window.history.replaceState = wrapHistoryMethod(originalReplaceState);

    document.addEventListener("click", handleClick, true);
    window.addEventListener("popstate", handlePopState);
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.history.pushState = originalPushState;
      window.history.replaceState = originalReplaceState;
      clearAllTimers();
    };
  }, [start, clearAllTimers]);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed top-0 left-0 right-0 z-[9999] h-[3px] transition-opacity duration-200 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      <div
        className="h-full bg-[#B5EE1C] shadow-[0_0_10px_rgba(181,238,28,0.75)] transition-[width] duration-200 ease-out"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}
