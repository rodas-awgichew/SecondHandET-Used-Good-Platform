"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, Suspense } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { VerifyPaymentResponse } from "@/types";

function PaymentResult() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const txRef = searchParams.get("tx_ref");
  const [result, setResult] = useState<VerifyPaymentResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!txRef) return;

    let cancelled = false;
    api.post<VerifyPaymentResponse>("/payments/verify", { tx_ref: txRef })
      .then((response) => {
        if (!cancelled) setResult(response);
      })
      .catch((verificationError) => {
        if (!cancelled) {
          setError(verificationError instanceof Error ? verificationError.message : "Payment verification failed.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [txRef]);

  useEffect(() => {
    if (result?.status !== "success") return;
    const timer = window.setTimeout(() => router.push("/"), 5000);
    return () => window.clearTimeout(timer);
  }, [result, router]);

  if (!txRef || error) {
    return (
      <div className="mx-auto max-w-lg py-20 text-center space-y-4">
        <AlertCircle size={42} className="mx-auto text-red-500" />
        <h1 className="text-2xl font-black text-neutral-900">Payment verification failed</h1>
        <p className="text-sm font-medium text-neutral-600">{error ?? "The payment reference is missing."}</p>
        <Link href="/dashboard/my-listings" className="inline-flex rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground">
          Back to My Listings
        </Link>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="mx-auto max-w-lg py-20 text-center space-y-4">
        <Loader2 size={42} className="mx-auto animate-spin text-primary" />
        <h1 className="text-2xl font-black text-neutral-900">Verifying your payment</h1>
        <p className="text-sm font-medium text-neutral-600">We are confirming the transaction with Chapa.</p>
      </div>
    );
  }

  if (result.status !== "success") {
    return (
      <div className="mx-auto max-w-lg py-20 text-center space-y-4">
        <AlertCircle size={42} className="mx-auto text-amber-500" />
        <h1 className="text-2xl font-black text-neutral-900">Payment was not completed</h1>
        <p className="text-sm font-medium text-neutral-600">Your listing is saved, but it is not visible until payment succeeds.</p>
        <Link href="/dashboard/my-listings" className="inline-flex rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground">
          Return to My Listings
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg py-20 text-center space-y-4">
      <CheckCircle2 size={48} className="mx-auto text-emerald-600" />
      <h1 className="text-2xl font-black text-neutral-900">Payment confirmed</h1>
      <p className="text-sm font-medium text-neutral-600">Your listing is now active and visible in the marketplace.</p>
      <p className="text-xs text-neutral-500">Returning to listings in a few seconds...</p>
      <Link href="/" className="inline-flex rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground">
        Browse Listings
      </Link>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-sm font-medium text-neutral-600">Loading payment...</div>}>
      <PaymentResult />
    </Suspense>
  );
}
