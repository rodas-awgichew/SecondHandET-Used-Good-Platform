"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { api } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [resetUrl, setResetUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setLoading(true); setError("");
    try { const result = await api.post<{ message: string; reset_url?: string }>("/auth/forgot-password", { email }); setMessage(result.message); setResetUrl(result.reset_url ?? null); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not request a reset link"); }
    finally { setLoading(false); }
  }
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <Link
        href="/login"
        className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 transition-colors hover:text-primary mb-6"
      >
        <ArrowLeft size={14} /> Back to log in
      </Link>
      <h1 className="text-2xl font-semibold text-neutral-900">Password reset</h1>
      <p className="mt-3 text-sm text-neutral-600">Enter your account email and we&apos;ll send a secure reset link.</p>
      <form onSubmit={submit} className="mt-6 space-y-3"><input required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" className="w-full rounded-xl border px-3 py-2.5" /><button disabled={loading} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-50">{loading ? "Sending…" : "Send reset link"}</button></form>
      {message && <p className="mt-4 text-sm text-emerald-700">{message}</p>}
      {resetUrl && <Link className="mt-3 block text-sm font-semibold text-primary underline" href={resetUrl}>Open development reset link</Link>}
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
    </main>
  );
}
