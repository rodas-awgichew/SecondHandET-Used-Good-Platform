"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { useVerifyPayment } from "@/hooks/usePayments";
import { useRetryPayment } from "@/hooks/useListings";

function PaymentSuccessContent() {
  const searchParams = useSearchParams();
  // Chapa deployments use both spellings in return URLs; accept either.
  const txRef = searchParams?.get("tx_ref") ?? searchParams?.get("trx_ref");
  const verifyPayment = useVerifyPayment();
  const retryPayment = useRetryPayment();
  const hasVerifiedRef = useRef(false);
  const [attempts, setAttempts] = useState(0);

  useEffect(() => {
    if (txRef && !hasVerifiedRef.current) {
      hasVerifiedRef.current = true;
      verifyPayment.mutate(txRef);
    }
    // Only ever run once per tx_ref, on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [txRef]);

  useEffect(() => {
    if (!txRef || verifyPayment.data?.status !== "pending" || attempts >= 3) return;
    // Chapa can redirect before its verify endpoint reflects a completed
    // payment. Retry a few times rather than leaving the user stuck.
    const timer = setTimeout(() => {
      setAttempts((value) => value + 1);
      verifyPayment.mutate(txRef);
    }, 3000);
    return () => clearTimeout(timer);
  }, [attempts, txRef, verifyPayment.data?.status]);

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

  if (verifyPayment.isPending || verifyPayment.isIdle) {
    return (
      <div className="text-center space-y-3">
        <Loader2 size={32} className="mx-auto animate-spin text-neutral-400" />
        <p className="text-sm font-bold text-neutral-900">Confirming your payment…</p>
        <p className="text-xs text-neutral-600">This only takes a moment.</p>
      </div>
    );
  }

  if (verifyPayment.isError) {
    return (
      <div className="text-center space-y-3">
        <XCircle size={40} className="mx-auto text-red-500" />
        <p className="text-sm font-bold text-neutral-900">Couldn&apos;t confirm this payment.</p>
        <p className="text-xs text-neutral-600 max-w-xs mx-auto">
          {(verifyPayment.error as Error).message || "Something went wrong reaching the payment provider."}
        </p>
        <Link href="/dashboard/my-listings/" className="text-sm font-semibold text-primary hover:underline">
          Go to My Listings
        </Link>
      </div>
    );
  }

  if (!verifyPayment.isSuccess || !verifyPayment.data) {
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

  const result = verifyPayment.data;

  if (result.status === "success") {
    return (
      <div className="text-center space-y-4">
        <CheckCircle2 size={40} className="mx-auto text-emerald-500" />
        <div>
          <p className="text-sm font-bold text-neutral-900">Payment confirmed!</p>
          <p className="text-xs text-neutral-600 mt-1">Your listing is now live.</p>
        </div>
        {result.listing_id ? (
          <Link
            href={`/listings/${result.listing_id}`}
            className="inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground"
          >
            View Your Listing
          </Link>
        ) : (
          <Link href="/dashboard/my-listings/" className="text-sm font-semibold text-primary hover:underline">
            Go to My Listings
          </Link>
        )}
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