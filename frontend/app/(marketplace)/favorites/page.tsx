"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import { useMe } from "@/hooks/useAuth";
import { useFavorites } from "@/hooks/useFavorites";
import ListingCard from "@/components/listings/ListingCard";

export default function FavoritesPage() {
  const { data: me, isLoading: isLoadingMe } = useMe();
  const { data: favorites = [], isLoading: isLoadingFavorites } = useFavorites();

  if (isLoadingMe) {
    return <div className="py-20 text-center text-sm font-medium text-neutral-600">Loading…</div>;
  }

  if (!me) {
    return (
      <div className="py-20 text-center space-y-3">
        <p className="text-sm font-bold text-neutral-900">Log in to see your saved items.</p>
        <Link href="/login" className="text-sm font-semibold text-primary hover:underline">
          Log in
        </Link>
      </div>
    );
  }

  return (
    <div className="py-8 space-y-8">
      <div>
        <h1 className="text-3xl font-black text-neutral-900 tracking-tight">Saved Items</h1>
        <p className="text-xs font-medium text-neutral-600 mt-1">
          Only you can see this list — sellers can&apos;t tell who saved their listing.
        </p>
      </div>

      {isLoadingFavorites ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="aspect-square animate-pulse rounded-2xl bg-neutral-100" />
          ))}
        </div>
      ) : favorites.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {favorites.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>
      ) : (
        <div className="rounded-[2rem] border border-neutral-100 bg-surface p-12 text-center space-y-4">
          <Heart size={32} className="mx-auto text-neutral-300" />
          <p className="text-base font-bold text-neutral-900">Nothing saved yet</p>
          <p className="text-xs text-neutral-600 max-w-sm mx-auto">
            Tap the heart on any listing to save it here for later.
          </p>
          <Link
            href="/search"
            className="inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground"
          >
            Browse Listings
          </Link>
        </div>
      )}
    </div>
  );
}