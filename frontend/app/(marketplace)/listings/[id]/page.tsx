"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useListing, useListings } from "@/hooks/useListings";
import { useMe } from "@/hooks/useAuth";
import { 
  MapPin, 
  ShieldCheck, 
  MessageSquare, 
  Phone, 
  Share2, 
  ArrowLeft,
  CheckCircle2,
  Eye,
  ChevronLeft,
  ChevronRight,
  Check,
  AlertTriangle,
  Flag
} from "lucide-react";

import { conditionLabel } from "@/lib/format";
import { RatingsPanel } from "@/components/listings/RatingsPanel";
import FavoriteButton from "@/components/listings/FavoriteButton";

export default function ListingDetailPage() {
  const params = useParams();
  const router = useRouter();
  const listingId = params?.id as string;

  const { data: listing, isLoading, isError } = useListing(listingId);
  const { data: me } = useMe();

  // State Management (must be declared unconditionally, before any early return)
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [isCopied, setIsCopied] = useState(false);
  const [showPhone, setShowPhone] = useState(false);
  const [showShareMenu, setShowShareMenu] = useState(false);
  const [showReportDialog, setShowReportDialog] = useState(false);
  const [reportReason, setReportReason] = useState("Suspicious or fraudulent listing");
  const [reportSuccess, setReportSuccess] = useState(false);

  const reportMutation = useMutation({
    mutationFn: (reason: string) => api.post("/reports", { listing_id: listingId, reason }),
  });

  // Related listings from the same category, excluding the current item
  const { data: related } = useListings(
    listing ? { category_id: listing.category.id, page_size: 4 } : {}
  );
  const relatedListings = (related?.items ?? []).filter((item) => item.id !== listingId).slice(0, 3);

  if (isLoading) {
    return (
      <div className="py-20 text-center text-sm font-medium text-neutral-600">
        Loading listing…
      </div>
    );
  }

  if (isError || !listing) {
    return (
      <div className="py-20 text-center space-y-3">
        <p className="text-sm font-bold text-neutral-900">This listing couldn&apos;t be found.</p>
        <Link href="/" className="text-sm font-semibold text-primary hover:underline">
          Back to Browse
        </Link>
      </div>
    );
  }

  // Extract image URLs from listing object array
  const imageUrls = listing.images && listing.images.length > 0
    ? listing.images.map((img) => img.url)
    : ["https://placehold.co/500x500/e8efe9/1f5f4a?text=No+Image"];

  const selectedImage = imageUrls[selectedImageIndex] || imageUrls[0];
  const isOwnListing = me?.id === listing.seller.id;

  // Gallery Controls
  const handlePrevImage = () => {
    setSelectedImageIndex((prev) => (prev === 0 ? imageUrls.length - 1 : prev - 1));
  };

  const handleNextImage = () => {
    setSelectedImageIndex((prev) => (prev === imageUrls.length - 1 ? 0 : prev + 1));
  };

  // Clipboard Share
  const handleShare = async (channel: "native" | "copy" | "telegram") => {
    const url = window.location.href;
    if (channel === "native" && navigator.share) {
      await navigator.share({ title: listing.title, text: `Check out ${listing.title} on SecondHand ET`, url });
      setShowShareMenu(false);
      return;
    }
    if (channel === "telegram") {
      window.open(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(listing.title)}`, "_blank", "noopener,noreferrer");
      setShowShareMenu(false);
      return;
    }
    await navigator.clipboard.writeText(url);
    setIsCopied(true);
    setShowShareMenu(false);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleReport = () => {
    if (!me) {
      router.push(`/login?next=${encodeURIComponent(`/listings/${listingId}`)}`);
      return;
    }
    if (reportMutation.isPending) return;
    reportMutation.mutate(reportReason, { onSuccess: () => { setShowReportDialog(false); setReportSuccess(true); } });
  };

  return (
    <div className="py-8 space-y-8">
      {/* Top Bar / Navigation */}
      <div className="flex items-center justify-between">
        <Link 
          href="/" 
          className="inline-flex items-center gap-2 text-sm font-semibold text-neutral-600 transition-colors hover:text-primary"
        >
          <ArrowLeft size={16} /> Back to Browse
        </Link>
        <div className="flex gap-2">
          <FavoriteButton
            listingId={listing.id}
            size={18}
            className="rounded-xl border border-neutral-200 bg-surface p-2.5 text-neutral-600 transition-colors hover:border-primary hover:text-primary"
          />
          <button
            onClick={() => setShowShareMenu((value) => !value)}
            aria-label="Share Listing"
            className="flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-surface px-3 py-2 text-xs font-semibold text-neutral-600 transition-colors hover:border-primary hover:text-primary"
          >
            {isCopied ? <Check size={16} className="text-primary" /> : <Share2 size={16} />}
            <span>{isCopied ? "Copied!" : "Share"}</span>
          </button>
          {showShareMenu && (
            <div className="absolute right-4 top-16 z-20 w-40 rounded-xl border border-neutral-200 bg-surface p-2 text-xs shadow-lg">
              {typeof navigator !== "undefined" && "share" in navigator && <button onClick={() => handleShare("native")} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-neutral-50">More options…</button>}
              <button onClick={() => handleShare("telegram")} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-neutral-50">Share on Telegram</button>
              <button onClick={() => handleShare("copy")} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-neutral-50">Copy link</button>
            </div>
          )}
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        
        {/* Left Column: Image Gallery (7 cols) */}
        <div className="space-y-4 lg:col-span-7">
          <div className="group relative aspect-4/3 overflow-hidden rounded-[2rem] border border-neutral-100 bg-neutral-50 shadow-sm">
            <Image
              src={selectedImage}
              alt={listing.title}
              fill
              sizes="(max-width: 1024px) 100vw, 58vw"
              className="object-cover transition-all duration-300"
              priority
              unoptimized
            />
            {/* Condition Tag */}
            <span className="absolute top-4 left-4 rounded-full bg-surface/90 px-3.5 py-1.5 text-xs font-bold text-primary backdrop-blur-sm shadow-sm border border-neutral-100">
              {conditionLabel(listing.condition)}
            </span>

            {/* Image Counter Badge */}
            {imageUrls.length > 1 && (
              <span className="absolute bottom-4 right-4 rounded-full bg-neutral-900/70 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
                {selectedImageIndex + 1} / {imageUrls.length}
              </span>
            )}

            {/* Navigation Arrows for Multi-image View */}
            {imageUrls.length > 1 && (
              <>
                <button
                  onClick={handlePrevImage}
                  aria-label="Previous image"
                  className="absolute left-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-surface/80 text-neutral-800 shadow-md backdrop-blur-sm transition-all hover:bg-surface hover:scale-105"
                >
                  <ChevronLeft size={20} />
                </button>
                <button
                  onClick={handleNextImage}
                  aria-label="Next image"
                  className="absolute right-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-surface/80 text-neutral-800 shadow-md backdrop-blur-sm transition-all hover:bg-surface hover:scale-105"
                >
                  <ChevronRight size={20} />
                </button>
              </>
            )}
          </div>

          {/* Gallery Thumbnails */}
          {imageUrls.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-2">
              {imageUrls.map((url: string, idx: number) => (
                <button
                  key={idx}
                  onClick={() => setSelectedImageIndex(idx)}
                  className={`relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 transition-all ${
                    selectedImageIndex === idx 
                      ? "border-primary scale-105 shadow-sm" 
                      : "border-transparent opacity-70 hover:opacity-100"
                  }`}
                >
                  <Image src={url} alt={`Listing thumbnail ${idx + 1}`} fill sizes="80px" className="object-cover" unoptimized />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Details & Seller CTAs (5 cols) */}
        <div className="space-y-6 lg:col-span-5">
          
          {/* Header Card */}
          <div className="space-y-3 rounded-[2rem] border border-neutral-100 bg-surface p-6 shadow-sm">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-neutral-600">
              <span className="flex items-center gap-1 text-primary">
                <MapPin size={14} />
                {listing.neighborhood}, {listing.city}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Eye size={14} />
                {listing.view_count || 1} views
              </span>
            </div>

            <h1 className="text-2xl font-black text-neutral-900 md:text-3xl">
              {listing.title}
            </h1>

            <div className="pt-2">
              <span className="text-3xl font-black tracking-tight text-primary">
                {listing.price.toLocaleString()} ETB
              </span>
            </div>
          </div>

          {/* Action Card: Messaging & Calling Only */}
          <div className="space-y-3 rounded-[2rem] border border-neutral-100 bg-neutral-50 p-6">
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-600">
              Contact Seller
            </h3>

            {/* In-App Direct Message Action */}
            <Link
              href={`/messages?seller=${listing.seller.id}&item=${listing.id}`}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-4 text-sm font-bold text-primary-foreground shadow-sm transition-all hover:bg-primary-600"
            >
              <MessageSquare size={18} /> Send Message
            </Link>

            {/* Direct Phone Reveal Action */}
            {showPhone ? (
              <a
                href={`tel:${listing.seller.phone}`}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-primary bg-primary-50 px-6 py-3.5 text-sm font-bold text-primary transition-all"
              >
                <Phone size={18} /> {listing.seller.phone}
              </a>
            ) : (
              <button
                onClick={() => setShowPhone(true)}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-neutral-200 bg-surface px-6 py-3.5 text-sm font-bold text-neutral-900 transition-all hover:border-primary hover:text-primary"
              >
                <Phone size={18} /> Call Seller
              </button>
            )}
          </div>

          {/* Seller Profile Card */}
          <div className="flex items-center justify-between rounded-[2rem] border border-neutral-100 bg-surface p-6 shadow-sm">
            <div className="flex items-center gap-4">
              <div className="relative h-12 w-12 overflow-hidden rounded-full bg-primary-50 text-primary font-bold flex items-center justify-center text-lg border border-primary-100 shrink-0">
                {listing.seller.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-1.5 font-bold text-neutral-900 text-sm">
                  {listing.seller.name}
                  {listing.seller.is_verified && (
                    <CheckCircle2 size={16} className="text-primary fill-primary-50" />
                  )}
                </div>
                <p className="text-xs text-neutral-600 font-medium">
                  {listing.seller.avg_rating != null
                    ? `${listing.seller.avg_rating.toFixed(1)} ★ seller rating`
                    : "No ratings yet"}
                </p>
              </div>
            </div>

            {listing.seller.is_verified && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-primary bg-primary-50 px-2.5 py-1 rounded-full border border-primary-100">
                <ShieldCheck size={14} /> Verified
              </span>
            )}
          </div>

          {/* Safety Notice */}
          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 space-y-1">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold text-neutral-800">
                <AlertTriangle size={14} className="text-primary" /> Buyer Safety Tip
              </span>
              <button
                onClick={() => { setReportSuccess(false); setShowReportDialog(true); }}
                disabled={reportMutation.isPending || isOwnListing}
                className="flex items-center gap-1 text-[11px] font-semibold text-neutral-500 hover:text-neutral-900 disabled:opacity-50"
              >
                <Flag size={12} />
                Report
              </button>
            </div>
            <p className="text-xs text-neutral-600 font-medium leading-relaxed">
              Always meet in a safe public space around {listing.neighborhood} for inspection before making cash or mobile payments.
            </p>
            {reportMutation.isError && (
              <p className="text-[11px] font-semibold text-red-600">
                {(reportMutation.error as Error).message || "Couldn't submit report — try again."}
              </p>
            )}
            {reportSuccess && <p className="text-[11px] font-semibold text-emerald-700">Thanks—your report was submitted for review.</p>}
          </div>

        </div>

      </div>

      {/* Description & Attributes */}
      <div className="rounded-[2rem] border border-neutral-100 bg-surface p-8 shadow-sm space-y-6">
        <div className="space-y-2">
          <h2 className="text-lg font-bold text-neutral-900">Description</h2>
          <p className="text-sm text-neutral-600 leading-relaxed font-medium whitespace-pre-line">
            {listing.description || "No full description provided for this listing."}
          </p>
        </div>

        <hr className="border-neutral-100" />

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div className="space-y-1">
            <span className="text-neutral-600 font-medium">Category</span>
            <p className="font-bold text-neutral-900">{listing.category.name}</p>
          </div>
          <div className="space-y-1">
            <span className="text-neutral-600 font-medium">Condition</span>
            <p className="font-bold text-neutral-900">{conditionLabel(listing.condition)}</p>
          </div>
          <div className="space-y-1">
            <span className="text-neutral-600 font-medium">Location</span>
            <p className="font-bold text-neutral-900">{listing.neighborhood}, {listing.city}</p>
          </div>
          <div className="space-y-1">
            <span className="text-neutral-600 font-medium">Listing Status</span>
            <p className="font-bold text-primary capitalize">{listing.status}</p>
          </div>
        </div>
      </div>

      <RatingsPanel sellerId={listing.seller.id} listingId={listing.id} currentUserId={me?.id} />

      {showReportDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={(event) => { event.preventDefault(); handleReport(); }} className="w-full max-w-md space-y-4 rounded-2xl bg-surface p-6 shadow-xl">
            <div><h2 className="text-lg font-bold">Report this listing</h2><p className="text-sm text-neutral-600">Reports are reviewed by the marketplace team.</p></div>
            <select value={reportReason} onChange={(event) => setReportReason(event.target.value)} className="w-full rounded-xl border p-3 text-sm">
              <option>Suspicious or fraudulent listing</option><option>Misleading description or price</option><option>Prohibited or unsafe item</option><option>Inappropriate content</option><option>Spam or duplicate listing</option>
            </select>
            {reportMutation.isError && <p className="text-sm text-red-600">{(reportMutation.error as Error).message}</p>}
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setShowReportDialog(false)} className="rounded-xl border px-4 py-2 text-sm">Cancel</button><button disabled={reportMutation.isPending} className="rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white">{reportMutation.isPending ? "Submitting…" : "Submit report"}</button></div>
          </form>
        </div>
      )}

      {/* You Might Also Like Section */}
      {relatedListings.length > 0 && (
        <div className="space-y-4 pt-4">
          <h2 className="text-xl font-black text-neutral-900">You Might Also Like</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {relatedListings.map((item) => (
              <Link 
                key={item.id} 
                href={`/listings/${item.id}`}
                className="group rounded-[2rem] border border-neutral-100 bg-surface p-4 shadow-sm transition-all hover:border-neutral-200 hover:shadow-md space-y-3"
              >
                <div className="relative aspect-4/3 overflow-hidden rounded-2xl bg-neutral-50">
                  <Image
                    src={item.cover_image_url || "https://placehold.co/500x500/e8efe9/1f5f4a?text=Item"}
                    alt={item.title}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 30vw"
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                    unoptimized
                  />
                  <span className="absolute top-3 left-3 rounded-full bg-surface/90 px-2.5 py-1 text-[10px] font-bold text-primary border border-neutral-100">
                    {conditionLabel(item.condition)}
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold text-neutral-500">
                    <span>{item.city}</span>
                    <span className="text-primary font-bold">{item.price.toLocaleString()} ETB</span>
                  </div>
                  <h3 className="text-sm font-bold text-neutral-900 line-clamp-1 group-hover:text-primary transition-colors">
                    {item.title}
                  </h3>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
