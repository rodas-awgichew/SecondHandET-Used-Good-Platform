"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useMyListings, useUpdateListing, useDeleteListing, useRetryPayment } from "@/hooks/useListings";
import { useMe } from "@/hooks/useAuth";
import { 
  Plus, 
  Search, 
  CheckCircle2, 
  ExternalLink,
  Trash2,
  PackageCheck,
  AlertCircle,
  ArrowLeft
} from "lucide-react";

export default function MyListingsPage() {
  const { data: me, isLoading: isLoadingMe } = useMe();
  const { data: listings = [], isLoading: isLoadingListings } = useMyListings();
  const updateListing = useUpdateListing();
  const deleteListing = useDeleteListing();
  const retryPayment = useRetryPayment();

  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "sold">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);

  const handleMarkAsSold = (id: string) => {
    setPendingId(id);
    updateListing.mutate({ id, status: "sold" }, { onSettled: () => setPendingId(null) });
  };

  const handleDeleteListing = (id: string) => {
    if (!window.confirm("Delete this listing? This can't be undone.")) return;
    setPendingId(id);
    deleteListing.mutate(id, { onSettled: () => setPendingId(null) });
  };

  const handleRetryPayment = (id: string) => {
    setPendingId(id);
    retryPayment.mutate(id, {
      onSuccess: (payment) => {
        window.location.href = payment.checkout_url;
      },
      onSettled: () => setPendingId(null),
    });
  };

  // Filter listings based on status tab & search query
  const filteredListings = listings.filter((item) => {
    const matchesStatus = statusFilter === "all" || item.status === statusFilter;
    const matchesQuery = searchQuery === "" || item.title.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesQuery;
  });

  if (isLoadingMe) {
    return <div className="py-20 text-center text-sm font-medium text-neutral-600">Loading…</div>;
  }

  if (!me) {
    return (
      <div className="py-20 text-center space-y-3 max-w-6xl mx-auto">
        <p className="text-sm font-bold text-neutral-900">Log in to manage your listings.</p>
        <Link href="/login" className="text-sm font-semibold text-primary hover:underline">
          Log in
        </Link>
      </div>
    );
  }

  return (
    <div className="py-8 space-y-8 max-w-6xl mx-auto">
        <div className="space-y-2">
        <Link
          href="/dashboard/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 transition-colors hover:text-primary mb-2"
        >
          <ArrowLeft size={14} /> Back to Dashboard
        </Link></div>
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-neutral-900 tracking-tight">
            My Listings
          </h1>
          <p className="text-xs font-medium text-neutral-600 mt-1">
            Manage, edit, or update status for items you are selling.
          </p>
        </div>

        <Link
          href="/listings/new"
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3 text-xs font-bold text-primary-foreground shadow-sm transition-all hover:bg-primary-600 shrink-0"
        >
          <Plus size={16} /> Create New Listing
        </Link>
      </div>

      {/* Control Bar: Status Tabs & Search Input */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-neutral-100 bg-surface p-4 shadow-sm">
        
        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1.5 bg-neutral-100/70 p-1 rounded-xl">
          <button
            onClick={() => setStatusFilter("all")}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
              statusFilter === "all" 
                ? "bg-surface text-neutral-900 shadow-xs" 
                : "text-neutral-600 hover:text-neutral-900"
            }`}
          >
            All ({listings.length})
          </button>
          <button
            onClick={() => setStatusFilter("active")}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
              statusFilter === "active" 
                ? "bg-surface text-neutral-900 shadow-xs" 
                : "text-neutral-600 hover:text-neutral-900"
            }`}
          >
            Active ({listings.filter((i) => i.status === "active").length})
          </button>
          <button
            onClick={() => setStatusFilter("sold")}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
              statusFilter === "sold" 
                ? "bg-surface text-neutral-900 shadow-xs" 
                : "text-neutral-600 hover:text-neutral-900"
            }`}
          >
            Sold ({listings.filter((i) => i.status === "sold").length})
          </button>
        </div>

        {/* Search Field */}
        <div className="relative sm:w-64">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-600" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search my items..."
            className="w-full rounded-xl border border-neutral-200 bg-neutral-50 pl-9 pr-3 py-2 text-xs font-medium text-neutral-900 placeholder:text-neutral-600 focus:outline-none focus:border-primary"
          />
        </div>

      </div>

      {/* Listings Table / Card List */}
      {isLoadingListings ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-[2rem] bg-neutral-50 border border-neutral-100" />
          ))}
        </div>
      ) : filteredListings.length > 0 ? (
        <div className="rounded-[2rem] border border-neutral-100 bg-surface shadow-sm overflow-hidden">
          <div className="divide-y divide-neutral-100">
            {filteredListings.map((item) => {
              const isPending = pendingId === item.id;
              return (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between p-5 gap-4 hover:bg-neutral-50/50 transition-colors"
                >
                  {/* Thumbnail & Basic Info */}
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="relative h-16 w-16 shrink-0 rounded-2xl bg-neutral-100 border border-neutral-100 overflow-hidden">
                      {item.cover_image_url ? (
                        <Image
                          src={item.cover_image_url}
                          alt={item.title}
                          fill
                          sizes="64px"
                          className="object-cover"
                        />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center text-neutral-600">
                          <PackageCheck size={20} />
                        </div>
                      )}
                    </div>

                    <div className="space-y-1 min-w-0">
                      <h3 className="text-sm font-bold text-neutral-900 truncate">
                        {item.title}
                      </h3>

                      <p className="text-xs font-extrabold text-primary">
                        {item.price.toLocaleString()} ETB
                      </p>
                      <p className={`text-[10px] font-bold uppercase tracking-wide ${item.payment_status === "paid" ? "text-emerald-600" : "text-amber-600"}`}>
                        Payment: {item.payment_status ?? "pending"}
                      </p>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="flex items-center justify-end gap-2 border-t sm:border-t-0 pt-3 sm:pt-0 border-neutral-100">
                    {item.payment_status !== "paid" && (
                      <button
                        onClick={() => handleRetryPayment(item.id)}
                        disabled={isPending}
                        className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700 hover:bg-amber-100 transition-colors disabled:opacity-50"
                      >
                        {isPending && retryPayment.isPending ? "Starting…" : "Retry Payment"}
                      </button>
                    )}
                    {item.status !== "sold" && item.payment_status === "paid" && (
                      <button
                        onClick={() => handleMarkAsSold(item.id)}
                        disabled={isPending}
                        className="inline-flex items-center gap-1 rounded-xl border border-neutral-200 bg-surface px-3 py-1.5 text-xs font-bold text-neutral-700 hover:bg-neutral-50 transition-colors disabled:opacity-50"
                        title="Mark as Sold"
                      >
                        <CheckCircle2 size={14} className="text-emerald-600" />
                        <span className="hidden lg:inline">{isPending ? "Updating…" : "Mark Sold"}</span>
                      </button>
                    )}

                    {item.payment_status === "paid" && (
                      <Link
                        href={`/listings/${item.id}`}
                        className="p-2 rounded-xl border border-neutral-200 bg-surface text-neutral-600 hover:text-primary hover:border-neutral-300 transition-colors"
                        title="View Public Listing"
                      >
                        <ExternalLink size={15} />
                      </Link>
                    )}

                    <button
                      onClick={() => handleDeleteListing(item.id)}
                      disabled={isPending}
                      className="p-2 rounded-xl border border-neutral-200 bg-surface text-neutral-600 hover:text-red-600 hover:border-red-200 transition-colors disabled:opacity-50"
                      title="Delete Listing"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>

                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Empty State */
        <div className="rounded-[2rem] border border-neutral-100 bg-surface p-12 text-center space-y-4">
          <AlertCircle size={32} className="mx-auto text-neutral-600" />
          <p className="text-base font-bold text-neutral-900">No listings found</p>
          <p className="text-xs text-neutral-600 max-w-sm mx-auto">
            {listings.length === 0
              ? "You haven't posted anything yet."
              : "Nothing matches your selected filter or search term."}
          </p>
          <Link
            href="/listings/new"
            className="inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground"
          >
            <Plus size={16} /> Create New Item
          </Link>
        </div>
      )}
    </div>
  );
}