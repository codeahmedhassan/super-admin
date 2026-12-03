"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import {
    superAdminApi,
    ObservabilityOverviewData,
    SystemErrorItem,
    ApmRealtimeData,
    StructuredLogItem,
    AiDatasetItem,
    OtelTracesResponse,
    RumAnalyticsData,
    InfraStatusData,
} from "@/lib/api";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";

type ObservabilityTab = "overview" | "traces" | "rum" | "errors" | "logs" | "bi" | "ai";

export function ObservabilityModule() {
    const [currentTab, setCurrentTab] = useState<ObservabilityTab>("overview");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Overview & APM Data
    const [overviewData, setOverviewData] = useState<ObservabilityOverviewData | null>(null);
    const [realtimeApm, setRealtimeApm] = useState<ApmRealtimeData | null>(null);
    const [slowEndpoints, setSlowEndpoints] = useState<{ endpoint: string; method: string; avgDurationMs: number; requestCount: number; errorCount: number }[]>([]);

    // Errors Data
    const [errors, setErrors] = useState<SystemErrorItem[]>([]);
    const [errorFilterStatus, setErrorFilterStatus] = useState<string>("ALL");
    const [errorFilterSeverity, setErrorFilterSeverity] = useState<string>("ALL");
    const [errorSearch, setErrorSearch] = useState<string>("");
    const [selectedError, setSelectedError] = useState<SystemErrorItem | null>(null);
    const [resolutionNotes, setResolutionNotes] = useState<string>("");
    const [actionSubmitting, setActionSubmitting] = useState(false);

    // Logs Data
    const [logs, setLogs] = useState<StructuredLogItem[]>([]);
    const [logLevel, setLogLevel] = useState<string>("ALL");
    const [logSearch, setLogSearch] = useState<string>("");
    const [selectedLogContext, setSelectedLogContext] = useState<StructuredLogItem | null>(null);

    // AI Datasets & Token Streaming Data
    const [aiDatasets, setAiDatasets] = useState<AiDatasetItem[]>([]);
    const [generatingDataset, setGeneratingDataset] = useState<string | null>(null);
    const [streamText, setStreamText] = useState<string>("");
    const [streamingAi, setStreamingAi] = useState<boolean>(false);
    const streamAbortRef = useRef<AbortController | null>(null);

    // OpenTelemetry Slow Traces, RUM Web Vitals & Infra
    const [tracesData, setTracesData] = useState<OtelTracesResponse | null>(null);
    const [expandedTraceId, setExpandedTraceId] = useState<string | null>(null);
    const [rumData, setRumData] = useState<RumAnalyticsData | null>(null);
    const [rumAppFilter, setRumAppFilter] = useState<string>("all");
    const [infraData, setInfraData] = useState<InfraStatusData | null>(null);

    const debouncedErrorSearch = useDebouncedValue(errorSearch, 300);
    const debouncedLogSearch = useDebouncedValue(logSearch, 300);

    // Fetch Overview & Telemetry
    const loadOverview = useCallback(async () => {
        try {
            setLoading(true);
            const [ov, apm, slow, infra] = await Promise.all([
                superAdminApi.getObservabilityOverview(),
                superAdminApi.getApmRealtime(),
                superAdminApi.getApmSlowEndpoints(8),
                superAdminApi.getInfraStatus().catch(() => null),
            ]);
            setOverviewData(ov);
            setRealtimeApm(apm);
            setSlowEndpoints(slow);
            if (infra) setInfraData(infra);
            setError(null);
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : "Failed to load telemetry overview");
        } finally {
            setLoading(false);
        }
    }, []);

    // Fetch OpenTelemetry Slow Traces
    const loadTraces = useCallback(async () => {
        try {
            setLoading(true);
            const [res, infra] = await Promise.all([
                superAdminApi.getOtelTraces({ onlySlow: true, limit: 50 }),
                superAdminApi.getInfraStatus().catch(() => null),
            ]);
            setTracesData(res);
            if (infra) setInfraData(infra);
            setError(null);
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : "Failed to load OpenTelemetry traces");
        } finally {
            setLoading(false);
        }
    }, []);

    // Fetch Real User Monitoring (Web Vitals)
    const loadRum = useCallback(async () => {
        try {
            setLoading(true);
            const res = await superAdminApi.getRumAnalytics(24, rumAppFilter);
            setRumData(res);
            setError(null);
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : "Failed to load Real User Speed metrics");
        } finally {
            setLoading(false);
        }
    }, [rumAppFilter]);

    // Fetch Errors List (debounced search)
    const loadErrors = useCallback(async () => {
        try {
            setLoading(true);
            const res = await superAdminApi.getErrors({
                status: errorFilterStatus,
                severity: errorFilterSeverity,
                search: debouncedErrorSearch,
                limit: 50,
            });
            setErrors(res.errors || []);
            setError(null);
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : "Failed to load errors");
        } finally {
            setLoading(false);
        }
    }, [errorFilterStatus, errorFilterSeverity, debouncedErrorSearch]);

    // Fetch Logs (debounced search)
    const loadLogs = useCallback(async () => {
        try {
            setLoading(true);
            const res = await superAdminApi.getStructuredLogs({
                level: logLevel,
                search: debouncedLogSearch,
                limit: 60,
            });
            setLogs(res.logs || []);
            setError(null);
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : "Failed to load logs");
        } finally {
            setLoading(false);
        }
    }, [logLevel, debouncedLogSearch]);

    // Fetch AI Datasets
    const loadAiDatasets = useCallback(async () => {
        try {
            setLoading(true);
            const res = await superAdminApi.getAiDatasets();
            setAiDatasets(res || []);
            setError(null);
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : "Failed to load AI datasets");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (currentTab === "overview" || currentTab === "bi") {
            loadOverview();
        } else if (currentTab === "traces") {
            loadTraces();
        } else if (currentTab === "rum") {
            loadRum();
        } else if (currentTab === "errors") {
            loadErrors();
        } else if (currentTab === "logs") {
            loadLogs();
        } else if (currentTab === "ai") {
            loadAiDatasets();
        }
    }, [currentTab, loadOverview, loadTraces, loadRum, loadErrors, loadLogs, loadAiDatasets]);

    // Stream AI Intelligence Token-by-Token via SSE
    const handleStreamAiInsights = async () => {
        streamAbortRef.current?.abort();
        const controller = new AbortController();
        streamAbortRef.current = controller;
        setStreamText("");
        setStreamingAi(true);
        try {
            const response = await fetch(superAdminApi.getAiInsightsStreamUrl(), {
                method: "GET",
                credentials: "include",
                signal: controller.signal,
                headers: { Accept: "text/event-stream" },
            });
            if (!response.ok || !response.body) {
                throw new Error("Failed to open AI insights stream");
            }
            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = "";
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                buffer += decoder.decode(value, { stream: true });
                const events = buffer.split("\n\n");
                buffer = events.pop() || "";
                for (const evt of events) {
                    const line = evt.split("\n").find((l) => l.startsWith("data: "));
                    if (!line) continue;
                    try {
                        const payload = JSON.parse(line.slice(6));
                        if (payload.token) {
                            setStreamText((prev) => prev + payload.token);
                        }
                        if (payload.done) {
                            setStreamingAi(false);
                        }
                    } catch {}
                }
            }
        } catch (err) {
            if ((err as Error)?.name !== "AbortError") {
                setStreamText((prev) => prev || "Unable to stream AI insights right now.");
            }
        } finally {
            setStreamingAi(false);
        }
    };

    // Handle Error Status Change (run refreshes in parallel)
    const handleUpdateErrorStatus = async (fingerprint: string, status: string) => {
        try {
            setActionSubmitting(true);
            await superAdminApi.updateErrorStatus(fingerprint, status, resolutionNotes);
            setSelectedError(null);
            setResolutionNotes("");
            await Promise.all([loadErrors(), loadOverview()]);
        } catch (err: unknown) {
            alert(err instanceof Error ? err.message : "Failed to update error status");
        } finally {
            setActionSubmitting(false);
        }
    };

    // Handle AI Dataset Generation
    const handleGenerateDataset = async (datasetName: string) => {
        try {
            setGeneratingDataset(datasetName);
            await superAdminApi.generateAiDataset(datasetName);
            await loadAiDatasets();
        } catch (err: unknown) {
            alert(err instanceof Error ? err.message : "Failed to generate dataset");
        } finally {
            setGeneratingDataset(null);
        }
    };

    return (
        <div className="space-y-6">
            {/* Top Navigation Tabs */}
            <div className="flex flex-wrap items-center justify-between border-b border-slate-200 pb-4 gap-4">
                <div>
                    <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                        Observability, APM & AI Intelligence
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Proprietary telemetry, error fingerprinting, event intelligence and ML feature pipelines
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl max-w-full overflow-x-auto">
                    {(
                        [
                            { id: "overview", label: "Health & APM" },
                            { id: "traces", label: "OTel Traces" },
                            { id: "rum", label: "Real User Speed" },
                            { id: "errors", label: "Error Tracking" },
                            { id: "logs", label: "Logs Explorer" },
                            { id: "bi", label: "Platform BI" },
                            { id: "ai", label: "AI Intelligence" },
                        ] as const
                    ).map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setCurrentTab(t.id)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                                currentTab === t.id
                                    ? "bg-white text-blue-600 shadow-xs"
                                    : "text-slate-600 hover:text-slate-900"
                            }`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>
            </div>

            {loading && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4" aria-busy="true">
                    {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="bg-white p-4 rounded-xl border border-slate-200 space-y-2 animate-pulse">
                            <div className="h-3 w-24 bg-slate-200 rounded" />
                            <div className="h-7 w-20 bg-slate-200 rounded" />
                            <div className="h-2.5 w-28 bg-slate-100 rounded" />
                        </div>
                    ))}
                </div>
            )}

            {error && (
                <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center justify-between">
                    <span>{error}</span>
                    <button
                        type="button"
                        onClick={() => loadOverview()}
                        className="underline font-bold hover:text-rose-900"
                    >
                        Retry
                    </button>
                </div>
            )}

            {/* TAB 1: OVERVIEW & APM */}
            {currentTab === "overview" && (
                <div className="space-y-6">
                    {/* APM Telemetry Stat Cards */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                Requests Per Min (RPM)
                            </span>
                            <div className="mt-1 flex items-baseline space-x-2">
                                <span className="text-2xl font-extrabold text-slate-900">
                                    {realtimeApm?.rpm ?? 0}
                                </span>
                                <span className="text-xs text-slate-400">req/m</span>
                            </div>
                        </div>

                        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                Avg / P95 Latency
                            </span>
                            <div className="mt-1 flex items-baseline space-x-2">
                                <span className="text-2xl font-extrabold text-slate-900">
                                    {realtimeApm?.avgLatencyMs ?? 0}
                                    <span className="text-sm font-normal text-slate-500">ms</span>
                                </span>
                                <span className="text-xs font-bold text-blue-600">
                                    P95: {realtimeApm?.p95LatencyMs ?? 0}ms
                                </span>
                            </div>
                        </div>

                        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                API Error Rate
                            </span>
                            <div className="mt-1 flex items-baseline space-x-2">
                                <span className={`text-2xl font-extrabold ${(realtimeApm?.errorRatePercent || 0) > 2 ? "text-rose-600" : "text-emerald-600"}`}>
                                    {realtimeApm?.errorRatePercent ?? 0}%
                                </span>
                                <span className="text-xs text-slate-400">last 60s</span>
                            </div>
                        </div>

                        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                Database Ping
                            </span>
                            <div className="mt-1 flex items-baseline space-x-2">
                                <span className="text-2xl font-extrabold text-slate-900">
                                    {realtimeApm?.system.dbPingMs ?? 0}
                                    <span className="text-sm font-normal text-slate-500">ms</span>
                                </span>
                                <span className="text-xs font-bold text-emerald-600">
                                    {realtimeApm?.system.dbStatus || "Healthy"}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Infrastructure Status */}
                    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-bold text-slate-900">Infrastructure Resources & System Health</h3>
                            <span className="text-xs text-slate-500">
                                Uptime: {Math.round((realtimeApm?.system.uptimeSeconds || 0) / 3600)} hrs
                            </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
                            {/* CPU Meter */}
                            <div className="space-y-2">
                                <div className="flex justify-between text-xs font-semibold text-slate-700">
                                    <span>Node.js Process CPU</span>
                                    <span>{realtimeApm?.system.cpuPercent ?? 0}%</span>
                                </div>
                                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-blue-600 rounded-full transition-all duration-500"
                                        style={{ width: `${Math.min(100, realtimeApm?.system.cpuPercent || 0)}%` }}
                                    />
                                </div>
                            </div>

                            {/* Memory RSS Meter */}
                            <div className="space-y-2">
                                <div className="flex justify-between text-xs font-semibold text-slate-700">
                                    <span>System RAM Consumption</span>
                                    <span>{realtimeApm?.system.ramUsagePercent ?? 0}%</span>
                                </div>
                                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-indigo-600 rounded-full transition-all duration-500"
                                        style={{ width: `${Math.min(100, realtimeApm?.system.ramUsagePercent || 0)}%` }}
                                    />
                                </div>
                                <span className="text-[10px] text-slate-400">
                                    Heap: {realtimeApm?.system.heapUsedMb ?? 0} MB / Total: {realtimeApm?.system.totalRamMb ?? 0} MB
                                </span>
                            </div>

                            {/* Storage Overview */}
                            <div className="space-y-2">
                                <div className="flex justify-between text-xs font-semibold text-slate-700">
                                    <span>Total Platform Storage (Memory & S3)</span>
                                    <span>{overviewData?.platform.technical.storageUsedMb ?? 0} MB</span>
                                </div>
                                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-emerald-600 rounded-full"
                                        style={{
                                            width: `${Math.min(100, Math.max(2, ((overviewData?.platform.technical.storageUsedMb || 0) / 1024) * 100))}%`
                                        }}
                                    />
                                </div>
                                <div className="flex justify-between text-[10px] text-slate-400">
                                    <span>Database Memory: {overviewData?.platform.technical.databaseStorageMb ?? 0} MB</span>
                                    <span>AWS S3 Storage: {overviewData?.platform.technical.s3StorageMb ?? 0} MB</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Slowest Endpoints Table */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                            <h3 className="text-sm font-bold text-slate-900">Slowest API Endpoints (Latency Profiler)</h3>
                            <span className="text-xs text-slate-400">Sampled past 24 hours</span>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50/80 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                                    <tr>
                                        <th className="px-5 py-2.5">Method</th>
                                        <th className="px-5 py-2.5">Endpoint</th>
                                        <th className="px-5 py-2.5">Avg Duration</th>
                                        <th className="px-5 py-2.5">Total Requests</th>
                                        <th className="px-5 py-2.5">Errors</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-slate-700">
                                    {slowEndpoints.length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="px-5 py-6 text-center text-slate-400">
                                                No slow endpoints recorded.
                                            </td>
                                        </tr>
                                    ) : (
                                        slowEndpoints.map((ep, i) => (
                                            <tr key={i} className="hover:bg-slate-50/60">
                                                <td className="px-5 py-2.5 font-bold text-slate-900">{ep.method}</td>
                                                <td className="px-5 py-2.5 font-mono text-[11px] text-slate-600">{ep.endpoint}</td>
                                                <td className="px-5 py-2.5 font-bold text-blue-600">{ep.avgDurationMs} ms</td>
                                                <td className="px-5 py-2.5">{ep.requestCount}</td>
                                                <td className="px-5 py-2.5 text-rose-600 font-semibold">{ep.errorCount}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 2: OPENTELEMETRY SLOW TRACES */}
            {currentTab === "traces" && (
                <div className="space-y-6">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Slow Requests (24h)</span>
                            <p className="text-2xl font-extrabold text-slate-900 mt-1">{tracesData?.summary?.totalSlow ?? 0}</p>
                            <p className="text-[11px] text-slate-400">Threshold: &ge; {tracesData?.summary?.thresholdMs ?? 200}ms</p>
                        </div>
                        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Avg Slow Duration</span>
                            <p className="text-2xl font-extrabold text-amber-600 mt-1">{tracesData?.summary?.avgSlowMs ?? 0}ms</p>
                            <p className="text-[11px] text-slate-400">DB time avg: {tracesData?.summary?.avgDbMs ?? 0}ms</p>
                        </div>
                        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Cache Backend</span>
                            <p className="text-lg font-extrabold text-slate-900 mt-1 capitalize">{infraData?.cache?.provider || "memory-lru"}</p>
                            <p className="text-[11px] text-slate-400">{infraData?.cache?.redisConnected ? "Redis connected" : "In-memory LRU fallback"}</p>
                        </div>
                        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Background Queue</span>
                            <p className="text-2xl font-extrabold text-slate-900 mt-1">{infraData?.queue?.pending ?? 0} <span className="text-xs font-normal text-slate-400">pending</span></p>
                            <p className="text-[11px] text-slate-400">{infraData?.queue?.completedLast24h ?? 0} done · {infraData?.queue?.failedLast24h ?? 0} failed (24h)</p>
                        </div>
                    </div>

                    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
                        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-slate-900">OpenTelemetry Distributed Traces</h3>
                                <p className="text-xs text-slate-500">Click any slow trace to inspect Mongoose DB child spans</p>
                            </div>
                            <button
                                type="button"
                                onClick={loadTraces}
                                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                            >
                                Refresh Traces
                            </button>
                        </div>
                        <div className="divide-y divide-slate-100">
                            {!tracesData || tracesData.traces.length === 0 ? (
                                <p className="p-8 text-center text-xs text-slate-400">
                                    No slow OpenTelemetry traces recorded yet (&ge; {tracesData?.summary?.thresholdMs ?? 200}ms).
                                </p>
                            ) : (
                                tracesData.traces.map((tr) => {
                                    const open = expandedTraceId === tr.id;
                                    return (
                                        <div key={tr.id} className="p-4 hover:bg-slate-50/70 transition-colors">
                                            <div
                                                onClick={() => setExpandedTraceId(open ? null : tr.id)}
                                                className="flex items-center justify-between gap-3 cursor-pointer flex-wrap"
                                            >
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 font-mono">
                                                        {tr.method}
                                                    </span>
                                                    <span className="text-xs font-semibold text-slate-900 font-mono truncate">
                                                        {tr.endpoint}
                                                    </span>
                                                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${tr.statusCode >= 500 ? "bg-rose-100 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>
                                                        {tr.statusCode}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-4 text-xs">
                                                    <span className="text-slate-500">DB: <strong>{tr.dbTimeMs}ms</strong> ({tr.dbQueryCount} queries)</span>
                                                    <span className={`font-bold ${tr.durationMs >= 500 ? "text-rose-600" : "text-amber-600"}`}>{tr.durationMs}ms</span>
                                                    <span className="text-[11px] font-mono text-slate-400">{tr.traceId.slice(0, 12)}</span>
                                                </div>
                                            </div>
                                            {open && (
                                                <div className="mt-3 pl-3 border-l-2 border-blue-200 space-y-1.5">
                                                    <p className="text-[11px] font-mono text-slate-500">Trace ID: {tr.traceId} · {new Date(tr.timestamp).toLocaleString()}</p>
                                                    {(tr.childSpans || []).length === 0 ? (
                                                        <p className="text-[11px] text-slate-400">No child DB spans exceeded threshold.</p>
                                                    ) : (
                                                        tr.childSpans.map((sp) => (
                                                            <div key={sp.spanId} className="flex items-center justify-between text-[11px] bg-slate-50 rounded-lg px-2.5 py-1.5 font-mono">
                                                                <span className="text-slate-700">{sp.name}</span>
                                                                <span className="text-slate-500">+{sp.offsetMs}ms · <strong className="text-slate-900">{sp.durationMs}ms</strong></span>
                                                            </div>
                                                        ))
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 3: REAL USER MONITORING (CORE WEB VITALS) */}
            {currentTab === "rum" && (
                <div className="space-y-6">
                    <div className="flex items-center justify-between flex-wrap gap-3">
                        <div>
                            <h3 className="text-sm font-bold text-slate-900">Real User Speed (Core Web Vitals · Last 24h)</h3>
                            <p className="text-xs text-slate-500">{rumData?.totalSamples ?? 0} browser telemetry samples collected across sessions</p>
                        </div>
                        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
                            {["all", "landing", "admin", "super-admin"].map((a) => (
                                <button
                                    key={a}
                                    type="button"
                                    onClick={() => setRumAppFilter(a)}
                                    className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer ${rumAppFilter === a ? "bg-white text-blue-600 shadow-xs" : "text-slate-600"}`}
                                >
                                    {a}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                        {(["LCP", "INP", "CLS", "FCP", "TTFB"] as const).map((m) => {
                            const b = rumData?.vitals?.[m];
                            const unit = m === "CLS" ? "" : "ms";
                            return (
                                <div key={m} className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-slate-700">{m}</span>
                                        <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                                            {b?.goodPercent ?? 0}% good
                                        </span>
                                    </div>
                                    <p className="text-xl font-extrabold text-slate-900 mt-1.5">{b?.p75 ?? 0}{unit}</p>
                                    <p className="text-[11px] text-slate-400">P75 · P95: {b?.p95 ?? 0}{unit} ({b?.count ?? 0})</p>
                                </div>
                            );
                        })}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <div className="bg-white rounded-xl border border-slate-200 p-4">
                            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">Slowest Routes (P75)</h4>
                            {(!rumData?.byRoute || rumData.byRoute.length === 0) ? (
                                <p className="text-xs text-slate-400 py-6 text-center">No route speed samples recorded yet.</p>
                            ) : (
                                <div className="space-y-2">
                                    {rumData.byRoute.slice(0, 10).map((r) => (
                                        <div key={`${r.app}-${r.route}`} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
                                            <span className="font-mono text-slate-700 truncate max-w-[60%]">[{r.app}] {r.route}</span>
                                            <span className="text-slate-500">LCP <strong>{r.lcpP75}ms</strong> · TTFB {r.ttfbP75}ms</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                        <div className="bg-white rounded-xl border border-slate-200 p-4">
                            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">Speed by Network Connection</h4>
                            {(!rumData?.byNetwork || rumData.byNetwork.length === 0) ? (
                                <p className="text-xs text-slate-400 py-6 text-center">No network telemetry recorded yet.</p>
                            ) : (
                                <div className="space-y-2">
                                    {rumData.byNetwork.map((n) => (
                                        <div key={n.effectiveType} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
                                            <span className="font-semibold uppercase text-slate-700">{n.effectiveType} ({n.samples} samples)</span>
                                            <span className="text-slate-500">LCP P75 <strong>{n.lcpP75}ms</strong> · TTFB {n.ttfbP75}ms</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 2: ERROR TRACKING */}
            {currentTab === "errors" && (
                <div className="space-y-5">
                    {/* Error Filters */}
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                        <div className="flex items-center space-x-2">
                            <select
                                value={errorFilterStatus}
                                onChange={(e) => setErrorFilterStatus(e.target.value)}
                                className="text-xs font-medium border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700"
                            >
                                <option value="ALL">All Statuses</option>
                                <option value="unresolved">Unresolved</option>
                                <option value="investigating">Investigating</option>
                                <option value="resolved">Resolved</option>
                                <option value="ignored">Ignored</option>
                            </select>

                            <select
                                value={errorFilterSeverity}
                                onChange={(e) => setErrorFilterSeverity(e.target.value)}
                                className="text-xs font-medium border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700"
                            >
                                <option value="ALL">All Severities</option>
                                <option value="critical">Critical</option>
                                <option value="high">High</option>
                                <option value="medium">Medium</option>
                                <option value="low">Low</option>
                            </select>
                        </div>

                        <div className="w-72">
                            <input
                                type="text"
                                placeholder="Search message, endpoint or fingerprint..."
                                value={errorSearch}
                                onChange={(e) => setErrorSearch(e.target.value)}
                                className="w-full text-xs border border-slate-200 rounded-lg px-3 py-1.5 bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-600"
                            />
                        </div>
                    </div>

                    {/* Errors List */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                                    <tr>
                                        <th className="px-5 py-3">Severity</th>
                                        <th className="px-5 py-3">Error Name & Message</th>
                                        <th className="px-5 py-3">Endpoint</th>
                                        <th className="px-5 py-3">Count</th>
                                        <th className="px-5 py-3">Last Seen</th>
                                        <th className="px-5 py-3">Status</th>
                                        <th className="px-5 py-3 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-slate-700">
                                    {errors.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                                                No errors found matching criteria.
                                            </td>
                                        </tr>
                                    ) : (
                                        errors.map((err) => (
                                            <tr key={err.fingerprint} className="hover:bg-slate-50/60">
                                                <td className="px-5 py-3">
                                                    <span
                                                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                                            err.severity === "critical"
                                                                ? "bg-rose-100 text-rose-700"
                                                                : err.severity === "high"
                                                                ? "bg-orange-100 text-orange-700"
                                                                : err.severity === "medium"
                                                                ? "bg-amber-100 text-amber-700"
                                                                : "bg-slate-100 text-slate-600"
                                                        }`}
                                                    >
                                                        {err.severity}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3 max-w-sm">
                                                    <div className="font-bold text-slate-900 truncate">{err.name}</div>
                                                    <div className="text-[11px] text-slate-500 truncate">{err.message}</div>
                                                </td>
                                                <td className="px-5 py-3 font-mono text-[11px] text-slate-600">
                                                    {err.endpoint}
                                                </td>
                                                <td className="px-5 py-3 font-bold text-slate-900">{err.count}</td>
                                                <td className="px-5 py-3 text-slate-500 whitespace-nowrap">
                                                    {new Date(err.lastSeenAt).toLocaleString()}
                                                </td>
                                                <td className="px-5 py-3">
                                                    <span
                                                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                                            err.status === "resolved"
                                                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                                                : err.status === "ignored"
                                                                ? "bg-slate-100 text-slate-600"
                                                                : "bg-blue-50 text-blue-700 border border-blue-200"
                                                        }`}
                                                    >
                                                        {err.status}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3 text-right">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setSelectedError(err);
                                                            setResolutionNotes(err.resolutionNotes || "");
                                                        }}
                                                        className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition-all"
                                                    >
                                                        Inspect
                                                    </button>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Error Detail Modal */}
                    {selectedError && (
                        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
                            <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl border border-slate-200">
                                <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                                    <div>
                                        <div className="flex items-center space-x-2">
                                            <span className="text-xs font-mono font-bold bg-slate-100 px-2 py-0.5 rounded text-slate-700">
                                                {selectedError.fingerprint}
                                            </span>
                                            <span className="text-xs uppercase font-bold text-rose-600">
                                                {selectedError.severity}
                                            </span>
                                        </div>
                                        <h3 className="text-base font-bold text-slate-900 mt-1">
                                            {selectedError.name}: {selectedError.message}
                                        </h3>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedError(null)}
                                        className="text-slate-400 hover:text-slate-600 p-1"
                                    >
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                        </svg>
                                    </button>
                                </div>

                                <div className="space-y-3 text-xs">
                                    <div className="grid grid-cols-2 gap-4 bg-slate-50 p-3 rounded-xl border border-slate-100">
                                        <div>
                                            <span className="text-slate-400 font-semibold">Endpoint:</span>
                                            <p className="font-mono text-slate-800 font-bold">{selectedError.endpoint}</p>
                                        </div>
                                        <div>
                                            <span className="text-slate-400 font-semibold">Occurrences:</span>
                                            <p className="font-bold text-slate-800">{selectedError.count} times</p>
                                        </div>
                                    </div>

                                    {/* Stack Trace */}
                                    <div>
                                        <span className="font-semibold text-slate-700">Stack Trace:</span>
                                        <pre className="mt-1 p-3 bg-slate-900 text-slate-100 rounded-xl overflow-x-auto text-[11px] font-mono leading-relaxed max-h-48">
                                            {selectedError.stack || "No stack trace recorded."}
                                        </pre>
                                    </div>

                                    {/* Resolution Controls */}
                                    <div className="pt-3 border-t border-slate-100 space-y-3">
                                        <label className="block text-xs font-semibold text-slate-700">
                                            Resolution Notes:
                                            <input
                                                type="text"
                                                value={resolutionNotes}
                                                onChange={(e) => setResolutionNotes(e.target.value)}
                                                placeholder="e.g. Patch applied in commit #8a1f2"
                                                className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs"
                                            />
                                        </label>

                                        <div className="flex items-center justify-end space-x-2 pt-2">
                                            <button
                                                type="button"
                                                disabled={actionSubmitting}
                                                onClick={() => handleUpdateErrorStatus(selectedError.fingerprint, "ignored")}
                                                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold text-xs transition-all"
                                            >
                                                Ignore
                                            </button>
                                            <button
                                                type="button"
                                                disabled={actionSubmitting}
                                                onClick={() => handleUpdateErrorStatus(selectedError.fingerprint, "investigating")}
                                                className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg font-semibold text-xs transition-all"
                                            >
                                                Mark Investigating
                                            </button>
                                            <button
                                                type="button"
                                                disabled={actionSubmitting}
                                                onClick={() => handleUpdateErrorStatus(selectedError.fingerprint, "resolved")}
                                                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold text-xs transition-all shadow-xs"
                                            >
                                                Mark Resolved
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* TAB 3: LOGS EXPLORER */}
            {currentTab === "logs" && (
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                        <div className="flex items-center space-x-1.5">
                            {["ALL", "INFO", "WARN", "ERROR", "DEBUG"].map((lvl) => (
                                <button
                                    key={lvl}
                                    type="button"
                                    onClick={() => setLogLevel(lvl)}
                                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                                        logLevel === lvl
                                            ? "bg-slate-900 text-white"
                                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                    }`}
                                >
                                    {lvl}
                                </button>
                            ))}
                        </div>

                        <div className="w-full sm:w-80">
                            <input
                                type="text"
                                placeholder="Search log message or request ID..."
                                value={logSearch}
                                onChange={(e) => setLogSearch(e.target.value)}
                                className="w-full text-xs border border-slate-200 rounded-lg px-3 py-1.5 bg-slate-50 focus:bg-white"
                            />
                        </div>
                    </div>

                    <div className="bg-slate-950 text-slate-200 rounded-2xl border border-slate-800 p-4 font-mono text-xs overflow-x-auto space-y-2 max-h-[600px] overflow-y-auto">
                        {logs.length === 0 ? (
                            <p className="text-slate-500 py-6 text-center">No logs matching query.</p>
                        ) : (
                            logs.map((log) => (
                                <div
                                    key={log._id}
                                    className="p-2 rounded hover:bg-slate-900 border-l-2 transition-all flex items-start justify-between gap-4 cursor-pointer"
                                    style={{
                                        borderColor:
                                            log.level === "ERROR"
                                                ? "#f43f5e"
                                                : log.level === "WARN"
                                                ? "#f59e0b"
                                                : "#3b82f6",
                                    }}
                                    onClick={() => setSelectedLogContext(log)}
                                >
                                    <div className="space-y-0.5">
                                        <div className="flex items-center space-x-2 text-[11px] text-slate-400">
                                            <span>{new Date(log.timestamp).toLocaleTimeString()}</span>
                                            <span className="font-bold text-white uppercase">{log.level}</span>
                                            {log.requestId && (
                                                <span className="text-slate-500">[{log.requestId.slice(0, 8)}]</span>
                                            )}
                                        </div>
                                        <div className="text-slate-100 font-sans text-xs">{log.message}</div>
                                    </div>
                                    {log.durationMs && (
                                        <span className="text-[11px] text-slate-400 whitespace-nowrap">
                                            {log.durationMs}ms
                                        </span>
                                    )}
                                </div>
                            ))
                        )}
                    </div>

                    {/* Log Context Detail Modal */}
                    {selectedLogContext && (
                        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
                            <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200">
                                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                                    <h3 className="text-sm font-bold text-slate-900">Structured Log Context</h3>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedLogContext(null)}
                                        className="text-slate-400 hover:text-slate-600"
                                    >
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                        </svg>
                                    </button>
                                </div>
                                <pre className="p-3 bg-slate-900 text-slate-100 rounded-xl overflow-x-auto text-xs font-mono max-h-64">
                                    {JSON.stringify(selectedLogContext, null, 2)}
                                </pre>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* TAB 4: PLATFORM BI & PRODUCT ANALYTICS */}
            {currentTab === "bi" && overviewData && (
                <div className="space-y-6">
                    {/* Organization & User Growth KPIs */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                Total Organizations
                            </span>
                            <div className="mt-1 flex items-baseline space-x-2">
                                <span className="text-2xl font-extrabold text-slate-900">
                                    {overviewData.platform.organizations.total}
                                </span>
                                <span className="text-xs font-bold text-emerald-600">
                                    {overviewData.platform.organizations.active} active
                                </span>
                            </div>
                        </div>

                        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                Daily Active Users (DAU)
                            </span>
                            <div className="mt-1 flex items-baseline space-x-2">
                                <span className="text-2xl font-extrabold text-slate-900">
                                    {overviewData.platform.users.dau}
                                </span>
                                <span className="text-xs text-slate-400">users</span>
                            </div>
                        </div>

                        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                Monthly Active Users (MAU)
                            </span>
                            <div className="mt-1 flex items-baseline space-x-2">
                                <span className="text-2xl font-extrabold text-slate-900">
                                    {overviewData.platform.users.mau}
                                </span>
                                <span className="text-xs font-bold text-blue-600">
                                    {overviewData.platform.users.dauMauRatio}% stickiness
                                </span>
                            </div>
                        </div>

                        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                New Orgs This Month
                            </span>
                            <div className="mt-1 flex items-baseline space-x-2">
                                <span className="text-2xl font-extrabold text-slate-900">
                                    {overviewData.platform.organizations.newThisMonth}
                                </span>
                                <span className="text-xs text-slate-400">signups</span>
                            </div>
                        </div>
                    </div>

                    {/* Module Usage & Top Features */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                            <h3 className="text-sm font-bold text-slate-900">Module Adoption & Event Volume</h3>
                            <div className="space-y-3">
                                {overviewData.platform.product.moduleUsage.map((m) => (
                                    <div key={m.module} className="space-y-1 text-xs">
                                        <div className="flex justify-between font-semibold">
                                            <span className="capitalize text-slate-700">{m.module}</span>
                                            <span className="text-slate-500">{m.count} events</span>
                                        </div>
                                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-blue-600 rounded-full"
                                                style={{ width: `${Math.min(100, (m.count / (overviewData.platform.technical.requestsLast24h || 1)) * 100)}%` }}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                            <h3 className="text-sm font-bold text-slate-900">Top 10 Invoked Features</h3>
                            <div className="divide-y divide-slate-100 text-xs">
                                {overviewData.platform.product.topFeatures.map((f, i) => (
                                    <div key={i} className="py-2.5 flex items-center justify-between">
                                        <span className="font-medium text-slate-800">
                                            <span className="text-slate-400 font-mono text-[10px] mr-2">[{f.module}]</span>
                                            {f.eventName}
                                        </span>
                                        <span className="font-bold text-slate-900">{f.count} calls</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 5: AI DATA INTELLIGENCE & LIVE STREAM */}
            {currentTab === "ai" && (
                <div className="space-y-5">
                    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                        <div className="flex items-center justify-between flex-wrap gap-3">
                            <div>
                                <h3 className="text-sm font-bold text-slate-900">
                                    Streaming AI Platform Intelligence (Token-by-Token SSE)
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Real-time Server-Sent Events diagnostic summary synthesized from OpenTelemetry, Web Vitals, and workforce telemetry
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={handleStreamAiInsights}
                                disabled={streamingAi}
                                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold disabled:opacity-50 cursor-pointer"
                            >
                                {streamingAi ? "Streaming tokens..." : "Stream AI Diagnosis"}
                            </button>
                        </div>
                        {(streamText || streamingAi) && (
                            <pre className="p-4 rounded-xl bg-slate-950 text-emerald-300 text-xs font-mono whitespace-pre-wrap leading-relaxed border border-slate-800">
                                {streamText || "Connecting to SSE stream..."}
                                {streamingAi && <span className="inline-block w-2 h-3.5 bg-emerald-400 ml-1 animate-pulse" />}
                            </pre>
                        )}
                    </div>

                    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-slate-900">
                                    AI & Machine Learning Feature Extraction Pipelines
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Automated, de-identified and salted dataset generation ready for proprietary ML models
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
                            {[
                                {
                                    id: "attendance_anomalies",
                                    name: "Attendance Anomaly Detection",
                                    desc: "Identifies shift deviations, unusual overtime, and missed biometric records.",
                                },
                                {
                                    id: "payroll_anomalies",
                                    name: "Payroll Anomaly Detection",
                                    desc: "De-identified deduction and net wage ratios for outlier detection.",
                                },
                                {
                                    id: "workforce_forecast",
                                    name: "Workforce Headcount Forecasting",
                                    desc: "Department-wise monthly net growth, hire rates, and termination velocity.",
                                },
                                {
                                    id: "leave_trends",
                                    name: "Leave Trend & Utilization Prediction",
                                    desc: "Lead notice days, seasonal demand, and approval patterns.",
                                },
                                {
                                    id: "attrition_research",
                                    name: "Employee Attrition Research",
                                    desc: "Tenure, active duration, and exit indicators for predictive retention.",
                                },
                            ].map((pipeline) => {
                                const existing = aiDatasets.find((d) => d.dataset_name === pipeline.id);
                                const isGenerating = generatingDataset === pipeline.id;

                                return (
                                    <div
                                        key={pipeline.id}
                                        className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between space-y-3"
                                    >
                                        <div className="space-y-1">
                                            <div className="flex items-center justify-between">
                                                <h4 className="text-xs font-bold text-slate-900">{pipeline.name}</h4>
                                                {existing && (
                                                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">
                                                        Quality: {existing.quality_score}%
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-[11px] text-slate-500">{pipeline.desc}</p>
                                        </div>

                                        <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between text-xs">
                                            <span className="text-[10px] text-slate-400">
                                                {existing ? `${existing.records_count} records` : "Not generated yet"}
                                            </span>

                                            <button
                                                type="button"
                                                disabled={isGenerating}
                                                onClick={() => handleGenerateDataset(pipeline.id)}
                                                className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-all shadow-xs disabled:opacity-50"
                                            >
                                                {isGenerating ? "Extracting..." : existing ? "Refresh" : "Generate"}
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
