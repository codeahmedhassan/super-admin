"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { superAdminApi, SuperAdminApiError } from "@/lib/api";

export default function SuperAdminLoginPage() {
    const router = useRouter();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);

    // 2FA state
    const [step, setStep] = useState<"credentials" | "2fa">("credentials");
    const [tempToken, setTempToken] = useState("");
    const [destination, setDestination] = useState("");
    const [code, setCode] = useState(["", "", "", "", "", ""]);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [successMsg, setSuccessMsg] = useState("");
    const [resendCooldown, setResendCooldown] = useState(0);

    // Resend cooldown timer
    useEffect(() => {
        if (resendCooldown <= 0) return;
        const timer = setInterval(() => {
            setResendCooldown((prev) => prev - 1);
        }, 1000);
        return () => clearInterval(timer);
    }, [resendCooldown]);

    // Handle credential submission
    const handleCredentialSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setSuccessMsg("");
        setLoading(true);

        try {
            const res = await superAdminApi.login({ email, password });
            if (res.requires2FA) {
                setTempToken(res.tempToken);
                setDestination(res.destination);
                setStep("2fa");
                setResendCooldown(30);
                setSuccessMsg(`Security verification code sent to ${res.destination}`);
            }
        } catch (err) {
            if (err instanceof SuperAdminApiError) {
                setError(err.message);
            } else {
                setError("Authentication failed. Please verify your credentials and connection.");
            }
        } finally {
            setLoading(false);
        }
    };

    // Handle 2FA verification code input change
    const handleCodeChange = (index: number, val: string) => {
        if (!/^\d*$/.test(val)) return;

        const newCode = [...code];
        newCode[index] = val.slice(-1);
        setCode(newCode);

        // Auto-advance
        if (val && index < 5) {
            const nextInput = document.getElementById(`otp-input-${index + 1}`);
            nextInput?.focus();
        }
    };

    const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Backspace" && !code[index] && index > 0) {
            const prevInput = document.getElementById(`otp-input-${index - 1}`);
            prevInput?.focus();
        }
    };

    const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
        e.preventDefault();
        const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
        if (!pasted) return;

        const newCode = [...code];
        for (let i = 0; i < pasted.length; i++) {
            newCode[i] = pasted[i];
        }
        setCode(newCode);

        const targetIndex = Math.min(pasted.length, 5);
        document.getElementById(`otp-input-${targetIndex}`)?.focus();
    };

    // Submit 2FA
    const handle2FASubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const fullCode = code.join("");
        if (fullCode.length !== 6) {
            setError("Please enter the complete 6-digit authorization code.");
            return;
        }

        setError("");
        setLoading(true);

        try {
            await superAdminApi.verify2FA({ tempToken, code: fullCode });
            if (typeof window !== "undefined") {
                window.location.replace("/");
            } else {
                router.replace("/");
            }
        } catch (err) {
            if (err instanceof SuperAdminApiError) {
                setError(err.message);
            } else {
                setError("Invalid or expired 2FA verification code.");
            }
        } finally {
            setLoading(false);
        }
    };

    // Resend 2FA
    const handleResend = async () => {
        if (resendCooldown > 0) return;
        setError("");
        setLoading(true);

        try {
            const res = await superAdminApi.resend2FA({ tempToken });
            setSuccessMsg(res.message || "A fresh authorization code has been sent.");
            setResendCooldown(45);
        } catch (err) {
            if (err instanceof SuperAdminApiError) {
                setError(err.message);
            } else {
                setError("Failed to resend code.");
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="min-h-screen w-full bg-[#f0f2f5] text-slate-900 flex flex-col items-center justify-center p-4 relative overflow-hidden font-sans">
            {/* Background subtle mesh glow */}
            <div className="absolute top-0 inset-x-0 h-96 bg-gradient-to-b from-blue-100/50 via-slate-100/30 to-transparent pointer-events-none" />
            <div className="absolute -top-24 -left-24 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

            {/* Container */}
            <div className="relative z-10 w-full max-w-md">
                {/* Brand / Header */}
                <div className="flex flex-col items-center mb-8 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-slate-900 text-white shadow-xl flex items-center justify-center mb-4 transition-transform hover:scale-105">
                        <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2.2}
                                d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                            />
                        </svg>
                    </div>

                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase bg-primary/10 border border-primary/20 text-primary mb-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                        CorpiLance Control Plane
                    </div>

                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                        Super Admin Portal
                    </h1>
                    <p className="text-xs text-slate-500 mt-1">
                        Platform governance, workspace verification &amp; feedback review
                    </p>
                </div>

                {/* Authentication Card */}
                <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-slate-200/70 relative">
                    {/* Security Protocol Header */}
                    <div className="flex items-center justify-between pb-4 mb-6 border-b border-slate-100 text-[11px] text-slate-500 font-mono">
                        <span className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                            TLS 1.3 / AES-256
                        </span>
                        <span className="font-semibold text-slate-600">SESSION-BASED AUTH</span>
                    </div>

                    {/* Alert / Errors */}
                    {error && (
                        <div className="mb-5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 flex items-start gap-2.5 animate-in fade-in">
                            <svg className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <span>{error}</span>
                        </div>
                    )}

                    {successMsg && (
                        <div className="mb-5 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-700 flex items-start gap-2.5 animate-in fade-in">
                            <svg className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                            <span>{successMsg}</span>
                        </div>
                    )}

                    {step === "credentials" ? (
                        <form onSubmit={handleCredentialSubmit} className="flex flex-col gap-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                                    Administrator Email
                                </label>
                                <input
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="admin@corpilance.com"
                                    required
                                    autoFocus
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all font-mono"
                                />
                            </div>

                            <div>
                                <div className="flex items-center justify-between mb-1.5">
                                    <label className="text-xs font-bold text-slate-800">
                                        Password
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="text-[11px] font-semibold text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                                    >
                                        {showPassword ? "Hide" : "Show"}
                                    </button>
                                </div>
                                <input
                                    type={showPassword ? "text" : "password"}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="••••••••••••••••"
                                    required
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all font-mono"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full mt-2 py-3 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                            >
                                {loading ? (
                                    <>
                                        <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                                            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
                                            <path d="M22 12a10 10 0 0 1-10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                                        </svg>
                                        <span>Authenticating…</span>
                                    </>
                                ) : (
                                    <>
                                        <span>Proceed to 2FA Verification</span>
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                                        </svg>
                                    </>
                                )}
                            </button>
                        </form>
                    ) : (
                        <form onSubmit={handle2FASubmit} className="flex flex-col gap-5">
                            <div className="text-center">
                                <h3 className="text-sm font-bold text-slate-900">Enter Security Code</h3>
                                <p className="text-xs text-slate-500 mt-1">
                                    We dispatched a 6-digit one-time code to:
                                </p>
                                <p className="text-xs font-mono font-bold text-primary mt-0.5">
                                    {destination}
                                </p>
                            </div>

                            {/* OTP Box inputs */}
                            <div className="flex items-center justify-center gap-2 sm:gap-2.5 my-2">
                                {code.map((digit, idx) => (
                                    <input
                                        key={idx}
                                        id={`otp-input-${idx}`}
                                        type="text"
                                        inputMode="numeric"
                                        maxLength={1}
                                        value={digit}
                                        onChange={(e) => handleCodeChange(idx, e.target.value)}
                                        onKeyDown={(e) => handleKeyDown(idx, e)}
                                        onPaste={handlePaste}
                                        autoFocus={idx === 0}
                                        className="w-11 h-12 text-center text-lg font-bold font-mono bg-slate-50 border border-slate-200 focus:border-primary focus:bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-slate-900"
                                    />
                                ))}
                            </div>

                            <button
                                type="submit"
                                disabled={loading || code.join("").length !== 6}
                                className="w-full py-3 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                            >
                                {loading ? (
                                    <>
                                        <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                                            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
                                            <path d="M22 12a10 10 0 0 1-10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                                        </svg>
                                        <span>Verifying 2FA…</span>
                                    </>
                                ) : (
                                    <span>Verify &amp; Launch Control Plane</span>
                                )}
                            </button>

                            <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setStep("credentials")}
                                    className="font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                                >
                                    ← Back
                                </button>
                                <button
                                    type="button"
                                    onClick={handleResend}
                                    disabled={resendCooldown > 0 || loading}
                                    className="font-semibold text-primary hover:text-blue-700 disabled:opacity-50 transition-colors cursor-pointer"
                                >
                                    {resendCooldown > 0 ? `Resend code (${resendCooldown}s)` : "Resend code"}
                                </button>
                            </div>
                        </form>
                    )}
                </div>

                {/* Footer security badge */}
                <div className="text-center mt-6 text-[11px] text-slate-400 flex flex-col items-center justify-center gap-1.5">
                    <div className="flex items-center gap-2">
                        <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                        <span>Authorized CorpiLance Super Administrators Only</span>
                    </div>
                    <a
                        href={`${process.env.NEXT_PUBLIC_MARKETING_URL || "http://localhost:3001"}/legal`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-slate-500 hover:text-slate-700 hover:underline font-medium"
                    >
                        Legal &amp; Compliance Center
                    </a>
                </div>
            </div>
        </main>
    );
}
