"use client";

import { useCallback, useEffect, useState } from "react";
import {
    superAdminApi,
    ContactInquiryItem,
    ContactInquiryStats,
} from "@/lib/api";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";

interface ContactsModuleProps {
    onStatsChange?: (stats: ContactInquiryStats) => void;
    onNotify?: (type: "success" | "error", msg: string) => void;
}

const STATUS_BADGE: Record<ContactInquiryItem["status"], string> = {
    new: "bg-amber-50 text-amber-800 border-amber-200",
    in_progress: "bg-blue-50 text-blue-800 border-blue-200",
    resolved: "bg-emerald-50 text-emerald-800 border-emerald-200",
    archived: "bg-slate-100 text-slate-600 border-slate-200",
};

const STATUS_LABEL: Record<ContactInquiryItem["status"], string> = {
    new: "New",
    in_progress: "In Progress",
    resolved: "Resolved",
    archived: "Archived",
};

export function ContactsModule({ onStatsChange, onNotify }: ContactsModuleProps) {
    const [contacts, setContacts] = useState<ContactInquiryItem[]>([]);
    const [stats, setStats] = useState<ContactInquiryStats>({
        totalAll: 0,
        newCount: 0,
        inProgress: 0,
        resolved: 0,
        archived: 0,
    });
    const [statusFilter, setStatusFilter] = useState<string>("all");
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState(true);

    // Edit modal state
    const [editingContact, setEditingContact] = useState<ContactInquiryItem | null>(null);
    const [nextStatus, setNextStatus] = useState<ContactInquiryItem["status"]>("in_progress");
    const [notesInput, setNotesInput] = useState("");
    const [saving, setSaving] = useState(false);

    const debouncedSearch = useDebouncedValue(search, 300);

    const loadContacts = useCallback(async () => {
        setLoading(true);
        try {
            const res = await superAdminApi.getContacts({
                status: statusFilter,
                search: debouncedSearch,
                page,
                limit: 20,
            });
            setContacts(res.contacts || []);
            setTotalPages(res.totalPages || 1);
            if (res.stats) {
                setStats(res.stats);
                onStatsChange?.(res.stats);
            }
        } catch (err: any) {
            onNotify?.("error", err?.message || "Failed to load contact inquiries");
        } finally {
            setLoading(false);
        }
    }, [statusFilter, debouncedSearch, page, onStatsChange, onNotify]);

    useEffect(() => {
        void loadContacts();
    }, [loadContacts]);

    const openEditModal = (item: ContactInquiryItem) => {
        setEditingContact(item);
        setNextStatus(item.status);
        setNotesInput(item.adminNotes || "");
    };

    const handleSaveUpdate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingContact || saving) return;
        setSaving(true);
        try {
            await superAdminApi.updateContact(editingContact._id || editingContact.id, {
                status: nextStatus,
                adminNotes: notesInput,
            });
            onNotify?.("success", `Updated inquiry from ${editingContact.name}`);
            setEditingContact(null);
            await loadContacts();
        } catch (err: any) {
            onNotify?.("error", err?.message || "Failed to update inquiry");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="p-6 sm:p-8 flex flex-col gap-6">
            {/* Summary cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-3xl p-5 border border-slate-200/60 shadow-card-sm">
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                        Total Inquiries
                    </p>
                    <p className="text-2xl font-extrabold text-slate-900 mt-1">{stats.totalAll}</p>
                </div>
                <div className="bg-white rounded-3xl p-5 border border-slate-200/60 shadow-card-sm">
                    <p className="text-[11px] font-bold text-amber-600 uppercase tracking-wider">
                        New
                    </p>
                    <p className="text-2xl font-extrabold text-slate-900 mt-1">{stats.newCount}</p>
                </div>
                <div className="bg-white rounded-3xl p-5 border border-slate-200/60 shadow-card-sm">
                    <p className="text-[11px] font-bold text-blue-600 uppercase tracking-wider">
                        In Progress
                    </p>
                    <p className="text-2xl font-extrabold text-slate-900 mt-1">{stats.inProgress}</p>
                </div>
                <div className="bg-white rounded-3xl p-5 border border-slate-200/60 shadow-card-sm">
                    <p className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">
                        Resolved
                    </p>
                    <p className="text-2xl font-extrabold text-slate-900 mt-1">{stats.resolved}</p>
                </div>
            </div>

            {/* Filters & list */}
            <div className="bg-white rounded-[28px] p-6 shadow-card-sm border border-slate-200/60 flex flex-col gap-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-2">
                        {[
                            { key: "all", label: "All" },
                            { key: "new", label: "New" },
                            { key: "in_progress", label: "In Progress" },
                            { key: "resolved", label: "Resolved" },
                            { key: "archived", label: "Archived" },
                        ].map((tab) => (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => {
                                    setStatusFilter(tab.key);
                                    setPage(1);
                                }}
                                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                                    statusFilter === tab.key
                                        ? "bg-slate-900 text-white"
                                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    <div className="flex items-center gap-2">
                        <input
                            type="search"
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value);
                                setPage(1);
                            }}
                            placeholder="Search name, email, company, topic..."
                            className="w-full md:w-72 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20"
                        />
                        <button
                            type="button"
                            onClick={() => void loadContacts()}
                            className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer shrink-0"
                        >
                            Refresh
                        </button>
                    </div>
                </div>

                {loading ? (
                    <div className="space-y-3 animate-pulse">
                        {Array.from({ length: 4 }).map((_, i) => (
                            <div key={i} className="p-5 rounded-2xl border border-slate-100 space-y-2.5">
                                <div className="h-4 w-48 bg-slate-200 rounded" />
                                <div className="h-3 w-80 bg-slate-100 rounded" />
                                <div className="h-12 w-full bg-slate-100 rounded-xl" />
                            </div>
                        ))}
                    </div>
                ) : contacts.length === 0 ? (
                    <div className="py-12 text-center text-sm text-slate-400">
                        No contact inquiries match the selected filters.
                    </div>
                ) : (
                    <div className="space-y-3">
                        {contacts.map((item) => (
                            <div
                                key={item._id || item.id}
                                className="p-5 rounded-2xl border border-slate-200/80 hover:border-slate-300/80 transition-colors bg-white flex flex-col gap-3"
                            >
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-sm font-bold text-slate-900">
                                                {item.name}
                                            </span>
                                            <a
                                                href={`mailto:${item.email}`}
                                                className="text-xs font-semibold text-blue-600 hover:underline"
                                            >
                                                {item.email}
                                            </a>
                                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                                                {item.topic}
                                            </span>
                                        </div>
                                        <p className="text-xs text-slate-500 mt-1">
                                            Company: <strong className="text-slate-700">{item.company}</strong>
                                            {item.companySize ? ` (${item.companySize})` : ""} •{" "}
                                            <span>{new Date(item.createdAt).toLocaleString()}</span>
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                        <span
                                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                                                STATUS_BADGE[item.status]
                                            }`}
                                        >
                                            {STATUS_LABEL[item.status]}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => openEditModal(item)}
                                            className="px-3 py-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors cursor-pointer"
                                        >
                                            Manage
                                        </button>
                                    </div>
                                </div>

                                <p className="text-xs sm:text-sm text-slate-700 bg-slate-50/80 rounded-xl p-3.5 border border-slate-100 whitespace-pre-wrap leading-relaxed">
                                    {item.message}
                                </p>

                                {item.adminNotes && (
                                    <p className="text-xs text-slate-500 border-l-2 border-blue-400 pl-3">
                                        <strong className="text-slate-700">Admin Notes:</strong> {item.adminNotes}
                                    </p>
                                )}
                            </div>
                        ))}
                    </div>
                )}

                {totalPages > 1 && (
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500">
                        <span>
                            Page {page} of {totalPages}
                        </span>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                disabled={page <= 1}
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                className="px-3 py-1.5 rounded-full border border-slate-200 disabled:opacity-40 cursor-pointer"
                            >
                                Previous
                            </button>
                            <button
                                type="button"
                                disabled={page >= totalPages}
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                className="px-3 py-1.5 rounded-full border border-slate-200 disabled:opacity-40 cursor-pointer"
                            >
                                Next
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Manage modal */}
            {editingContact && (
                <div
                    key={editingContact._id || editingContact.id}
                    className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
                >
                    <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                                    {editingContact.topic}
                                </span>
                                <h3 className="text-base font-bold text-slate-900 mt-0.5">
                                    Inquiry from {editingContact.name}
                                </h3>
                                <p className="text-xs text-slate-500">
                                    {editingContact.email} • {editingContact.company}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setEditingContact(null)}
                                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold flex items-center justify-center cursor-pointer"
                                aria-label="Close modal"
                            >
                                X
                            </button>
                        </div>

                        <form onSubmit={handleSaveUpdate} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                                    Status
                                </label>
                                <select
                                    value={nextStatus}
                                    onChange={(e) =>
                                        setNextStatus(e.target.value as ContactInquiryItem["status"])
                                    }
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20"
                                >
                                    <option value="new">New</option>
                                    <option value="in_progress">In Progress</option>
                                    <option value="resolved">Resolved</option>
                                    <option value="archived">Archived</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                                    Internal Notes
                                </label>
                                <textarea
                                    rows={3}
                                    value={notesInput}
                                    onChange={(e) => setNotesInput(e.target.value)}
                                    placeholder="Add follow-up notes or resolution summary..."
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setEditingContact(null)}
                                    className="px-4 py-2 rounded-full text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="px-5 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                                >
                                    {saving ? "Saving..." : "Save Changes"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
