"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";

// Placeholder: the backend has no password-reset endpoint or email/SMS just demo 
export default function ForgotPasswordPage() {
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <Link
        href="/login"
        className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 transition-colors hover:text-primary mb-6"
      >
        <ArrowLeft size={14} /> Back to log in
      </Link>
      <h1 className="text-2xl font-semibold text-neutral-900">Password reset</h1>
      <p className="mt-3 text-sm text-neutral-600">
        Password reset isn&apos;t available yet. If you&apos;re locked out of your account, reach out to support directly for now.
      </p>
    </main>
  );
}