"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
    superAdminApi,
    SuperAdminUser,
    WorkspaceItem,
    WorkspaceStats,
    AuditLogItem,
    FeedbackItem,
    FeedbackStats,
    SuperAdminApiError,
} from "@/lib/api";
import { ObservabilityModule } from "./components/ObservabilityModule";
import { ContactsModule } from "./components/ContactsModule";
import { useDebouncedValue } from "../hooks/useDebouncedValue";

type ActiveModule = "workspaces" | "contacts" | "feedbacks" | "audit" | "observability";

function formatWsBytes(bytes?: number): string {
    if (!bytes || bytes <= 0) return "0 MB";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(2)} MB`;
}

export default function SuperAdminDashboardPage() {
    const router = useRouter();

    // Session & User
    const [admin, setAdmin] = useState<SuperAdminUser | null>(null);
    const [loading, setLoading] = useState(true);
    const [loggingOut, setLoggingOut] = useState(false);

    // Navigation & Layout
    const [activeModule, setActiveModule] = useState<ActiveModule>("workspaces");
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

    // Global Feedback message
    const [actionSuccess, setActionSuccess] = useState("");
    const [actionError, setActionError] = useState("");

    // =========================================================================
    // Module 1: Workspaces Data
    // =========================================================================
    const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>([]);
    const [workspaceStats, setWorkspaceStats] = useState<WorkspaceStats>({
        total: 0,
        pending: 0,
        approved: 0,
        rejected: 0,
    });
    const [wsTab, setWsTab] = useState<"pending" | "all" | "approved" | "rejected">("pending");
    const [wsSearch, setWsSearch] = useState("");
    const [loadingWorkspaces, setLoadingWorkspaces] = useState(false);

    // Workspace Modals
    const [selectedWorkspace, setSelectedWorkspace] = useState<WorkspaceItem | null>(null);
    const [reviewAction, setReviewAction] = useState<"view" | "approve" | "reject">("view");
    const [rejectionReason, setRejectionReason] = useState("");
    const [revokeReason, setRevokeReason] = useState("");
    const [actionSubmitting, setActionSubmitting] = useState(false);

    // =========================================================================
    // Module 2: Feedbacks, Reports & Suggestions Data
    // =========================================================================
    const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>([]);
    const [feedbackStats, setFeedbackStats] = useState<FeedbackStats>({
        totalAll: 0,
        pending: 0,
        inReview: 0,
        resolved: 0,
        dismissed: 0,
        bugs: 0,
        suggestions: 0,
        generalFeedback: 0,
    });
    const [fbTypeFilter, setFbTypeFilter] = useState<string>("all");
    const [fbStatusFilter, setFbStatusFilter] = useState<string>("all");
    const [fbSearch, setFbSearch] = useState("");
    const [loadingFeedbacks, setLoadingFeedbacks] = useState(false);

    // Feedback Action Modal
    const [selectedFeedback, setSelectedFeedback] = useState<FeedbackItem | null>(null);
    const [fbNewStatus, setFbNewStatus] = useState<"pending" | "in_review" | "resolved" | "dismissed">("in_review");
    const [fbAdminNotes, setFbAdminNotes] = useState("");
    const [updatingFeedback, setUpdatingFeedback] = useState(false);

    // Lightbox for feedback images
    const [previewImage, setPreviewImage] = useState<string | null>(null);

    // =========================================================================
    // Module 3: Audit Logs
    // =========================================================================
    const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
    const [loadingLogs, setLoadingLogs] = useState(false);
    const [newContactsCount, setNewContactsCount] = useState(0);

    // -------------------------------------------------------------------------
    // Initial Session Check
    // -------------------------------------------------------------------------
    useEffect(() => {
        let mounted = true;
        (async () => {
            try {
                const res = await superAdminApi.getMe();
                if (mounted) {
                    setAdmin(res.superAdmin);
                    superAdminApi
                        .getContacts({ status: "new", limit: 1 })
                        .then((cRes) => {
                            if (mounted && cRes?.stats) {
                                setNewContactsCount(cRes.stats.newCount || 0);
                            }
                        })
                        .catch(() => {});
                }
            } catch {
                if (mounted) {
                    if (typeof window !== "undefined") {
                        window.location.replace("/login");
                    } else {
                        router.replace("/login");
                    }
                }
            } finally {
                if (mounted) setLoading(false);
            }
        })();
        return () => {
            mounted = false;
        };
    }, [router]);

    // -------------------------------------------------------------------------
    // Workspaces Fetcher
    // -------------------------------------------------------------------------
    const debouncedWsSearch = useDebouncedValue(wsSearch, 300);
    const debouncedFbSearch = useDebouncedValue(fbSearch, 300);

    const loadWorkspaces = async () => {
        setLoadingWorkspaces(true);
        try {
            const res = await superAdminApi.getWorkspaces({
                status: wsTab,
                search: debouncedWsSearch,
            });
            setWorkspaces(res.workspaces || []);
            setWorkspaceStats(res.stats || { total: 0, pending: 0, approved: 0, rejected: 0 });
        } catch {
            // non-fatal
        } finally {
            setLoadingWorkspaces(false);
        }
    };

    useEffect(() => {
        if (!admin) return;
        if (activeModule === "workspaces") {
            loadWorkspaces();
        }
    }, [admin, activeModule, wsTab, debouncedWsSearch]);

    // -------------------------------------------------------------------------
    // Feedbacks Fetcher
    // -------------------------------------------------------------------------
    const loadFeedbacks = async () => {
        setLoadingFeedbacks(true);
        try {
            const res = await superAdminApi.getFeedbacks({
                type: fbTypeFilter,
                status: fbStatusFilter,
                search: debouncedFbSearch,
            });
            setFeedbacks(res.feedbacks || []);
            setFeedbackStats(
                res.stats || {
                    totalAll: 0,
                    pending: 0,
                    inReview: 0,
                    resolved: 0,
                    dismissed: 0,
                    bugs: 0,
                    suggestions: 0,
                    generalFeedback: 0,
                }
            );
        } catch {
            // non-fatal
        } finally {
            setLoadingFeedbacks(false);
        }
    };

    useEffect(() => {
        if (!admin) return;
        if (activeModule === "feedbacks") {
            loadFeedbacks();
        }
    }, [admin, activeModule, fbTypeFilter, fbStatusFilter, debouncedFbSearch]);

    // -------------------------------------------------------------------------
    // Audit Logs Fetcher
    // -------------------------------------------------------------------------
    const loadAuditLogs = async () => {
        setLoadingLogs(true);
        try {
            const res = await superAdminApi.getAuditLogs(60);
            setAuditLogs(res.logs || []);
        } catch {
            // non-fatal
        } finally {
            setLoadingLogs(false);
        }
    };

    useEffect(() => {
        if (!admin) return;
        if (activeModule === "audit") {
            loadAuditLogs();
        }
    }, [admin, activeModule]);

    // -------------------------------------------------------------------------
    // Logout Handler (Used by both Sidebar & Navbar logout buttons)
    // -------------------------------------------------------------------------
    const handleLogout = async () => {
        setLoggingOut(true);
        try {
            await superAdminApi.logout();
        } catch {
            // ignore
        }
        router.replace("/login");
    };

    // -------------------------------------------------------------------------
    // Workspace Actions
    // -------------------------------------------------------------------------
    const handleApprove = async (ws: WorkspaceItem) => {
        setActionSubmitting(true);
        setActionError("");
        try {
            await superAdminApi.approveWorkspace(ws.id);
            setActionSuccess(`Workspace "${ws.companyName}" has been approved! Full operational access granted.`);
            setSelectedWorkspace(null);
            loadWorkspaces();
        } catch (err: any) {
            setActionError(err.message || "Failed to approve workspace.");
        } finally {
            setActionSubmitting(false);
        }
    };

    const handleRejectSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedWorkspace) return;
        if (!rejectionReason.trim()) {
            setActionError("Please provide an explicit rejection reason.");
            return;
        }

        setActionSubmitting(true);
        setActionError("");
        try {
            await superAdminApi.rejectWorkspace(selectedWorkspace.id, rejectionReason.trim());
            setActionSuccess(`Workspace "${selectedWorkspace.companyName}" was rejected and notification sent.`);
            setSelectedWorkspace(null);
            setRejectionReason("");
            loadWorkspaces();
        } catch (err: any) {
            setActionError(err.message || "Failed to reject workspace.");
        } finally {
            setActionSubmitting(false);
        }
    };

    const handlePlanChange = async (
        ws: WorkspaceItem,
        nextPlan: "free" | "growth" | "pro" | "enterprise"
    ) => {
        const tierLabels: Record<string, string> = {
            free: "Starter Free Plan ($0/mo)",
            growth: "Growth Plan ($19/mo)",
            pro: "Paid Pro Plan ($49/mo)",
            enterprise: "Business Scale Plan ($119/mo)",
        };
        setActionSubmitting(true);
        setActionError("");
        setActionSuccess("");
        try {
            const res = await superAdminApi.updateWorkspacePlan(ws.id, nextPlan);
            setActionSuccess(
                `Workspace "${ws.companyName}" subscription updated to ${tierLabels[nextPlan] || nextPlan}.`
            );
            if (res?.workspace) {
                setSelectedWorkspace((prev) =>
                    prev && prev.id === ws.id
                        ? {
                              ...prev,
                              subscription: res.workspace.subscription || prev.subscription,
                              storageUsage: res.workspace.storageUsage || prev.storageUsage,
                              accessRevoked: res.workspace.accessRevoked ?? prev.accessRevoked,
                              accessRevokedAt: res.workspace.accessRevokedAt ?? prev.accessRevokedAt,
                              accessRevokedReason: res.workspace.accessRevokedReason ?? prev.accessRevokedReason,
                              billing: res.billing || prev.billing,
                          }
                        : prev
                );
            }
            loadWorkspaces();
        } catch (err: any) {
            setActionError(err.message || "Failed to update workspace plan.");
        } finally {
            setActionSubmitting(false);
        }
    };

    const formatFollowUpWait = (ms?: number) => {
        if (!ms || ms <= 0) return "Eligible now";
        const totalHours = Math.ceil(ms / (60 * 60 * 1000));
        const days = Math.floor(totalHours / 24);
        const hours = totalHours % 24;
        if (days > 0) return `${days}d ${hours}h left (Day 3 rule)`;
        return `${totalHours}h left (Day 3 rule)`;
    };

    const handleSendFollowUp = async (ws: WorkspaceItem, step: 1 | 2) => {
        setActionSubmitting(true);
        setActionError("");
        setActionSuccess("");
        try {
            const res = await superAdminApi.sendPaymentFollowUp(ws.id, step);
            setActionSuccess(
                `Payment follow-up #${step} email sent to ${ws.owner?.email || ws.companyName}.`
            );
            setSelectedWorkspace((prev) =>
                prev && prev.id === ws.id ? { ...prev, billing: res.billing } : prev
            );
            loadWorkspaces();
        } catch (err: any) {
            setActionError(err.message || `Failed to send payment follow-up #${step}.`);
        } finally {
            setActionSubmitting(false);
        }
    };

    const handleRevokeAccess = async (ws: WorkspaceItem) => {
        setActionSubmitting(true);
        setActionError("");
        setActionSuccess("");
        try {
            const res = await superAdminApi.revokeWorkspaceAccess(ws.id, revokeReason.trim() || undefined);
            setActionSuccess(
                `Access suspended for "${ws.companyName}". All organization data remains safely preserved.`
            );
            setRevokeReason("");
            setSelectedWorkspace((prev) =>
                prev && prev.id === ws.id
                    ? {
                          ...prev,
                          accessRevoked: true,
                          accessRevokedAt: res.accessRevokedAt,
                          accessRevokedReason: res.accessRevokedReason,
                          billing: res.billing,
                      }
                    : prev
            );
            loadWorkspaces();
        } catch (err: any) {
            setActionError(err.message || "Failed to revoke organization access.");
        } finally {
            setActionSubmitting(false);
        }
    };

    const handleRestoreAccess = async (ws: WorkspaceItem, markPaid = true) => {
        setActionSubmitting(true);
        setActionError("");
        setActionSuccess("");
        try {
            const res = await superAdminApi.restoreWorkspaceAccess(ws.id, markPaid);
            setActionSuccess(
                ws.accessRevoked
                    ? `Payment confirmed and full organization access restored for "${ws.companyName}".`
                    : `Payment marked as paid for "${ws.companyName}".`
            );
            setSelectedWorkspace((prev) =>
                prev && prev.id === ws.id
                    ? {
                          ...prev,
                          accessRevoked: false,
                          accessRevokedAt: null,
                          accessRevokedReason: "",
                          billing: res.billing,
                      }
                    : prev
            );
            loadWorkspaces();
        } catch (err: any) {
            setActionError(err.message || "Failed to update payment status / restore access.");
        } finally {
            setActionSubmitting(false);
        }
    };

    // -------------------------------------------------------------------------
    // Feedback Actions
    // -------------------------------------------------------------------------
    const handleOpenFeedbackModal = (fb: FeedbackItem) => {
        setSelectedFeedback(fb);
        setFbNewStatus(fb.status);
        setFbAdminNotes(fb.adminNotes || "");
    };

    const handleUpdateFeedbackSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedFeedback) return;

        setUpdatingFeedback(true);
        setActionError("");
        try {
            await superAdminApi.updateFeedback(selectedFeedback._id || selectedFeedback.id!, {
                status: fbNewStatus,
                adminNotes: fbAdminNotes.trim(),
            });
            setActionSuccess("Feedback status and admin note updated successfully!");
            setSelectedFeedback(null);
            loadFeedbacks();
        } catch (err: any) {
            setActionError(err.message || "Failed to update feedback status.");
        } finally {
            setUpdatingFeedback(false);
        }
    };

    const PRESET_REASONS = [
        "Company credentials and business documentation could not be validated.",
        "Disposable or unverifiable email address used for organization registration.",
        "Organization does not meet CorpiLance enterprise compliance criteria.",
        "Duplicate organization registration detected.",
    ];

    if (loading || !admin) {
        return (
            <div className="min-h-screen w-full bg-[#f0f2f5] p-6 space-y-6 animate-pulse">
                <div className="h-12 w-64 bg-slate-200 rounded-2xl" />
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="h-24 bg-white rounded-2xl border border-slate-200/60" />
                    ))}
                </div>
                <div className="h-96 bg-white rounded-3xl border border-slate-200/60" />
            </div>
        );
    }

    return (
        <div className="min-h-screen w-full bg-[#f0f2f5] flex text-slate-900 font-sans">
            {/* ================================================================= */}
            {/* COLLAPSIBLE SIDEBAR */}
            {/* ================================================================= */}
            <aside
                className={`sticky top-0 h-screen bg-white border-r border-slate-200/80 shadow-xs flex flex-col justify-between transition-all duration-300 z-40 shrink-0 ${
                    sidebarCollapsed ? "w-20" : "w-64"
                }`}
            >
                <div>
                    {/* Brand & Collapse Header */}
                    <div className="p-4 flex items-center justify-between border-b border-slate-100">
                        <div className="flex items-center gap-3 overflow-hidden">
                            <div className="w-10 h-10 rounded-2xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-md">
                                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2.2}
                                        d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                                    />
                                </svg>
                            </div>
                            {!sidebarCollapsed && (
                                <div className="flex flex-col min-w-0">
                                    <span className="font-extrabold text-sm text-slate-900 tracking-tight leading-none truncate">
                                        CorpiLance
                                    </span>
                                    <span className="text-[10px] font-bold text-primary tracking-wider uppercase mt-1 truncate">
                                        Super Admin
                                    </span>
                                </div>
                            )}
                        </div>

                        {/* Collapse toggle button */}
                        <button
                            type="button"
                            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                            className="w-7 h-7 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                        >
                            <svg
                                className={`w-4 h-4 transition-transform duration-200 ${
                                    sidebarCollapsed ? "rotate-180" : ""
                                }`}
                                fill="none"
                                stroke="currentColor"
                                strokeWidth={2}
                                viewBox="0 0 24 24"
                            >
                                <path strokeLinecap="round" strokeLinejoin="round" d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
                            </svg>
                        </button>
                    </div>

                    {/* Navigation Items */}
                    <nav className="p-3 flex flex-col gap-1.5">
                        {/* 1. Workspaces Nav Item */}
                        <button
                            type="button"
                            onClick={() => setActiveModule("workspaces")}
                            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                                activeModule === "workspaces"
                                    ? "bg-primary text-white shadow-sm"
                                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                            } ${sidebarCollapsed ? "justify-center px-0" : ""}`}
                            title="Organizations Review"
                        >
                            <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                            </svg>
                            {!sidebarCollapsed && (
                                <div className="flex items-center justify-between flex-1 min-w-0">
                                    <span className="truncate">Organizations</span>
                                    {workspaceStats.pending > 0 && (
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                            activeModule === "workspaces"
                                                ? "bg-white text-primary"
                                                : "bg-amber-100 text-amber-800"
                                        }`}>
                                            {workspaceStats.pending}
                                        </span>
                                    )}
                                </div>
                            )}
                        </button>

                        {/* 2. Contact Inquiries Nav Item */}
                        <button
                            type="button"
                            onClick={() => setActiveModule("contacts")}
                            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                                activeModule === "contacts"
                                    ? "bg-primary text-white shadow-sm"
                                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                            } ${sidebarCollapsed ? "justify-center px-0" : ""}`}
                            title="Contact Inquiries"
                        >
                            <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                            </svg>
                            {!sidebarCollapsed && (
                                <div className="flex items-center justify-between flex-1 min-w-0">
                                    <span className="truncate">Contacts</span>
                                    {newContactsCount > 0 && (
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                            activeModule === "contacts"
                                                ? "bg-white text-primary"
                                                : "bg-amber-100 text-amber-800"
                                        }`}>
                                            {newContactsCount}
                                        </span>
                                    )}
                                </div>
                            )}
                        </button>

                        {/* 2. Feedbacks Nav Item */}
                        <button
                            type="button"
                            onClick={() => setActiveModule("feedbacks")}
                            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                                activeModule === "feedbacks"
                                    ? "bg-primary text-white shadow-sm"
                                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                            } ${sidebarCollapsed ? "justify-center px-0" : ""}`}
                            title="Feedbacks & Suggestions"
                        >
                            <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
                            </svg>
                            {!sidebarCollapsed && (
                                <div className="flex items-center justify-between flex-1 min-w-0">
                                    <span className="truncate">Feedback &amp; Reports</span>
                                    {feedbackStats.pending > 0 && (
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                            activeModule === "feedbacks"
                                                ? "bg-white text-primary"
                                                : "bg-rose-100 text-rose-800"
                                        }`}>
                                            {feedbackStats.pending}
                                        </span>
                                    )}
                                </div>
                            )}
                        </button>

                        {/* 3. Security & Audit Logs Nav Item */}
                        <button
                            type="button"
                            onClick={() => setActiveModule("audit")}
                            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                                activeModule === "audit"
                                    ? "bg-primary text-white shadow-sm"
                                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                            } ${sidebarCollapsed ? "justify-center px-0" : ""}`}
                            title="Security & Audit Logs"
                        >
                            <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            {!sidebarCollapsed && (
                                <span className="truncate flex-1 text-left">Audit Logs</span>
                            )}
                        </button>

                        {/* 4. Observability & AI Intelligence Nav Item */}
                        <button
                            type="button"
                            onClick={() => setActiveModule("observability")}
                            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                                activeModule === "observability"
                                    ? "bg-primary text-white shadow-sm"
                                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                            } ${sidebarCollapsed ? "justify-center px-0" : ""}`}
                            title="Observability, APM & AI Intelligence"
                        >
                            <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                            </svg>
                            {!sidebarCollapsed && (
                                <span className="truncate flex-1 text-left">Observability &amp; APM</span>
                            )}
                        </button>
                    </nav>
                </div>

                {/* Bottom of Sidebar: User Profile & LOGOUT BUTTON */}
                <div className="p-3 border-t border-slate-100 flex flex-col gap-2">
                    {!sidebarCollapsed ? (
                        <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-slate-900 text-white font-bold text-xs flex items-center justify-center shrink-0">
                                {admin.fullName ? admin.fullName.charAt(0) : "S"}
                            </div>
                            <div className="flex flex-col min-w-0 flex-1">
                                <span className="text-xs font-bold text-slate-900 truncate">
                                    {admin.fullName || "Super Admin"}
                                </span>
                                <span className="text-[10px] text-slate-400 font-medium truncate">
                                    {admin.email}
                                </span>
                            </div>
                        </div>
                    ) : (
                        <div className="flex justify-center">
                            <div
                                className="w-9 h-9 rounded-full bg-slate-900 text-white font-bold text-xs flex items-center justify-center shadow-xs"
                                title={`${admin.fullName} (${admin.email})`}
                            >
                                {admin.fullName ? admin.fullName.charAt(0) : "S"}
                            </div>
                        </div>
                    )}

                    {/* Sidebar Logout Button */}
                    <button
                        type="button"
                        onClick={handleLogout}
                        disabled={loggingOut}
                        className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 transition-colors cursor-pointer disabled:opacity-50 ${
                            sidebarCollapsed ? "justify-center px-0" : ""
                        }`}
                        title="Sign out of Super Admin"
                    >
                        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                        </svg>
                        {!sidebarCollapsed && <span>{loggingOut ? "Signing out…" : "Log Out"}</span>}
                    </button>
                </div>
            </aside>

            {/* ================================================================= */}
            {/* MAIN CONTENT AREA */}
            {/* ================================================================= */}
            <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
                {/* TOP NAVBAR */}
                <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-6 sm:px-8 py-3.5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors lg:hidden cursor-pointer"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>
                        <div>
                            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                                {activeModule === "workspaces"
                                    ? "Organization Clearance"
                                    : activeModule === "contacts"
                                    ? "Inbound Leads & Support"
                                    : activeModule === "feedbacks"
                                    ? "User Feedback & Bug Center"
                                    : activeModule === "audit"
                                    ? "Security Audit Records"
                                    : "Telemetry & Intelligence"}
                            </span>
                            <h2 className="text-lg font-bold text-slate-900 tracking-tight leading-tight">
                                {activeModule === "workspaces"
                                    ? "Workspace Verifications"
                                    : activeModule === "contacts"
                                    ? "Contact Inquiries"
                                    : activeModule === "feedbacks"
                                    ? "Reports & Suggestions"
                                    : activeModule === "audit"
                                    ? "Platform Audit Log"
                                    : "Observability & AI Intelligence"}
                            </h2>
                        </div>
                    </div>

                    {/* Navbar Right Actions & LOGOUT BUTTON */}
                    <div className="flex items-center gap-3">
                        <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                            <span>Super Admin Clearance</span>
                        </div>

                        {/* Navbar Logout Button */}
                        <button
                            type="button"
                            onClick={handleLogout}
                            disabled={loggingOut}
                            className="flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-full text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                        >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                            </svg>
                            <span>{loggingOut ? "Signing out…" : "Log out"}</span>
                        </button>
                    </div>
                </header>

                {/* Toast / Global Alerts */}
                {actionSuccess && (
                    <div className="mx-6 sm:mx-8 mt-4 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center justify-between gap-3 animate-in fade-in">
                        <div className="flex items-center gap-2">
                            <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                            <span>{actionSuccess}</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setActionSuccess("")}
                            className="text-emerald-600 hover:text-emerald-900 font-bold"
                        >
                            ✕
                        </button>
                    </div>
                )}

                {actionError && (
                    <div className="mx-6 sm:mx-8 mt-4 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800 flex items-center justify-between gap-3 animate-in fade-in">
                        <div className="flex items-center gap-2">
                            <svg className="w-4 h-4 text-rose-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <span>{actionError}</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setActionError("")}
                            className="text-rose-600 hover:text-rose-900 font-bold"
                        >
                            ✕
                        </button>
                    </div>
                )}

                {/* ============================================================= */}
                {/* VIEW 1: ORGANIZATIONS REVIEW MODULE */}
                {/* ============================================================= */}
                {activeModule === "workspaces" && (
                    <div className="p-6 sm:p-8 flex flex-col gap-6">
                        {/* KPI Metric Cards */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="bg-white rounded-[24px] p-5 shadow-card-sm border border-slate-200/60 flex flex-col justify-between">
                                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                                    Total Workspaces
                                </span>
                                <div className="text-2xl font-extrabold text-slate-900 mt-2">
                                    {workspaceStats.total}
                                </div>
                                <span className="text-[11px] text-slate-400 mt-1">
                                    Registered organizations
                                </span>
                            </div>

                            <div className="bg-white rounded-[24px] p-5 shadow-card-sm border border-slate-200/60 flex flex-col justify-between">
                                <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider">
                                        Pending Review
                                    </span>
                                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                                </div>
                                <div className="text-2xl font-extrabold text-amber-900 mt-2">
                                    {workspaceStats.pending}
                                </div>
                                <span className="text-[11px] text-amber-700 mt-1">
                                    Awaiting Super Admin clearance
                                </span>
                            </div>

                            <div className="bg-white rounded-[24px] p-5 shadow-card-sm border border-slate-200/60 flex flex-col justify-between">
                                <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">
                                    Approved
                                </span>
                                <div className="text-2xl font-extrabold text-emerald-900 mt-2">
                                    {workspaceStats.approved}
                                </div>
                                <span className="text-[11px] text-emerald-700 mt-1">
                                    Active on Admin Dashboard
                                </span>
                            </div>

                            <div className="bg-white rounded-[24px] p-5 shadow-card-sm border border-slate-200/60 flex flex-col justify-between">
                                <span className="text-[11px] font-bold text-rose-700 uppercase tracking-wider">
                                    Rejected
                                </span>
                                <div className="text-2xl font-extrabold text-rose-900 mt-2">
                                    {workspaceStats.rejected}
                                </div>
                                <span className="text-[11px] text-rose-700 mt-1">
                                    Denied access &amp; notified
                                </span>
                            </div>
                        </div>

                        {/* Search & Tabs */}
                        <div className="bg-white rounded-[28px] p-6 shadow-card-sm border border-slate-200/60 flex flex-col gap-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                {/* Tabs */}
                                <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-2xl text-xs font-bold overflow-x-auto max-w-full">
                                    <button
                                        type="button"
                                        onClick={() => setWsTab("pending")}
                                        className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                                            wsTab === "pending"
                                                ? "bg-white text-slate-900 shadow-xs"
                                                : "text-slate-600 hover:text-slate-900"
                                        }`}
                                    >
                                        <span>Pending Review</span>
                                        {workspaceStats.pending > 0 && (
                                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                                        )}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setWsTab("all")}
                                        className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
                                            wsTab === "all"
                                                ? "bg-white text-slate-900 shadow-xs"
                                                : "text-slate-600 hover:text-slate-900"
                                        }`}
                                    >
                                        All ({workspaceStats.total})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setWsTab("approved")}
                                        className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
                                            wsTab === "approved"
                                                ? "bg-white text-slate-900 shadow-xs"
                                                : "text-slate-600 hover:text-slate-900"
                                        }`}
                                    >
                                        Approved ({workspaceStats.approved})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setWsTab("rejected")}
                                        className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
                                            wsTab === "rejected"
                                                ? "bg-white text-slate-900 shadow-xs"
                                                : "text-slate-600 hover:text-slate-900"
                                        }`}
                                    >
                                        Rejected ({workspaceStats.rejected})
                                    </button>
                                </div>

                                {/* Search bar */}
                                <div className="relative min-w-64">
                                    <input
                                        type="text"
                                        value={wsSearch}
                                        onChange={(e) => setWsSearch(e.target.value)}
                                        placeholder="Search by company or owner…"
                                        className="w-full bg-slate-50 border border-slate-200 rounded-full px-4 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20"
                                    />
                                </div>
                            </div>

                            {/* Table */}
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-400 tracking-wider">
                                            <th className="pb-3 w-10">No.</th>
                                            <th className="pb-3">Organization</th>
                                            <th className="pb-3">Owner Contact</th>
                                            <th className="pb-3">Industry / Size</th>
                                            <th className="pb-3">Registered</th>
                                            <th className="pb-3">Storage / Plan</th>
                                            <th className="pb-3">Status</th>
                                            <th className="pb-3 text-right">Clearance Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-50 text-xs">
                                        {loadingWorkspaces ? (
                                            Array.from({ length: 5 }).map((_, i) => (
                                                <tr key={`ws-skel-${i}`} className="animate-pulse">
                                                    <td colSpan={8} className="py-3">
                                                        <div className="h-5 bg-slate-100 rounded-lg w-full" />
                                                    </td>
                                                </tr>
                                            ))
                                        ) : workspaces.length === 0 ? (
                                            <tr>
                                                <td colSpan={8} className="py-10 text-center text-slate-400">
                                                    No organizations found under this filter.
                                                </td>
                                            </tr>
                                        ) : (
                                            workspaces.map((ws, idx) => (
                                                <tr key={ws.id} className="hover:bg-slate-50/70 transition-colors">
                                                    <td className="py-3.5 text-slate-400 font-mono text-[11px]">
                                                        {String(idx + 1).padStart(2, "0")}
                                                    </td>
                                                    <td className="py-3.5">
                                                        <div className="flex items-center gap-2.5">
                                                            <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-800 font-extrabold text-xs flex items-center justify-center shrink-0">
                                                                {ws.companyName.charAt(0)}
                                                            </div>
                                                            <div className="flex flex-col">
                                                                <span className="font-bold text-slate-900">
                                                                    {ws.companyName}
                                                                </span>
                                                                <span className="text-[10px] text-slate-400 font-medium">
                                                                    {ws.timezone} • {ws.currency}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="py-3.5">
                                                        <div className="flex flex-col">
                                                            <span className="font-semibold text-slate-800">
                                                                {ws.owner?.fullName || "Owner"}
                                                            </span>
                                                            <span className="text-[11px] text-slate-400 font-mono">
                                                                {ws.owner?.email || "—"}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="py-3.5 text-slate-600">
                                                        <div className="flex flex-col">
                                                            <span>{ws.industry || "General"}</span>
                                                            <span className="text-[10px] text-slate-400">
                                                                {ws.teamSize || "1-10"} staff
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="py-3.5 text-slate-500 whitespace-nowrap">
                                                        {ws.createdAt ? new Date(ws.createdAt).toLocaleDateString() : "—"}
                                                    </td>
                                                    <td className="py-3.5 whitespace-nowrap">
                                                        {(() => {
                                                            const planKey = ws.subscription?.plan === "paid" ? "pro" : ws.subscription?.plan || "free";
                                                            const limitBytes = ws.subscription?.storageLimitBytes || ws.storageUsage?.storageLimitBytes || 262144000;
                                                            const badgeStyle =
                                                                planKey === "enterprise"
                                                                    ? "bg-purple-50 text-purple-700 border-purple-200"
                                                                    : planKey === "pro"
                                                                    ? "bg-blue-50 text-blue-700 border-blue-200"
                                                                    : planKey === "growth"
                                                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                                    : "bg-slate-100 text-slate-600 border-slate-200";
                                                            const badgeLabel =
                                                                planKey === "enterprise"
                                                                    ? "Scale $119"
                                                                    : planKey === "pro"
                                                                    ? "Pro $49"
                                                                    : planKey === "growth"
                                                                    ? "Growth $19"
                                                                    : "Starter Free";
                                                            return (
                                                                <div className="flex flex-col gap-1">
                                                                    <div className="flex items-center gap-1.5">
                                                                        <span className="font-bold text-slate-800">
                                                                            {formatWsBytes(ws.storageUsage?.totalBytesUsed)}
                                                                        </span>
                                                                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeStyle}`}>
                                                                            {badgeLabel}
                                                                        </span>
                                                                    </div>
                                                                    <span className="text-[10px] text-slate-400">
                                                                        {(( (ws.storageUsage?.totalBytesUsed || 0) / limitBytes) * 100).toFixed(2)}% of {formatWsBytes(limitBytes)} · {ws.subscription?.maxEmployees || 10} staff
                                                                    </span>
                                                                </div>
                                                            );
                                                        })()}
                                                    </td>
                                                    <td className="py-3.5 whitespace-nowrap">
                                                        {ws.verificationStatus === "pending" && (
                                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                                                                Under Review
                                                            </span>
                                                        )}
                                                        {ws.verificationStatus === "approved" && !ws.accessRevoked && (
                                                            <div className="flex flex-col items-start gap-1">
                                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                                                    Verified Active
                                                                </span>
                                                                {ws.subscription?.isPaid && (
                                                                    <span
                                                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                                                            ws.billing?.paymentStatus === "paid"
                                                                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                                                : ws.billing?.secondFollowUpSentAt
                                                                                ? "bg-rose-50 text-rose-700 border-rose-200"
                                                                                : ws.billing?.firstFollowUpSentAt
                                                                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                                                                : "bg-amber-50 text-amber-700 border-amber-200"
                                                                        }`}
                                                                    >
                                                                        {ws.billing?.paymentStatus === "paid"
                                                                            ? "Billing Paid"
                                                                            : ws.billing?.secondFollowUpSentAt
                                                                            ? "2nd Follow-Up Sent"
                                                                            : ws.billing?.firstFollowUpSentAt
                                                                            ? "1st Follow-Up Sent"
                                                                            : "Unpaid"}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        )}
                                                        {ws.verificationStatus === "approved" && ws.accessRevoked && (
                                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                                                                <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                                                                Access Revoked
                                                            </span>
                                                        )}
                                                        {ws.verificationStatus === "rejected" && (
                                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
                                                                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                                                Rejected
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="py-3.5 text-right whitespace-nowrap">
                                                        <div className="flex items-center justify-end gap-1.5">
                                                            {ws.verificationStatus === "pending" && (
                                                                <>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleApprove(ws)}
                                                                        disabled={actionSubmitting}
                                                                        className="px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
                                                                    >
                                                                        Approve
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setSelectedWorkspace(ws);
                                                                            setReviewAction("reject");
                                                                            setRejectionReason("");
                                                                        }}
                                                                        className="px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs transition-colors cursor-pointer"
                                                                    >
                                                                        Reject
                                                                    </button>
                                                                </>
                                                            )}
                                                            {ws.verificationStatus === "approved" && (
                                                                <select
                                                                    aria-label={`Change plan for ${ws.companyName}`}
                                                                    value={ws.subscription?.plan === "paid" ? "pro" : ws.subscription?.plan || "free"}
                                                                    onChange={(e) =>
                                                                        handlePlanChange(
                                                                            ws,
                                                                            e.target.value as "free" | "growth" | "pro" | "enterprise"
                                                                        )
                                                                    }
                                                                    disabled={actionSubmitting}
                                                                    className="px-2.5 py-1.5 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 font-bold text-[11px] transition-colors cursor-pointer disabled:opacity-50"
                                                                >
                                                                    <option value="free">Free ($0)</option>
                                                                    <option value="growth">Growth ($19)</option>
                                                                    <option value="pro">Paid Pro ($49)</option>
                                                                    <option value="enterprise">Scale ($119)</option>
                                                                </select>
                                                            )}
                                                            {ws.verificationStatus === "approved" && ws.accessRevoked && (
                                                                <button
                                                                    type="button"
                                                                    disabled={actionSubmitting}
                                                                    onClick={() => handleRestoreAccess(ws, true)}
                                                                    className="px-2.5 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition-colors cursor-pointer disabled:opacity-50"
                                                                >
                                                                    Restore Access
                                                                </button>
                                                            )}
                                                            {ws.verificationStatus === "approved" &&
                                                                !ws.accessRevoked &&
                                                                ws.subscription?.isPaid &&
                                                                ws.billing?.paymentStatus !== "paid" && (
                                                                    <>
                                                                        {ws.billing?.canSendFirstFollowUp && (
                                                                            <button
                                                                                type="button"
                                                                                disabled={actionSubmitting}
                                                                                onClick={() => handleSendFollowUp(ws, 1)}
                                                                                className="px-2.5 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-[11px] transition-colors cursor-pointer disabled:opacity-50"
                                                                            >
                                                                                1st Follow-Up
                                                                            </button>
                                                                        )}
                                                                        {ws.billing?.firstFollowUpSentAt && !ws.billing?.secondFollowUpSentAt && (
                                                                            <button
                                                                                type="button"
                                                                                disabled={actionSubmitting || !ws.billing?.canSendSecondFollowUp}
                                                                                title={
                                                                                    ws.billing?.canSendSecondFollowUp
                                                                                        ? "Send 2nd payment follow-up email"
                                                                                        : formatFollowUpWait(ws.billing?.msUntilSecondFollowUp)
                                                                                }
                                                                                onClick={() => handleSendFollowUp(ws, 2)}
                                                                                className="px-2.5 py-1.5 rounded-full bg-orange-50 hover:bg-orange-100 text-orange-800 border border-orange-200 font-bold text-[11px] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                                                            >
                                                                                2nd Follow-Up
                                                                            </button>
                                                                        )}
                                                                        {ws.billing?.canRevokeAccess && (
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => {
                                                                                    setSelectedWorkspace(ws);
                                                                                    setReviewAction("view");
                                                                                }}
                                                                                className="px-2.5 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-[11px] transition-colors cursor-pointer"
                                                                            >
                                                                                Revoke Access
                                                                            </button>
                                                                        )}
                                                                    </>
                                                                )}
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setSelectedWorkspace(ws);
                                                                    setReviewAction("view");
                                                                }}
                                                                className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
                                                            >
                                                                Inspect
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}

                {/* ============================================================= */}
                {/* VIEW 2: FEEDBACKS, REPORTS & SUGGESTIONS MODULE */}
                {/* ============================================================= */}
                {activeModule === "feedbacks" && (
                    <div className="p-6 sm:p-8 flex flex-col gap-6">
                        {/* Metric Cards */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="bg-white rounded-[24px] p-5 shadow-card-sm border border-slate-200/60 flex flex-col justify-between">
                                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                                    Total Submissions
                                </span>
                                <div className="text-2xl font-extrabold text-slate-900 mt-2">
                                    {feedbackStats.totalAll}
                                </div>
                                <span className="text-[11px] text-slate-400 mt-1">
                                    Reports, bugs &amp; suggestions
                                </span>
                            </div>

                            <div className="bg-white rounded-[24px] p-5 shadow-card-sm border border-slate-200/60 flex flex-col justify-between">
                                <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-bold text-rose-700 uppercase tracking-wider">
                                        Open Bug Reports
                                    </span>
                                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                                </div>
                                <div className="text-2xl font-extrabold text-rose-900 mt-2">
                                    {feedbackStats.bugs}
                                </div>
                                <span className="text-[11px] text-rose-700 mt-1">
                                    Issues with screenshots &amp; logs
                                </span>
                            </div>

                            <div className="bg-white rounded-[24px] p-5 shadow-card-sm border border-slate-200/60 flex flex-col justify-between">
                                <span className="text-[11px] font-bold text-purple-700 uppercase tracking-wider">
                                    Feature Suggestions
                                </span>
                                <div className="text-2xl font-extrabold text-purple-900 mt-2">
                                    {feedbackStats.suggestions}
                                </div>
                                <span className="text-[11px] text-purple-700 mt-1">
                                    Enhancements from users
                                </span>
                            </div>

                            <div className="bg-white rounded-[24px] p-5 shadow-card-sm border border-slate-200/60 flex flex-col justify-between">
                                <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">
                                    Resolved Items
                                </span>
                                <div className="text-2xl font-extrabold text-emerald-900 mt-2">
                                    {feedbackStats.resolved}
                                </div>
                                <span className="text-[11px] text-emerald-700 mt-1">
                                    Fixes deployed &amp; closed
                                </span>
                            </div>
                        </div>

                        {/* Filters & Feedback Table */}
                        <div className="bg-white rounded-[28px] p-6 shadow-card-sm border border-slate-200/60 flex flex-col gap-4">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                                {/* Type Filters */}
                                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-2xl text-xs font-bold overflow-x-auto">
                                    <button
                                        type="button"
                                        onClick={() => setFbTypeFilter("all")}
                                        className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
                                            fbTypeFilter === "all"
                                                ? "bg-white text-slate-900 shadow-xs"
                                                : "text-slate-600 hover:text-slate-900"
                                        }`}
                                    >
                                        All Types
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setFbTypeFilter("bug")}
                                        className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
                                            fbTypeFilter === "bug"
                                                ? "bg-white text-rose-700 shadow-xs"
                                                : "text-slate-600 hover:text-slate-900"
                                        }`}
                                    >
                                        Bugs ({feedbackStats.bugs})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setFbTypeFilter("suggestion")}
                                        className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
                                            fbTypeFilter === "suggestion"
                                                ? "bg-white text-purple-700 shadow-xs"
                                                : "text-slate-600 hover:text-slate-900"
                                        }`}
                                    >
                                        Suggestions ({feedbackStats.suggestions})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setFbTypeFilter("feedback")}
                                        className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
                                            fbTypeFilter === "feedback"
                                                ? "bg-white text-blue-700 shadow-xs"
                                                : "text-slate-600 hover:text-slate-900"
                                        }`}
                                    >
                                        Feedback ({feedbackStats.generalFeedback})
                                    </button>
                                </div>

                                {/* Status Filters & Search */}
                                <div className="flex items-center gap-2">
                                    <select
                                        value={fbStatusFilter}
                                        onChange={(e) => setFbStatusFilter(e.target.value)}
                                        className="bg-slate-50 border border-slate-200 rounded-full px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none"
                                    >
                                        <option value="all">All Statuses</option>
                                        <option value="pending">Pending</option>
                                        <option value="in_review">In Review</option>
                                        <option value="resolved">Resolved</option>
                                        <option value="dismissed">Dismissed</option>
                                    </select>

                                    <input
                                        type="text"
                                        value={fbSearch}
                                        onChange={(e) => setFbSearch(e.target.value)}
                                        placeholder="Search by title, user, org…"
                                        className="bg-slate-50 border border-slate-200 rounded-full px-4 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none"
                                    />
                                </div>
                            </div>

                            {/* List / Cards */}
                            <div className="flex flex-col divide-y divide-slate-100">
                                {loadingFeedbacks ? (
                                    <div className="space-y-3 py-4">
                                        {Array.from({ length: 4 }).map((_, i) => (
                                            <div key={`fb-skel-${i}`} className="h-20 rounded-2xl bg-slate-100 animate-pulse" />
                                        ))}
                                    </div>
                                ) : feedbacks.length === 0 ? (
                                    <div className="py-12 text-center text-xs text-slate-400">
                                        No feedback or bug reports found for this filter.
                                    </div>
                                ) : (
                                    feedbacks.map((fb) => (
                                        <div key={fb._id || fb.id} className="py-4 flex flex-col gap-2.5 hover:bg-slate-50/50 p-2 rounded-2xl transition-colors">
                                            <div className="flex items-start justify-between gap-3 flex-wrap">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                                                        fb.type === "bug"
                                                            ? "bg-rose-100 text-rose-800"
                                                            : fb.type === "suggestion"
                                                            ? "bg-purple-100 text-purple-800"
                                                            : "bg-blue-100 text-blue-800"
                                                    }`}>
                                                        {fb.type}
                                                    </span>
                                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                                                        {fb.category}
                                                    </span>
                                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 capitalize">
                                                        Priority: {fb.priority}
                                                    </span>
                                                    <span className="text-xs text-slate-400 font-medium">
                                                        From <strong className="text-slate-800">{fb.userName}</strong> ({fb.userEmail}) • Org: <strong className="text-slate-800">{fb.workspaceName}</strong>
                                                    </span>
                                                </div>

                                                {/* Action Button & Status */}
                                                <div className="flex items-center gap-2">
                                                    {fb.status === "pending" && (
                                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                                                            Pending
                                                        </span>
                                                    )}
                                                    {fb.status === "in_review" && (
                                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                                                            In Review
                                                        </span>
                                                    )}
                                                    {fb.status === "resolved" && (
                                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                                            Resolved
                                                        </span>
                                                    )}
                                                    {fb.status === "dismissed" && (
                                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                                                            Dismissed
                                                        </span>
                                                    )}

                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenFeedbackModal(fb)}
                                                        className="px-3 py-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition-colors cursor-pointer"
                                                    >
                                                        Review &amp; Reply
                                                    </button>
                                                </div>
                                            </div>

                                            <div>
                                                <h4 className="text-sm font-bold text-slate-900">
                                                    {fb.title}
                                                </h4>
                                                <p className="text-xs text-slate-600 mt-1 leading-relaxed whitespace-pre-line">
                                                    {fb.description}
                                                </p>
                                            </div>

                                            {/* Attached Screenshots Gallery */}
                                            {Array.isArray(fb.images) && fb.images.length > 0 && (
                                                <div className="mt-1">
                                                    <span className="text-[11px] font-bold text-slate-400 block mb-1">
                                                        Attached Screenshots ({fb.images.length}) — Click to view:
                                                    </span>
                                                    <div className="flex items-center gap-2 overflow-x-auto py-1">
                                                        {fb.images.map((img, idx) => (
                                                            <div
                                                                key={idx}
                                                                onClick={() => setPreviewImage(img)}
                                                                className="relative group rounded-xl overflow-hidden border border-slate-200 w-28 h-18 bg-slate-100 shrink-0 cursor-pointer shadow-xs"
                                                            >
                                                                <img
                                                                    src={img}
                                                                    alt={`Report screenshot ${idx + 1}`}
                                                                    loading="lazy"
                                                                    decoding="async"
                                                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                                                />
                                                                <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[10px] font-bold">
                                                                    Enlarge
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Existing Admin Notes */}
                                            {fb.adminNotes && (
                                                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 text-xs text-slate-700 mt-1">
                                                    <span className="font-bold text-slate-900 text-[11px] block">
                                                        Admin Resolution Note:
                                                    </span>
                                                    <p className="text-slate-600 mt-0.5">{fb.adminNotes}</p>
                                                </div>
                                            )}

                                            <div className="text-[11px] text-slate-400 pt-0.5">
                                                Submitted on {fb.createdAt ? new Date(fb.createdAt).toLocaleString() : "Recently"}
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* ============================================================= */}
                {/* VIEW: CONTACT INQUIRIES MODULE */}
                {/* ============================================================= */}
                {activeModule === "contacts" && (
                    <ContactsModule
                        onStatsChange={(s) => setNewContactsCount(s.newCount || 0)}
                        onNotify={(type, msg) => {
                            if (type === "success") {
                                setActionError("");
                                setActionSuccess(msg);
                            } else {
                                setActionSuccess("");
                                setActionError(msg);
                            }
                        }}
                    />
                )}

                {/* ============================================================= */}
                {/* VIEW 3: AUDIT LOGS MODULE */}
                {/* ============================================================= */}
                {activeModule === "audit" && (
                    <div className="p-6 sm:p-8 flex flex-col gap-6">
                        <div className="bg-white rounded-[28px] p-6 shadow-card-sm border border-slate-200/60 flex flex-col gap-4">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="text-base font-bold text-slate-900">
                                        Security &amp; Compliance Audit Trail
                                    </h3>
                                    <p className="text-xs text-slate-400 mt-0.5">
                                        Cryptographically verifiable log of all administrative actions and logins.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={loadAuditLogs}
                                    className="px-3.5 py-1.5 rounded-full border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                                >
                                    Refresh Log
                                </button>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-400 tracking-wider">
                                            <th className="pb-3 w-10">No.</th>
                                            <th className="pb-3">Action</th>
                                            <th className="pb-3">Status</th>
                                            <th className="pb-3">Admin Email</th>
                                            <th className="pb-3">IP Address</th>
                                            <th className="pb-3">Timestamp</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-50 text-xs font-mono">
                                        {loadingLogs ? (
                                            Array.from({ length: 5 }).map((_, i) => (
                                                <tr key={`audit-skel-${i}`} className="animate-pulse">
                                                    <td colSpan={6} className="py-3">
                                                        <div className="h-4 bg-slate-100 rounded-lg w-full" />
                                                    </td>
                                                </tr>
                                            ))
                                        ) : auditLogs.length === 0 ? (
                                            <tr>
                                                <td colSpan={6} className="py-8 text-center text-slate-400 font-sans">
                                                    No audit records logged yet.
                                                </td>
                                            </tr>
                                        ) : (
                                            auditLogs.map((log, idx) => (
                                                <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                                                    <td className="py-3 text-slate-400">
                                                        {String(idx + 1).padStart(2, "0")}
                                                    </td>
                                                    <td className="py-3 font-semibold text-slate-900 font-sans">
                                                        {log.action}
                                                    </td>
                                                    <td className="py-3">
                                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase font-sans ${
                                                            log.status === "success"
                                                                ? "bg-emerald-100 text-emerald-800"
                                                                : log.status === "warning"
                                                                ? "bg-amber-100 text-amber-800"
                                                                : "bg-rose-100 text-rose-800"
                                                        }`}>
                                                            {log.status}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 text-slate-600">
                                                        {log.superAdminEmail}
                                                    </td>
                                                    <td className="py-3 text-slate-500">
                                                        {log.ipAddress}
                                                    </td>
                                                    <td className="py-3 text-slate-400 whitespace-nowrap font-sans text-[11px]">
                                                        {new Date(log.timestamp).toLocaleString()}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}

                {/* ============================================================= */}
                {/* VIEW 4: PROPRIETARY OBSERVABILITY & AI INTELLIGENCE MODULE */}
                {/* ============================================================= */}
                {activeModule === "observability" && (
                    <div className="p-6 sm:p-8">
                        <ObservabilityModule />
                    </div>
                )}
            </div>

            {/* ================================================================= */}
            {/* WORKSPACE DETAIL / REJECTION MODAL */}
            {/* ================================================================= */}
            {selectedWorkspace && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in">
                    <div className="bg-white rounded-[28px] max-w-lg w-full p-6 shadow-2xl border border-slate-100 flex flex-col gap-4 animate-in zoom-in-95 max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                            <div>
                                <h3 className="text-base font-bold text-slate-900">
                                    {reviewAction === "reject"
                                        ? "Reject Workspace Registration"
                                        : reviewAction === "approve"
                                        ? "Approve Workspace Access"
                                        : "Organization Details"}
                                </h3>
                                <p className="text-xs text-slate-400 mt-0.5">
                                    {selectedWorkspace.companyName}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedWorkspace(null)}
                                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 text-xs font-bold flex items-center justify-center cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        {reviewAction === "reject" ? (
                            <form onSubmit={handleRejectSubmit} className="flex flex-col gap-4">
                                <div className="p-3.5 bg-rose-50 rounded-2xl border border-rose-200 text-xs text-rose-800">
                                    Rejecting this workspace will hold their access on review screen and send an official explanation email to the organization owner.
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-800 mb-1.5">
                                        Choose Standard Reason or Enter Custom:
                                    </label>
                                    <div className="flex flex-col gap-1.5 mb-2">
                                        {PRESET_REASONS.map((preset) => (
                                            <button
                                                key={preset}
                                                type="button"
                                                onClick={() => setRejectionReason(preset)}
                                                className="text-left text-xs p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 hover:border-slate-300 text-slate-700 transition-colors"
                                            >
                                                {preset}
                                            </button>
                                        ))}
                                    </div>

                                    <textarea
                                        rows={3}
                                        value={rejectionReason}
                                        onChange={(e) => setRejectionReason(e.target.value)}
                                        placeholder="Detailed reason explaining why this organization was rejected…"
                                        required
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                                    />
                                </div>

                                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedWorkspace(null)}
                                        className="px-4 py-2 rounded-full text-xs font-semibold text-slate-600 hover:bg-slate-100"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={actionSubmitting || !rejectionReason.trim()}
                                        className="px-5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs disabled:opacity-50"
                                    >
                                        {actionSubmitting ? "Rejecting…" : "Confirm Rejection & Send Email"}
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <div className="flex flex-col gap-3 text-xs text-slate-700">
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="p-3 bg-slate-50 rounded-2xl">
                                        <span className="text-[11px] text-slate-400 font-medium block">Owner Full Name</span>
                                        <span className="font-bold text-slate-900 mt-0.5 block">{selectedWorkspace.owner?.fullName || "—"}</span>
                                    </div>
                                    <div className="p-3 bg-slate-50 rounded-2xl">
                                        <span className="text-[11px] text-slate-400 font-medium block">Owner Email</span>
                                        <span className="font-bold text-slate-900 mt-0.5 block truncate">{selectedWorkspace.owner?.email || "—"}</span>
                                    </div>
                                    <div className="p-3 bg-slate-50 rounded-2xl">
                                        <span className="text-[11px] text-slate-400 font-medium block">Industry</span>
                                        <span className="font-bold text-slate-900 mt-0.5 block">{selectedWorkspace.industry || "General"}</span>
                                    </div>
                                    <div className="p-3 bg-slate-50 rounded-2xl">
                                        <span className="text-[11px] text-slate-400 font-medium block">Team Size</span>
                                        <span className="font-bold text-slate-900 mt-0.5 block">{selectedWorkspace.teamSize || "1-10"}</span>
                                    </div>
                                    <div className="p-3 bg-slate-50 rounded-2xl">
                                        <span className="text-[11px] text-slate-400 font-medium block">Base Currency</span>
                                        <span className="font-bold text-slate-900 mt-0.5 block">{selectedWorkspace.currency || "USD"}</span>
                                    </div>
                                    <div className="p-3 bg-slate-50 rounded-2xl">
                                        <span className="text-[11px] text-slate-400 font-medium block">Timezone</span>
                                        <span className="font-bold text-slate-900 mt-0.5 block">{selectedWorkspace.timezone || "UTC"}</span>
                                    </div>
                                </div>

                                {/* Tenant Storage & Memory Meter */}
                                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/60 flex flex-col gap-2.5">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-bold text-slate-800">Storage &amp; Memory Usage</span>
                                        <span className="font-mono text-slate-600 font-semibold">
                                            {formatWsBytes(selectedWorkspace.storageUsage?.totalBytesUsed)} / {formatWsBytes(selectedWorkspace.subscription?.storageLimitBytes || selectedWorkspace.storageUsage?.storageLimitBytes || 262144000)}
                                        </span>
                                    </div>
                                    <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-[#1457DC] rounded-full transition-all duration-300"
                                            style={{
                                                width: `${Math.min(100, Math.max(1, ((selectedWorkspace.storageUsage?.totalBytesUsed || 0) / (selectedWorkspace.subscription?.storageLimitBytes || selectedWorkspace.storageUsage?.storageLimitBytes || 262144000)) * 100))}%`
                                            }}
                                        />
                                    </div>
                                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-200/60">
                                        <span>Database Memory: {formatWsBytes(selectedWorkspace.storageUsage?.databaseBytesUsed)}</span>
                                        <span>S3 Files: {formatWsBytes(selectedWorkspace.storageUsage?.s3BytesUsed)}</span>
                                        <span className="font-semibold text-slate-700">
                                            {(( (selectedWorkspace.storageUsage?.totalBytesUsed || 0) / (selectedWorkspace.subscription?.storageLimitBytes || selectedWorkspace.storageUsage?.storageLimitBytes || 262144000)) * 100).toFixed(2)}% used
                                        </span>
                                    </div>
                                </div>

                                {/* Subscription Plan Control */}
                                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div>
                                        <span className="text-[11px] text-slate-400 font-medium block">Subscription Tier</span>
                                        <span className="font-bold text-slate-900 mt-0.5 block">
                                            {selectedWorkspace.subscription?.planName || "Starter Free Plan"}
                                        </span>
                                        <span className="text-[11px] text-slate-500 mt-0.5 block">
                                            Quotas: {selectedWorkspace.subscription?.maxEmployees || 10} staff · {selectedWorkspace.subscription?.maxDevices || 1} devices · {formatWsBytes(selectedWorkspace.subscription?.storageLimitBytes || 262144000)}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                        {(
                                            [
                                                { key: "free", label: "Free ($0)" },
                                                { key: "growth", label: "Growth ($19)" },
                                                { key: "pro", label: "Pro ($49)" },
                                                { key: "enterprise", label: "Scale ($119)" },
                                            ] as const
                                        ).map((tier) => {
                                            const activeKey =
                                                selectedWorkspace.subscription?.plan === "paid"
                                                    ? "pro"
                                                    : selectedWorkspace.subscription?.plan || "free";
                                            const isActive = activeKey === tier.key;
                                            return (
                                                <button
                                                    key={tier.key}
                                                    type="button"
                                                    disabled={actionSubmitting || isActive}
                                                    onClick={() => handlePlanChange(selectedWorkspace, tier.key)}
                                                    className={`px-3 py-1.5 rounded-full font-bold text-[11px] transition-colors cursor-pointer disabled:cursor-default ${
                                                        isActive
                                                            ? "bg-slate-900 text-white"
                                                            : "bg-white hover:bg-blue-50 text-slate-700 border border-slate-200"
                                                    }`}
                                                >
                                                    {tier.label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {(selectedWorkspace.subscription?.isPaid || selectedWorkspace.accessRevoked) && (
                                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col gap-3">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div>
                                                <span className="text-[11px] text-slate-400 font-medium block">
                                                    Paid Plan Billing & Access Enforcement
                                                </span>
                                                <span className="text-xs font-bold text-slate-900">
                                                    {selectedWorkspace.accessRevoked
                                                        ? "Organization Access Revoked (All Data Preserved)"
                                                        : selectedWorkspace.billing?.paymentStatus === "paid"
                                                        ? "Payment Confirmed"
                                                        : "Unpaid Balance — Follow-Up Workflow"}
                                                </span>
                                            </div>
                                            <span
                                                className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                                                    selectedWorkspace.accessRevoked
                                                        ? "bg-rose-100 text-rose-800 border-rose-300"
                                                        : selectedWorkspace.billing?.paymentStatus === "paid"
                                                        ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                                                        : "bg-amber-100 text-amber-800 border-amber-300"
                                                }`}
                                            >
                                                {selectedWorkspace.accessRevoked
                                                    ? "REVOKED"
                                                    : (selectedWorkspace.billing?.paymentStatus || "unpaid").toUpperCase()}
                                            </span>
                                        </div>

                                        {!selectedWorkspace.accessRevoked && selectedWorkspace.billing?.paymentStatus !== "paid" && (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                                                <div className="p-3 rounded-xl bg-white border border-slate-200 flex flex-col justify-between gap-2">
                                                    <div>
                                                        <span className="font-bold text-slate-800 block">Step 1: 1st Follow-Up</span>
                                                        <span className="text-[11px] text-slate-500">
                                                            {selectedWorkspace.billing?.firstFollowUpSentAt
                                                                ? `Sent ${new Date(selectedWorkspace.billing.firstFollowUpSentAt).toLocaleString()}`
                                                                : "Send initial payment reminder email"}
                                                        </span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        disabled={actionSubmitting || !selectedWorkspace.billing?.canSendFirstFollowUp}
                                                        onClick={() => handleSendFollowUp(selectedWorkspace, 1)}
                                                        className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-[11px] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                                                    >
                                                        {selectedWorkspace.billing?.firstFollowUpSentAt
                                                            ? "1st Follow-Up Sent"
                                                            : "Send 1st Follow-Up Email"}
                                                    </button>
                                                </div>

                                                <div className="p-3 rounded-xl bg-white border border-slate-200 flex flex-col justify-between gap-2">
                                                    <div>
                                                        <span className="font-bold text-slate-800 block">Step 2: 2nd Follow-Up (Day 3)</span>
                                                        <span className="text-[11px] text-slate-500">
                                                            {selectedWorkspace.billing?.secondFollowUpSentAt
                                                                ? `Sent ${new Date(selectedWorkspace.billing.secondFollowUpSentAt).toLocaleString()}`
                                                                : !selectedWorkspace.billing?.firstFollowUpSentAt
                                                                ? "Send 1st follow-up first"
                                                                : selectedWorkspace.billing?.canSendSecondFollowUp
                                                                ? "Day 3 window reached — ready to send"
                                                                : formatFollowUpWait(selectedWorkspace.billing?.msUntilSecondFollowUp)}
                                                        </span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        disabled={actionSubmitting || !selectedWorkspace.billing?.canSendSecondFollowUp}
                                                        onClick={() => handleSendFollowUp(selectedWorkspace, 2)}
                                                        className="px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-bold text-[11px] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                                                    >
                                                        {selectedWorkspace.billing?.secondFollowUpSentAt
                                                            ? "2nd Follow-Up Sent"
                                                            : "Send 2nd Follow-Up Email"}
                                                    </button>
                                                </div>
                                            </div>
                                        )}

                                        {!selectedWorkspace.accessRevoked && selectedWorkspace.billing?.paymentStatus !== "paid" && (
                                            <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200 flex flex-col gap-2">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-xs font-bold text-rose-900">
                                                        Step 3: Revoke Organization Access
                                                    </span>
                                                    <span className="text-[10px] font-semibold text-rose-700">
                                                        Non-destructive — zero data deleted
                                                    </span>
                                                </div>
                                                <input
                                                    type="text"
                                                    value={revokeReason}
                                                    onChange={(e) => setRevokeReason(e.target.value)}
                                                    placeholder="Optional suspension note shown to the organization..."
                                                    className="w-full px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-400/30"
                                                />
                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                    <button
                                                        type="button"
                                                        disabled={actionSubmitting || !selectedWorkspace.billing?.canRevokeAccess}
                                                        onClick={() => handleRevokeAccess(selectedWorkspace)}
                                                        className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                                                    >
                                                        {selectedWorkspace.billing?.canRevokeAccess
                                                            ? "Revoke User Access"
                                                            : "Revoke Unlocks After 2nd Follow-Up"}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={actionSubmitting}
                                                        onClick={() => handleRestoreAccess(selectedWorkspace, true)}
                                                        className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition-colors cursor-pointer disabled:opacity-50"
                                                    >
                                                        Mark Paid
                                                    </button>
                                                </div>
                                            </div>
                                        )}

                                        {selectedWorkspace.accessRevoked && (
                                            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex flex-col gap-2">
                                                <span className="text-xs font-bold text-rose-900">
                                                    All users in this organization are currently blocked from signing in or calling APIs.
                                                </span>
                                                {selectedWorkspace.accessRevokedReason && (
                                                    <span className="text-[11px] text-rose-800 font-mono bg-white/80 rounded-lg px-2.5 py-1.5 border border-rose-200">
                                                        {selectedWorkspace.accessRevokedReason}
                                                    </span>
                                                )}
                                                <div className="flex justify-end">
                                                    <button
                                                        type="button"
                                                        disabled={actionSubmitting}
                                                        onClick={() => handleRestoreAccess(selectedWorkspace, true)}
                                                        className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
                                                    >
                                                        Mark Paid & Restore Access
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {selectedWorkspace.rejectionReason && (
                                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 text-xs">
                                        <span className="font-bold block">Previous Rejection Reason:</span>
                                        <span>{selectedWorkspace.rejectionReason}</span>
                                    </div>
                                )}

                                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                                    {selectedWorkspace.verificationStatus === "pending" && (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => handleApprove(selectedWorkspace)}
                                                className="px-5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
                                            >
                                                Approve Workspace
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setReviewAction("reject")}
                                                className="px-5 py-2 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs"
                                            >
                                                Reject Workspace
                                            </button>
                                        </>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => setSelectedWorkspace(null)}
                                        className="px-4 py-2 rounded-full bg-slate-100 text-slate-700 font-semibold text-xs hover:bg-slate-200"
                                    >
                                        Close
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ================================================================= */}
            {/* FEEDBACK UPDATE & REPLY MODAL */}
            {/* ================================================================= */}
            {selectedFeedback && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in">
                    <div className="bg-white rounded-[28px] max-w-lg w-full p-6 shadow-2xl border border-slate-100 flex flex-col gap-4 animate-in zoom-in-95 max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                            <div>
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                                    selectedFeedback.type === "bug"
                                        ? "bg-rose-100 text-rose-800"
                                        : selectedFeedback.type === "suggestion"
                                        ? "bg-purple-100 text-purple-800"
                                        : "bg-blue-100 text-blue-800"
                                }`}>
                                    {selectedFeedback.type}
                                </span>
                                <h3 className="text-base font-bold text-slate-900 mt-1">
                                    Update Feedback Status &amp; Reply
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedFeedback(null)}
                                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 text-xs font-bold flex items-center justify-center cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 text-xs text-slate-700">
                            <span className="font-bold text-slate-900 block">{selectedFeedback.title}</span>
                            <span className="text-slate-500 text-[11px] block mt-0.5">
                                Submitted by {selectedFeedback.userName} ({selectedFeedback.userEmail}) • {selectedFeedback.workspaceName}
                            </span>
                        </div>

                        <form onSubmit={handleUpdateFeedbackSubmit} className="flex flex-col gap-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                                    Feedback Status
                                </label>
                                <select
                                    value={fbNewStatus}
                                    onChange={(e) => setFbNewStatus(e.target.value as any)}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20"
                                >
                                    <option value="pending">Pending</option>
                                    <option value="in_review">In Review (Investigating)</option>
                                    <option value="resolved">Resolved (Fix Deployed)</option>
                                    <option value="dismissed">Dismissed (Not Applicable / Duplicate)</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                                    Admin Response / Resolution Note (Visible to User)
                                </label>
                                <textarea
                                    rows={3}
                                    value={fbAdminNotes}
                                    onChange={(e) => setFbAdminNotes(e.target.value)}
                                    placeholder="e.g. This issue has been investigated and fixed in the latest attendance engine build."
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setSelectedFeedback(null)}
                                    className="px-4 py-2 rounded-full text-xs font-semibold text-slate-600 hover:bg-slate-100"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={updatingFeedback}
                                    className="px-5 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs disabled:opacity-50"
                                >
                                    {updatingFeedback ? "Updating…" : "Save Feedback Update"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ================================================================= */}
            {/* LIGHTBOX MODAL FOR SCREENSHOTS */}
            {/* ================================================================= */}
            {previewImage && (
                <div
                    onClick={() => setPreviewImage(null)}
                    className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="relative max-w-4xl max-h-[90vh] bg-white rounded-3xl p-2 shadow-2xl overflow-hidden flex flex-col items-center"
                    >
                        <button
                            type="button"
                            onClick={() => setPreviewImage(null)}
                            className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-slate-900/70 hover:bg-slate-900 text-white flex items-center justify-center text-xs font-bold cursor-pointer transition-colors"
                        >
                            ✕
                        </button>
                        <img
                            src={previewImage}
                            alt="Screenshot inspection view"
                            className="max-h-[85vh] w-auto object-contain rounded-2xl"
                        />
                    </div>
                </div>
            )}
        </div>
    );
}
