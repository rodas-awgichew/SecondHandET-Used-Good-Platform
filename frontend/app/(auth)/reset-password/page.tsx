"use client";

import { FormEvent, Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";

function ResetPasswordContent() {
  const token = useSearchParams().get("token");
  const [password, setPassword] = useState(""); const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState(""); const [error, setError] = useState(""); const [loading, setLoading] = useState(false);
  async function submit(e: FormEvent) { e.preventDefault(); if (password !== confirm) return setError("Passwords do not match"); setLoading(true); setError(""); try { const r = await api.post<{message: string}>("/auth/reset-password", { token, password }); setMessage(r.message); } catch (err) { setError(err instanceof Error ? err.message : "Could not reset password"); } finally { setLoading(false); } }
  if (!token) return <main className="mx-auto max-w-md px-4 py-16"><p>This reset link is invalid.</p><Link className="text-primary" href="/forgot-password">Request a new link</Link></main>;
  return <main className="mx-auto max-w-md px-4 py-16"><h1 className="text-2xl font-bold">Choose a new password</h1><form onSubmit={submit} className="mt-6 space-y-3"><input required minLength={8} type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="New password" className="w-full rounded-xl border p-3" /><input required minLength={8} type="password" value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Confirm password" className="w-full rounded-xl border p-3" /><button disabled={loading} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground">{loading ? "Updating…" : "Reset password"}</button></form>{message && <Link href="/login" className="mt-4 block text-sm font-semibold text-emerald-700">{message} Log in</Link>}{error && <p className="mt-4 text-sm text-red-600">{error}</p>}</main>;
}

export default function ResetPasswordPage() {
  return <Suspense fallback={<main className="p-10 text-center">Loading…</main>}><ResetPasswordContent /></Suspense>;
}
