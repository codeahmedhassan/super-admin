"use client";

import { useCallback, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useReportWebVitals } from "next/web-vitals";

const API_BASE =
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:3000/api/v1";

const VALID_METRICS = new Set(["LCP", "INP", "CLS", "FCP", "TTFB"]);

export default function WebVitalsReporter() {
    const pathname = usePathname() || "/";
    const bufferRef = useRef<Record<string, unknown>[]>([]);
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const flush = useCallback(() => {
        if (bufferRef.current.length === 0) return;
        const batch = bufferRef.current.splice(0, 20);
        const body = JSON.stringify({ metrics: batch });
        const url = `${API_BASE}/analytics/rum`;
        try {
            if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
                const blob = new Blob([body], { type: "application/json" });
                if (navigator.sendBeacon(url, blob)) return;
            }
            fetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body,
                keepalive: true,
            }).catch(() => {});
        } catch {
            // Non-fatal
        }
    }, []);

    useReportWebVitals((metric) => {
        if (!VALID_METRICS.has(metric.name)) return;
        const navAny = typeof navigator !== "undefined" ? (navigator as any) : null;
        const conn = navAny?.connection || navAny?.mozConnection || navAny?.webkitConnection;

        bufferRef.current.push({
            app: "super-admin",
            route: pathname,
            metric: metric.name,
            value: metric.value,
            rating: metric.rating,
            effectiveType: conn?.effectiveType || "unknown",
            rttMs: typeof conn?.rtt === "number" ? conn.rtt : undefined,
            downlinkMbps: typeof conn?.downlink === "number" ? conn.downlink : undefined,
            deviceMemoryGb: typeof navAny?.deviceMemory === "number" ? navAny.deviceMemory : undefined,
            viewportWidth: typeof window !== "undefined" ? window.innerWidth : undefined,
        });

        if (bufferRef.current.length >= 5) {
            if (timerRef.current) clearTimeout(timerRef.current);
            flush();
        } else if (!timerRef.current) {
            timerRef.current = setTimeout(() => {
                timerRef.current = null;
                flush();
            }, 3000);
        }
    });

    useEffect(() => {
        const handleHide = () => flush();
        window.addEventListener("pagehide", handleHide);
        return () => {
            window.removeEventListener("pagehide", handleHide);
            if (timerRef.current) clearTimeout(timerRef.current);
            flush();
        };
    }, [flush]);

    return null;
}
