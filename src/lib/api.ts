const API_BASE_URL =
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ||
    "http://localhost:3000/api/v1";

export interface SuperAdminUser {
    id: string;
    email: string;
    fullName: string;
    role: "superadmin" | "security_admin" | "auditor";
    status: "active" | "suspended" | "locked";
    twoFactorEnabled: boolean;
    lastLoginAt?: string | null;
    createdAt?: string;
}

export interface WorkspaceBillingSummary {
    paymentStatus: "none" | "unpaid" | "paid" | "revoked";
    monthlyPriceUsd: number;
    firstFollowUpSentAt?: string | null;
    secondFollowUpSentAt?: string | null;
    secondFollowUpEligibleAt?: string | null;
    canSendFirstFollowUp: boolean;
    canSendSecondFollowUp: boolean;
    msUntilSecondFollowUp: number;
    canRevokeAccess: boolean;
    canRestoreAccess: boolean;
    paidAt?: string | null;
    restoredAt?: string | null;
    notes?: string;
}

export interface WorkspaceItem {
    id: string;
    companyName: string;
    industry: string;
    timezone: string;
    teamSize: string;
    currency: string;
    verificationStatus: "pending" | "approved" | "rejected";
    rejectionReason?: string;
    verifiedAt?: string | null;
    verifiedBy?: { fullName: string; email: string } | null;
    owner?: {
        id: string;
        fullName: string;
        email: string;
        createdAt: string;
    } | null;
    createdAt: string;
    setupCompletedAt?: string;
    subscription?: {
        plan: "free" | "growth" | "pro" | "enterprise" | "paid";
        planName: string;
        isPaid?: boolean;
        monthlyPriceUsd?: number;
        storageLimitBytes: number;
        maxEmployees: number;
        maxDevices: number;
    };
    accessRevoked?: boolean;
    accessRevokedAt?: string | null;
    accessRevokedReason?: string;
    billing?: WorkspaceBillingSummary;
    storageUsage?: {
        totalBytesUsed: number;
        databaseBytesUsed: number;
        s3BytesUsed: number;
        storageLimitBytes: number;
        lastCalculatedAt?: string | null;
        breakdown?: Record<string, unknown>;
    };
}

export interface WorkspaceStats {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
}

export interface AuditLogItem {
    id: string;
    action: string;
    status: "success" | "failure" | "warning";
    superAdmin?: { fullName: string; email: string } | null;
    superAdminEmail: string;
    ipAddress: string;
    userAgent: string;
    details: Record<string, unknown>;
    timestamp: string;
}

