"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { useRetryPayment } from "@/hooks/useListings";
import { api } from "@/lib/api";
import { VerifyPaymentResponse } from "@/types";

function PaymentSuccessContent() {
  const searchParams = useSearchParams();
  // Chapa deployments use both spellings in return URLs; accept either.
  const txRef = searchParams?.get("tx_ref") ?? searchParams?.get("trx_ref");
  const retryPayment = useRetryPayment();
  const hasVerifiedRef = useRef(false);
  const [attempts, setAttempts] = useState(0);
  const [result, setResult] = useState<VerifyPaymentResponse | null>(null);
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  useEffect(() => {
    if (result?.status === "success" && result.listing_id) {
      window.location.replace(`/listings/${result.listing_id}`);
    }
  }, [result]);

  const verifyAgain = async () => {
    if (!txRef || attempts >= 3 || isVerifying) return;
    setAttempts((value) => value + 1);
    setIsVerifying(true);
    setVerificationError(null);
    try {
      const response = await api.post<VerifyPaymentResponse>("/payments/verify", { tx_ref: txRef });
      setResult(response);
    } catch (error) {
      setVerificationError(error instanceof Error ? error.message : "Could not confirm payment.");
    } finally {
      setIsVerifying(false);
    }
  };

  useEffect(() => {
    if (txRef && !hasVerifiedRef.current) {
      hasVerifiedRef.current = true;
      void verifyAgain();
    }
    // Only ever run once per tx_ref, on mount.
  }, [txRef]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!txRef || result?.status !== "pending" || attempts >= 3) return;
    // Chapa can redirect before its verify endpoint reflects a completed
    // payment. Retry a few times rather than leaving the user stuck.
    const timer = setTimeout(() => {
      setAttempts((value) => value + 1);
      void verifyAgain();
    }, 3000);
    return () => clearTimeout(timer);
  }, [attempts, txRef, result?.status]); 

  const handleRetry = (listingId: string) => {
    retryPayment.mutate(listingId, {
      onSuccess: (data) => {
        // Full-page navigation — Chapa's checkout is a different origin.
        window.location.href = data.checkout_url;
      },
    });
  };

  if (!txRef) {
    return (
      <div className="text-center space-y-3">
        <XCircle size={40} className="mx-auto text-red-500" />
        <p className="text-sm font-bold text-neutral-900">Missing payment reference.</p>
        <p className="text-xs text-neutral-600">This page is only meant to be reached via a Chapa redirect.</p>
        <Link href="/dashboard/my-listings/" className="text-sm font-semibold text-primary hover:underline">
          Go to My Listings
        </Link>
      </div>
    );
  }

  // The response is authoritative once it exists. 
  if (!result && !verificationError && (isVerifying || attempts === 0)) {
    return (
      <div className="text-center space-y-3">
        <Loader2 size={32} className="mx-auto animate-spin text-neutral-400" />
        <p className="text-sm font-bold text-neutral-900">Confirming your payment…</p>
        <p className="text-xs text-neutral-600">This only takes a moment.</p>
      </div>
    );
  }

  if (verificationError) {
    return (
      <div className="text-center space-y-3">
        <XCircle size={40} className="mx-auto text-red-500" />
        <p className="text-sm font-bold text-neutral-900">Couldn&apos;t confirm this payment.</p>
        <p className="text-xs text-neutral-600 max-w-xs mx-auto">
          {verificationError}
        </p>
        {attempts < 3 && (
          <button
            type="button"
            onClick={verifyAgain}
            disabled={isVerifying}
            className="inline-flex items-center rounded-2xl bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground disabled:opacity-50"
          >
            {isVerifying ? "Checking…" : "Check Again"}
          </button>
        )}
        <Link href="/dashboard/my-listings/" className="text-sm font-semibold text-primary hover:underline">
          Go to My Listings
        </Link>
      </div>
    );
  }

  if (!result) {
    // Shouldn't happen — isPending/isIdle/isError above should cover every
    // other state — but if the mutation lands in a state we didn't expect,
    // fail loud with a retry path instead of silently rendering nothing.
    return (
      <div className="text-center space-y-3">
        <XCircle size={40} className="mx-auto text-red-500" />
        <p className="text-sm font-bold text-neutral-900">Couldn&apos;t confirm this payment.</p>
        <Link href="/dashboard/my-listings/" className="text-sm font-semibold text-primary hover:underline">
          Go to My Listings
        </Link>
      </div>
    );
  }

  if (result.status === "success") {
    return (
      <div className="text-center space-y-4">
        <CheckCircle2 size={40} className="mx-auto text-emerald-500" />
        <div>
          <p className="text-sm font-bold text-neutral-900">Payment confirmed!</p>
          <p className="text-xs text-neutral-600 mt-1">Opening your listing…</p>
        </div>
      </div>
    );
  }

  // status is 'pending' or 'failed'
  return (
    <div className="text-center space-y-4">
      <XCircle size={40} className="mx-auto text-red-500" />
      <div>
        <p className="text-sm font-bold text-neutral-900">
          {result?.status === "pending" ? "Payment still processing" : "Payment didn't go through"}
        </p>
        <p className="text-xs text-neutral-600 mt-1 max-w-xs mx-auto">
          {result?.status === "pending"
            ? "Chapa hasn't confirmed this yet — check My Listings in a moment, or retry below."
            : "You can try again without redoing the whole listing."}
        </p>
      </div>
      {result?.listing_id && (
        <button
          onClick={() => handleRetry(result.listing_id!)}
          disabled={retryPayment.isPending}
          className="inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground disabled:opacity-50"
        >
          {retryPayment.isPending ? "Redirecting…" : "Retry Payment"}
        </button>
      )}
      {retryPayment.isError && (
        <p className="text-[11px] font-semibold text-red-600">
          {(retryPayment.error as Error).message || "Couldn't restart payment — try again."}
        </p>
      )}
      <div>
        <Link href="/dashboard/my-listings/" className="text-xs font-semibold text-neutral-600 hover:text-primary">
          Go to My Listings
        </Link>
      </div>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <Suspense
        fallback={
          <div className="text-center">
            <Loader2 size={32} className="mx-auto animate-spin text-neutral-400" />
          </div>
        }
      >
        <PaymentSuccessContent />
      </Suspense>
    </div>
  );
}