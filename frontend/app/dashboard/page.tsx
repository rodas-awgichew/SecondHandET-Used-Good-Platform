"use client";

import React from "react";
import Link from "next/link";
import { useMyListings } from "@/hooks/useListings";
import { useMe } from "@/hooks/useAuth";
import { 
  Plus, 
  Eye, 
  CheckCircle2, 
  Package, 
  ArrowRight, 
  Search, 
  Clock
} from "lucide-react";

export default function SellerDashboardPage() {
  const { data: me, isLoading: isLoadingMe } = useMe();
  const { data: listings = [], isLoading: isLoadingListings } = useMyListings();

  const normalizedListings = Array.isArray(listings)
    ? listings
    : Array.isArray((listings as { items?: typeof listings })?.items)
      ? (listings as { items: typeof listings }).items
      : [];

  const totalActive = normalizedListings.filter((i) => i.status === "active").length;
  const totalSold = normalizedListings.filter((i) => i.status === "sold").length;
  const totalViews = "—";

  if (isLoadingMe) {
    return <div className="py-20 text-center text-sm font-medium text-neutral-600">Loading…</div>;
  }

  if (!me) {
    return (
      <div className="py-20 text-center space-y-3 max-w-6xl mx-auto">
        <p className="text-sm font-bold text-neutral-900">Log in to see your seller dashboard.</p>
        <Link href="/login" className="text-sm font-semibold text-primary hover:underline">
          Log in
        </Link>
      </div>
    );
  }

  return (
    <div className="py-8 space-y-8 max-w-6xl mx-auto">
      {/* Welcome Header & Post CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-black text-neutral-900 tracking-tight md:text-4xl">
            Good to see you, {me.name.split(" ")[0]}.
          </h1>
          <p className="text-sm font-medium text-neutral-600">
            This is your seller home. Manage your listings and track buyer interest.
          </p>
        </div>

        <Link
          href="/listings/new"
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-3.5 text-sm font-bold text-primary-foreground shadow-sm transition-all hover:bg-primary-600 shrink-0"
        >
          <Plus size={18} /> Post a new item
        </Link>
      </div>

      {/* Metrics Grid (3 Top KPI Cards — "People Saving" was a placeholder with no backend concept yet) */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Metric 1: Active Listings */}
        <div className="rounded-[2rem] border border-neutral-100 bg-surface p-6 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-neutral-600">
            <span>Active Listings</span>
            <Package size={16} className="text-primary" />
          </div>
          <div className="text-3xl font-black text-neutral-900">
            {isLoadingListings ? "—" : totalActive}
          </div>
        </div>

        {/* Metric 2: Total Views */}
        <div className="rounded-[2rem] border border-neutral-100 bg-surface p-6 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-neutral-600">
            <span>Total Views</span>
            <Eye size={16} className="text-primary" />
          </div>
          <div className="text-3xl font-black text-neutral-900">
            {totalViews}
          </div>
        </div>

        {/* Metric 3: Sold Items */}
        <div className="rounded-[2rem] border border-neutral-100 bg-surface p-6 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-neutral-600">
            <span>Sold Items</span>
            <CheckCircle2 size={16} className="text-primary" />
          </div>
          <div className="text-3xl font-black text-neutral-900">
            {isLoadingListings ? "—" : totalSold}
          </div>
        </div>
      </div>

      {/* Main Content Layout: Recent Activity & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Side: Recent Activity (7 cols) */}
        <div className="lg:col-span-7 rounded-[2rem] border border-neutral-100 bg-surface p-6 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-4">
            <h2 className="text-xl font-bold text-neutral-900">Your listings</h2>
            <span className="text-xs font-semibold text-neutral-600 flex items-center gap-1">
              <Clock size={13} /> Most recent first
            </span>
          </div>

          {isLoadingListings ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-14 animate-pulse rounded-2xl bg-neutral-50" />
              ))}
            </div>
          ) : normalizedListings.length === 0 ? (
            <p className="text-sm text-neutral-600 py-6 text-center">
              You haven&apos;t posted anything yet.{" "}
              <Link href="/listings/new" className="font-semibold text-primary hover:underline">
                Post your first item
              </Link>
              .
            </p>
          ) : (
            <div className="divide-y divide-neutral-100">
              {normalizedListings.slice(0, 4).map((listing) => {
                const content = (
                  <>
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-600 group-hover:bg-primary-50 group-hover:text-primary transition-colors">
                    <Eye size={18} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-neutral-900 truncate group-hover:text-primary transition-colors">
                      {listing.title}
                    </p>
                    <p className="text-xs font-medium text-neutral-600">
                      {listing.city}
                    </p>
                    
                    {listing.payment_status !== "paid" && (
                      <p className="text-[10px] font-bold uppercase tracking-wide text-amber-600">
                        Payment {listing.payment_status ?? "pending"}
                      </p>
                    )}
                  </div>
                  <span className="text-xs font-bold text-primary shrink-0">
                    {listing.price.toLocaleString()} ETB
                  </span>
                  </>
                );

                return listing.payment_status === "paid" ? (
                  <Link
                    key={listing.id}
                    href={`/listings/${listing.id}`}
                    className="group flex items-center gap-4 py-3.5 transition-colors hover:bg-neutral-50 rounded-2xl px-2 -mx-2"
                  >
                    {content}
                  </Link>
                ) : (
                  <div
                    key={listing.id}
                    className="flex items-center gap-4 py-3.5 rounded-2xl px-2 -mx-2 opacity-75"
                  >
                    {content}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Side: Quick Actions & Pro Tip (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Quick Actions Container */}
          <div className="rounded-[2rem] border border-neutral-100 bg-surface p-6 shadow-sm space-y-4">
            <h2 className="text-xl font-bold text-neutral-900">Quick actions</h2>

            <div className="space-y-3">
              {/* Action 1: Create Listing */}
              <Link
                href="/listings/new"
                className="group flex items-center justify-between rounded-2xl border border-neutral-100 bg-neutral-50/50 p-4 transition-all hover:border-neutral-200 hover:bg-surface hover:shadow-xs"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-surface border border-neutral-100 text-neutral-700 group-hover:text-primary">
                    <Plus size={18} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-neutral-900 group-hover:text-primary transition-colors">
                      Create a listing
                    </p>
                    <p className="text-[11px] font-medium text-neutral-600">
                      Put a useful thing back in motion
                    </p>
                  </div>
                </div>
                <ArrowRight size={16} className="text-neutral-600 group-hover:translate-x-0.5 group-hover:text-primary transition-all" />
              </Link>

              {/* Action 2: Manage My Listings */}
              <Link
                href="/dashboard/my-listings/"
                className="group flex items-center justify-between rounded-2xl border border-neutral-100 bg-neutral-50/50 p-4 transition-all hover:border-neutral-200 hover:bg-surface hover:shadow-xs"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-surface border border-neutral-100 text-neutral-700 group-hover:text-primary">
                    <Package size={18} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-neutral-900 group-hover:text-primary transition-colors">
                      Manage my listings
                    </p>
                    <p className="text-[11px] font-medium text-neutral-600">
                      Edit, relist, or mark an item sold
                    </p>
                  </div>
                </div>
                <ArrowRight size={16} className="text-neutral-600 group-hover:translate-x-0.5 group-hover:text-primary transition-all" />
              </Link>

              {/* Action 3: See What is Moving */}
              <Link
                href="/"
                className="group flex items-center justify-between rounded-2xl border border-neutral-100 bg-neutral-50/50 p-4 transition-all hover:border-neutral-200 hover:bg-surface hover:shadow-xs"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-surface border border-neutral-100 text-neutral-700 group-hover:text-primary">
                    <Search size={18} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-neutral-900 group-hover:text-primary transition-colors">
                      See what is moving
                    </p>
                    <p className="text-[11px] font-medium text-neutral-600">
                      Browse the latest finds nearby
                    </p>
                  </div>
                </div>
                <ArrowRight size={16} className="text-neutral-600 group-hover:translate-x-0.5 group-hover:text-primary transition-all" />
              </Link>
            </div>
          </div>

          {/* Seller Growth Insight Banner */}
          <div className="rounded-[2rem] border border-neutral-100 bg-neutral-50 p-5 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-neutral-900">
            Seller Pro Tip
            </div>
            <p className="text-xs font-medium text-neutral-600 leading-relaxed">
              Listings with clear photos and accurate neighborhood tags get up to 3x more buyer calls in Addis Ababa!
            </p>
          </div>

        </div>

      </div>
    </div>
  );
}