export interface FeedbackItem {
    _id: string;
    id?: string;
    workspace?: string;
    workspaceName?: string;
    user?: string;
    userName?: string;
    userEmail?: string;
    userRole?: string;
    type: "bug" | "suggestion" | "feedback";
    category: string;
    title: string;
    description: string;
    priority: "low" | "medium" | "high" | "critical";
    images: string[];
    pageUrl?: string;
    browserInfo?: string;
    status: "pending" | "in_review" | "resolved" | "dismissed";
    adminNotes?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface FeedbackStats {
    totalAll: number;
    pending: number;
    inReview: number;
    resolved: number;
    dismissed: number;
    bugs: number;
    suggestions: number;
    generalFeedback: number;
}

export interface ContactInquiryItem {
    _id: string;
    id: string;
    name: string;
    email: string;
    company: string;
    companySize?: string;
    topic: string;
    message: string;
    status: "new" | "in_progress" | "resolved" | "archived";
    adminNotes?: string;
    ipAddress?: string;
    handledAt?: string | null;
    createdAt: string;
    updatedAt?: string;
}

export interface ContactInquiryStats {
    totalAll: number;
    newCount: number;
    inProgress: number;
    resolved: number;
    archived: number;
}

export interface SystemErrorItem {
    fingerprint: string;
    name: string;
    message: string;
    stack?: string;
    severity: "low" | "medium" | "high" | "critical";
    status: "unresolved" | "investigating" | "resolved" | "ignored";
    statusCode: number;
    endpoint: string;
    method: string;
    firstSeenAt: string;
    lastSeenAt: string;
    count: number;
    sampleRequestIds?: string[];
    sampleContext?: Record<string, unknown>;
    resolutionNotes?: string;
}

export interface ApmRealtimeData {
    rpm: number;
    avgLatencyMs: number;
    p50LatencyMs: number;
    p95LatencyMs: number;
    p99LatencyMs: number;
    errorRatePercent: number;
    system: {
        cpuPercent: number;
        heapUsedMb: number;
        rssMb: number;
        totalRamMb: number;
        ramUsagePercent: number;
        uptimeSeconds: number;
        dbPingMs: number;
        dbStatus: string;
        activeConnections: number;
    };
}

export interface StructuredLogItem {
    _id: string;
    timestamp: string;
    level: "DEBUG" | "INFO" | "WARN" | "ERROR";
    message: string;
    requestId?: string;
    module: string;
    durationMs?: number;
    statusCode?: number;
    context?: Record<string, unknown>;
}

export interface AiDatasetItem {
    _id: string;
    dataset_name: string;
    version: string;
    records_count: number;
    quality_score: number;
    feature_schema: string[];
    provenance: {
        source_modules: string[];
        generated_by: string;
        extraction_duration_ms: number;
        anonymization_method: string;
    };
    created_at: string;
}

export interface ObservabilityOverviewData {
    platform: {
        organizations: {
            total: number;
            active: number;
            newThisMonth: number;
            planBreakdown: { plan: string; count: number }[];
        };
        users: {
            totalRegistered: number;
            dau: number;
            wau: number;
            mau: number;
            dauMauRatio: number;
        };
        product: {
            moduleUsage: { module: string; count: number }[];
            topFeatures: { module: string; eventName: string; count: number }[];
        };
        technical: {
            requestsLast24h: number;
            errorRatePercent: number;
            avgDurationMs: number;
            criticalErrorsCount: number;
            storageUsedMb: number;
            databaseStorageMb?: number;
            s3StorageMb?: number;
            storageUsedBytes?: number;
        };
    };
    errors: {
        totalErrors: number;
        newErrors: number;
        resolvedErrors: number;
        criticalErrors: number;
        mostFrequent: SystemErrorItem[];
        affectedEndpoints: { endpoint: string; errorCount: number; uniqueErrors: number }[];
        recentTrends: { date: string; occurrences: number }[];
    };
    apm: ApmRealtimeData;
}

export interface OtelChildSpan {
    spanId: string;
    name: string;
    kind: string;
    durationMs: number;
    offsetMs: number;
    attributes?: Record<string, unknown>;
}

export interface OtelTraceItem {
    id: string;
    traceId: string;
    spanId: string;
    method: string;
    endpoint: string;
    statusCode: number;
    durationMs: number;
    dbTimeMs: number;
    dbQueryCount: number;
    isSlow: boolean;
    childSpans: OtelChildSpan[];
    timestamp: string;
}

export interface OtelTracesResponse {
    traces: OtelTraceItem[];
    summary: {
        totalSlow: number;
        avgSlowMs: number;
        maxMs: number;
        avgDbMs: number;
        thresholdMs: number;
    };
}

export interface RumVitalBucket {
    count: number;
    p50: number;
    p75: number;
    p95: number;
    goodPercent: number;
    poorPercent: number;
}

export interface RumAnalyticsData {
    totalSamples: number;
    vitals: Record<string, RumVitalBucket>;
    byRoute: { app: string; route: string; samples: number; lcpP75: number; inpP75: number; ttfbP75: number }[];
    byNetwork: { effectiveType: string; samples: number; lcpP75: number; ttfbP75: number }[];
}

export interface InfraStatusData {
    queue: {
        instanceId?: string;
        pending: number;
        processing: number;
        completedLast24h: number;
        failedLast24h: number;
        activeWorkers: number;
    };
    cache: {
        provider: string;
        redisConfigured: boolean;
        redisConnected: boolean;
    };
}

export class SuperAdminApiError extends Error {
    status: number;
    constructor(message: string, status: number) {
        super(message);
        this.status = status;
        this.name = "SuperAdminApiError";
    }
}

const superAdminInFlightGets = new Map<string, Promise<unknown>>();
const SUPER_ADMIN_TIMEOUT_MS = 25000;

async function rawRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${API_BASE_URL}${endpoint}`;
    const headers = new Headers(options.headers || {});

    if (!headers.has("Content-Type") && options.body && typeof options.body === "string") {
        headers.set("Content-Type", "application/json");
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), SUPER_ADMIN_TIMEOUT_MS);

    let response: Response;
    try {
        response = await fetch(url, {
            ...options,
            headers,
            signal: controller.signal,
            credentials: "include",
        });
    } catch (err) {
        if ((err as Error)?.name === "AbortError") {
            throw new SuperAdminApiError("Request timed out", 408);
        }
        throw err;
    } finally {
        clearTimeout(timer);
    }

    const data = await response.json().catch(() => null);

    if (!response.ok) {
        const errorMsg = data?.message || `Request failed with status ${response.status}`;
        throw new SuperAdminApiError(errorMsg, response.status);
    }

    return (data?.data ?? data) as T;
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const method = (options.method || "GET").toUpperCase();
    if (typeof window !== "undefined" && method === "GET" && !options.signal) {
        const existing = superAdminInFlightGets.get(endpoint);
        if (existing) return existing as Promise<T>;
        const p = rawRequest<T>(endpoint, options).finally(() => {
            superAdminInFlightGets.delete(endpoint);
        });
        superAdminInFlightGets.set(endpoint, p);
        return p;
    }
    return rawRequest<T>(endpoint, options);
}

export const superAdminApi = {
    login: (body: { email: string; password: string }) =>
        request<{ requires2FA: boolean; tempToken: string; destination: string }>("/super-admin/auth/login", {
            method: "POST",
            body: JSON.stringify(body),
        }),

    verify2FA: (body: { tempToken: string; code: string }) =>
        request<{ superAdmin: SuperAdminUser }>("/super-admin/auth/verify-2fa", {
            method: "POST",
            body: JSON.stringify(body),
        }),

    resend2FA: (body: { tempToken: string }) =>
        request<{ message: string }>("/super-admin/auth/resend-2fa", {
            method: "POST",
            body: JSON.stringify(body),
        }),

    getMe: () =>
        request<{ superAdmin: SuperAdminUser }>("/super-admin/auth/me", {
            method: "GET",
        }),

    logout: () =>
        request<{ success: boolean }>("/super-admin/auth/logout", {
            method: "POST",
        }),

    getWorkspaces: (params: { status?: string; search?: string; page?: number; limit?: number } = {}) => {
        const q = new URLSearchParams();
        if (params.status && params.status !== "all") q.set("status", params.status);
        if (params.search) q.set("search", params.search);
        if (params.page) q.set("page", String(params.page));
        if (params.limit) q.set("limit", String(params.limit));
        const queryStr = q.toString() ? `?${q.toString()}` : "";
        return request<{
            workspaces: WorkspaceItem[];
            total: number;
            stats: WorkspaceStats;
        }>(`/super-admin/workspaces${queryStr}`);
    },

    approveWorkspace: (workspaceId: string) =>
        request<{ success: boolean; workspace: WorkspaceItem }>(`/super-admin/workspaces/${workspaceId}/approve`, {
            method: "POST",
        }),

    rejectWorkspace: (workspaceId: string, reason: string) =>
        request<{ success: boolean; workspace: WorkspaceItem }>(`/super-admin/workspaces/${workspaceId}/reject`, {
            method: "POST",
            body: JSON.stringify({ reason }),
        }),

    updateWorkspacePlan: (workspaceId: string, plan: "free" | "growth" | "pro" | "enterprise", notes?: string) =>
        request<{
            success: boolean;
            workspace: WorkspaceItem;
            usage?: any;
            billing?: WorkspaceBillingSummary | null;
        }>(`/super-admin/workspaces/${workspaceId}/plan`, {
            method: "PATCH",
            body: JSON.stringify({ plan, notes }),
        }),

    sendPaymentFollowUp: (workspaceId: string, step: 1 | 2) =>
        request<{
            workspaceId: string;
            step: 1 | 2;
            billing: WorkspaceBillingSummary;
        }>(`/super-admin/workspaces/${workspaceId}/follow-up`, {
            method: "POST",
            body: JSON.stringify({ step }),
        }),

    revokeWorkspaceAccess: (workspaceId: string, reason?: string) =>
        request<{
            workspaceId: string;
            accessRevoked: boolean;
            accessRevokedAt: string;
            accessRevokedReason: string;
            billing: WorkspaceBillingSummary;
        }>(`/super-admin/workspaces/${workspaceId}/revoke-access`, {
            method: "POST",
            body: JSON.stringify({ reason }),
        }),

    restoreWorkspaceAccess: (workspaceId: string, markPaid = true, notes?: string) =>
        request<{
            workspaceId: string;
            accessRevoked: boolean;
            billing: WorkspaceBillingSummary;
        }>(`/super-admin/workspaces/${workspaceId}/restore-access`, {
            method: "POST",
            body: JSON.stringify({ markPaid, notes }),
        }),

    getAuditLogs: (limit = 50) =>
        request<{ logs: AuditLogItem[] }>(`/super-admin/audit-logs?limit=${limit}`),

    getFeedbacks: (params: { type?: string; status?: string; search?: string; page?: number; limit?: number } = {}) => {
        const q = new URLSearchParams();
        if (params.type && params.type !== "all") q.set("type", params.type);
        if (params.status && params.status !== "all") q.set("status", params.status);
        if (params.search) q.set("search", params.search);
        if (params.page) q.set("page", String(params.page));
        if (params.limit) q.set("limit", String(params.limit));
        const queryStr = q.toString() ? `?${q.toString()}` : "";
        return request<{
            feedbacks: FeedbackItem[];
            total: number;
            page: number;
            limit: number;
            stats: FeedbackStats;
        }>(`/super-admin/feedbacks${queryStr}`);
    },

    updateFeedback: (id: string, body: { status: "pending" | "in_review" | "resolved" | "dismissed"; adminNotes?: string }) =>
        request<{ feedback: FeedbackItem }>(`/super-admin/feedbacks/${id}`, {
            method: "PATCH",
            body: JSON.stringify(body),
        }),

    getContacts: (params: { status?: string; search?: string; page?: number; limit?: number } = {}) => {
        const q = new URLSearchParams();
        if (params.status && params.status !== "all") q.set("status", params.status);
        if (params.search) q.set("search", params.search);
        if (params.page) q.set("page", String(params.page));
        if (params.limit) q.set("limit", String(params.limit));
        const queryStr = q.toString() ? `?${q.toString()}` : "";
        return request<{
            contacts: ContactInquiryItem[];
            total: number;
            page: number;
            limit: number;
            totalPages: number;
            stats: ContactInquiryStats;
        }>(`/super-admin/contacts${queryStr}`);
    },

    updateContact: (
        id: string,
        body: { status?: "new" | "in_progress" | "resolved" | "archived"; adminNotes?: string }
    ) =>
        request<{ contact: ContactInquiryItem }>(`/super-admin/contacts/${id}`, {
            method: "PATCH",
            body: JSON.stringify(body),
        }),

    // -------------------------------------------------------------------------
    // Proprietary Observability & AI Intelligence
    // -------------------------------------------------------------------------
    getObservabilityOverview: () =>
        request<ObservabilityOverviewData>(`/super-admin/observability/overview`),

    getErrors: (params: { status?: string; severity?: string; search?: string; page?: number; limit?: number } = {}) => {
        const q = new URLSearchParams();
        if (params.status && params.status !== "ALL") q.set("status", params.status);
        if (params.severity && params.severity !== "ALL") q.set("severity", params.severity);
        if (params.search) q.set("search", params.search);
        if (params.page) q.set("page", String(params.page));
        if (params.limit) q.set("limit", String(params.limit));
        const queryStr = q.toString() ? `?${q.toString()}` : "";
        return request<{ errors: SystemErrorItem[]; total: number; page: number; limit: number; pages: number }>(
            `/super-admin/observability/errors${queryStr}`
        );
    },

    getErrorDetail: (fingerprint: string) =>
        request<SystemErrorItem>(`/super-admin/observability/errors/${fingerprint}`),

    updateErrorStatus: (fingerprint: string, status: string, resolutionNotes?: string) =>
        request<SystemErrorItem>(`/super-admin/observability/errors/${fingerprint}/status`, {
            method: "PATCH",
            body: JSON.stringify({ status, resolutionNotes }),
        }),

    getApmRealtime: () =>
        request<ApmRealtimeData>(`/super-admin/observability/apm/realtime`),

    getApmHistory: (hours = 24) =>
        request<unknown[]>(`/super-admin/observability/apm/history?hours=${hours}`),

    getApmSlowEndpoints: (limit = 10) =>
        request<{ endpoint: string; method: string; avgDurationMs: number; requestCount: number; errorCount: number }[]>(
            `/super-admin/observability/apm/slow-endpoints?limit=${limit}`
        ),

    getStructuredLogs: (params: { level?: string; search?: string; requestId?: string; module?: string; page?: number; limit?: number } = {}) => {
        const q = new URLSearchParams();
        if (params.level && params.level !== "ALL") q.set("level", params.level);
        if (params.search) q.set("search", params.search);
        if (params.requestId) q.set("requestId", params.requestId);
        if (params.module) q.set("module", params.module);
        if (params.page) q.set("page", String(params.page));
        if (params.limit) q.set("limit", String(params.limit));
        const queryStr = q.toString() ? `?${q.toString()}` : "";
        return request<{ logs: StructuredLogItem[]; total: number; page: number; limit: number; pages: number }>(
            `/super-admin/observability/logs${queryStr}`
        );
    },

    getAiDatasets: () =>
        request<AiDatasetItem[]>(`/super-admin/observability/ai/datasets`),

    generateAiDataset: (datasetName: string, version = "v1.0") =>
        request<AiDatasetItem>(`/super-admin/observability/ai/datasets/generate`, {
            method: "POST",
            body: JSON.stringify({ datasetName, version }),
        }),

    getOtelTraces: (params: { minDurationMs?: number; limit?: number; onlySlow?: boolean } = {}) => {
        const q = new URLSearchParams();
        if (params.minDurationMs) q.set("minDurationMs", String(params.minDurationMs));
        if (params.limit) q.set("limit", String(params.limit));
        if (params.onlySlow !== undefined) q.set("onlySlow", String(params.onlySlow));
        const qs = q.toString() ? `?${q.toString()}` : "";
        return request<OtelTracesResponse>(`/super-admin/observability/traces${qs}`);
    },

    getRumAnalytics: (hours = 24, app = "all") =>
        request<RumAnalyticsData>(`/super-admin/observability/rum?hours=${hours}&app=${encodeURIComponent(app)}`),

    getInfraStatus: () =>
        request<InfraStatusData>(`/super-admin/observability/infra`),

    getAiInsightsStreamUrl: () => `${API_BASE_URL}/super-admin/observability/ai/stream`,
};
