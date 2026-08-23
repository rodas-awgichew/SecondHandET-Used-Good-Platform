"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import ListingCard from "@/components/listings/ListingCard";
import HeroVisual from "@/components/marketplace/HeroVisual";
import { Button } from "@/components/ui/Button";
import { useListings } from "@/hooks/useListings";
import { useCategories } from "@/hooks/useCategories";
import { ChevronLeft, ChevronRight } from "lucide-react";

// --- ANIMATED COUNTER COMPONENT ---
function AnimatedCounter({
  value,
  duration = 2000,
}: {
  value: number;
  duration?: number;
}) {
  const [displayValue, setDisplayValue] = useState(0);
  const counterRef = useRef<HTMLDivElement>(null);
  const [hasAnimated, setHasAnimated] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasAnimated && value > 0) {
          setHasAnimated(true);
          let startTime: number | null = null;

          const animate = (currentTime: number) => {
            if (!startTime) startTime = currentTime;
            const progress = Math.min((currentTime - startTime) / duration, 1);
            const easeOutProgress = 1 - Math.pow(1 - progress, 3);
            setDisplayValue(Math.floor(value * easeOutProgress));
            if (progress < 1) {
              requestAnimationFrame(animate);
            } else {
              setDisplayValue(value);
            }
          };
          requestAnimationFrame(animate);
        }
      },
      { threshold: 0.3 }
    );

    if (counterRef.current) observer.observe(counterRef.current);
    return () => observer.disconnect();
  }, [value, duration, hasAnimated]);

  return (
    <span ref={counterRef} className="inline-block tabular-nums">
      {displayValue.toLocaleString()}
    </span>
  );
}

// --- MAIN PAGE ---
export default function Home() {
  const { data: listings, isLoading } = useListings({ page_size: 12 });
  const { data: categories = [] } = useCategories();
  const scrollerRef = useRef<HTMLDivElement>(null);

  const allActive = listings?.items?.filter((l) => l.status === "active") ?? [];
  // Real featured-first ordering — ties to the actual paid "Featured" tier
  // rather than just showing whatever came back from the API in whatever
  // order, which isn't "Featured" at all.
  const featuredFirst = [...allActive].sort((a, b) => Number(b.is_featured) - Number(a.is_featured));
  const hasFeatured = allActive.some((l) => l.is_featured);

  const scrollByCard = (direction: 1 | -1) => {
    scrollerRef.current?.scrollBy({ left: direction * 320, behavior: "smooth" });
  };

  return (
    <div className="space-y-20 py-6">
      {/* HERO */}
      <section className="grid grid-cols-1 items-center gap-12 rounded-[2.5rem] border border-neutral-100 bg-surface p-8 shadow-[0_4px_20px_rgba(0,0,0,0.01)] md:grid-cols-12 md:p-20">
        <div className="space-y-6 md:col-span-7">
          <h1 className="text-4xl font-black leading-[1.1] tracking-tight text-neutral-900 md:text-6xl">
            Your neighborhood&apos;s <br />
            <span className="text-primary">secondhand market,</span><br />
            online.
          </h1>
          <p className="max-w-sm text-md font-medium leading-relaxed text-neutral-600">
            Buy and sell pre-owned goods with people across Addis Ababa — organized by the
            neighborhoods you actually visit, no middlemen, no shipping guesswork.
          </p>
          <div className="flex items-center gap-4 pt-2">
            <Link href="/search">
              <Button variant="primary">Start Exploring</Button>
            </Link>
            <Link
              href="/guidelines"
              className="group flex items-center gap-1 text-sm font-bold text-neutral-900 transition-colors hover:text-primary"
            >
              How it works
              <span className="transition-transform group-hover:translate-x-1">→</span>
            </Link>
          </div>
        </div>
        <div className="md:col-span-5">
          <HeroVisual />
        </div>
      </section>

      {/* FEATURED / RECENT LISTINGS */}
      <section className="space-y-8">
        <div className="flex items-center justify-between">
          <h2 className="text-3xl font-black tracking-tight text-neutral-900">
            {hasFeatured ? "Featured Listings" : "Fresh on the Market"}
          </h2>
          <div className="flex gap-2">
            <button
              onClick={() => scrollByCard(-1)}
              aria-label="Scroll left"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-neutral-200 bg-surface text-neutral-900 transition-all hover:bg-neutral-50"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              onClick={() => scrollByCard(1)}
              aria-label="Scroll right"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-neutral-200 bg-surface text-neutral-900 transition-all hover:bg-neutral-50"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="aspect-square animate-pulse rounded-2xl bg-neutral-100" />
            ))}
          </div>
        ) : featuredFirst.length > 0 ? (
          <div ref={scrollerRef} className="flex gap-6 overflow-x-auto pb-2 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {featuredFirst.map((listing) => (
              <div key={listing.id} className="w-64 shrink-0 sm:w-72">
                <ListingCard listing={listing} />
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-[2rem] border border-neutral-100 bg-surface p-12 text-center">
            <p className="text-sm font-bold text-neutral-900">No listings yet — be the first.</p>
            <Link href="/listings/new" className="mt-2 inline-block text-sm font-semibold text-primary hover:underline">
              Post an item
            </Link>
          </div>
        )}
      </section>

      {/* BROWSE BY CATEGORY — real, data-driven, actually links somewhere,
          replacing placeholder "collection" copy that didn't map to
          anything real in the app. */}
      {categories.length > 0 && (
        <section className="space-y-8">
          <h2 className="text-3xl font-black tracking-tight text-neutral-900">Browse by Category</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/search?category=${cat.slug}`}
                className="group flex flex-col justify-between gap-6 rounded-[1.5rem] border border-neutral-100 bg-surface p-5 transition-all hover:border-primary-100 hover:shadow-sm"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-sm font-black text-primary">
                  {cat.name.charAt(0)}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-neutral-900 group-hover:text-primary transition-colors">{cat.name}</h4>
                  <span className="text-xs font-medium text-neutral-500">Browse →</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* IMPACT — real, live numbers computed from actual data, not
          fabricated marketing stats (no way to honestly know "8.2t of
          e-waste prevented" without real tracking, so this doesn't claim it). */}
      <section className="space-y-8 rounded-[2rem] bg-neutral-900 p-10 text-center md:p-14">
        <span className="block text-[10px] font-bold uppercase tracking-widest text-neutral-400">On the Platform Right Now</span>
        <div className="grid grid-cols-1 gap-8 divide-neutral-700 md:grid-cols-3 md:divide-x">
          {[
            [allActive.length, "Active Listings"],
            [categories.length, "Categories"],
            // Matches the actual LOCATIONS list length used on the create-listing
            // form (Bole, Kazanchis, Piazza, Sarbet, CMC, Megenagna, 4 Kilo) —
            // a real, verifiable count, unlike the fabricated stats this replaced.
            [7, "Neighborhoods Covered"],
          ].map(([stat, label]) => (
            <div key={label as string} className="space-y-1 pt-6 first:pt-0 md:pt-0">
              <div className="text-5xl font-black tracking-tight text-white">
                <AnimatedCounter value={stat as number} duration={1400} />
              </div>
              <div className="text-xs font-semibold uppercase tracking-wider text-neutral-400">{label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ABOUT US */}
      <section className="grid grid-cols-1 items-center gap-10 rounded-[2rem] border border-neutral-100 bg-surface p-8 md:grid-cols-12 md:p-14">
        <div className="md:col-span-7 space-y-4">
          <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-600">About Us</span>
          <h2 className="text-3xl font-black tracking-tight text-neutral-900">
            Built for how Addis Ababa actually buys and sells second-hand.
          </h2>
          <p className="text-sm font-medium leading-relaxed text-neutral-600 max-w-lg">
            SecondHand ET connects everyday sellers with buyers across the city&apos;s neighborhoods —
            no middlemen, no shipping guesswork. List an item in minutes, browse by the hubs you
            actually visit, and close the deal directly with the other person.
          </p>
          <Link href="/guidelines" className="inline-flex items-center gap-1 text-sm font-bold text-primary hover:text-primary-700">
            See how it works
            <span>→</span>
          </Link>
        </div>
        <div className="md:col-span-5 grid grid-cols-2 gap-4">
          <div className="rounded-2xl border border-neutral-100 bg-neutral-50/50 p-5 space-y-1">
            <div className="text-2xl font-black text-neutral-900">Local</div>
            <p className="text-xs font-medium text-neutral-600">Organized by neighborhood, not shipping zones.</p>
          </div>
          <div className="rounded-2xl border border-neutral-100 bg-neutral-50/50 p-5 space-y-1">
            <div className="text-2xl font-black text-neutral-900">Direct</div>
            <p className="text-xs font-medium text-neutral-600">Talk to the seller directly, no middleman.</p>
          </div>
          <div className="rounded-2xl border border-neutral-100 bg-neutral-50/50 p-5 space-y-1 col-span-2">
            <div className="text-2xl font-black text-neutral-900">Trusted</div>
            <p className="text-xs font-medium text-neutral-600">Verified sellers, ratings, and easy reporting keep listings honest.</p>
          </div>
        </div>
      </section>

      {/* CUSTOMER REVIEWS — illustrative testimonials, not live platform data */}
      <section className="space-y-8">
        <div className="text-center space-y-2">
          <span className="block text-[10px] font-bold uppercase tracking-widest text-neutral-600">What People Say</span>
          <h2 className="text-3xl font-black tracking-tight text-neutral-900">Loved by buyers and sellers alike</h2>
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            {
              quote: "Sold my old laptop within two days of posting. Buyer messaged, we met at Bole, done.",
              name: "Samuel",
              role: "Seller, Bole",
            },
            {
              quote: "I like that I can filter by neighborhood — saves me from crossing the city for nothing.",
              name: "Bethlehem",
              role: "Buyer, Kazanchis",
            },
            {
              quote: "The verified badge and ratings made it easy to trust who I was buying from.",
              name: "Yonas",
              role: "Buyer, CMC",
            },
          ].map((review) => (
            <div key={review.name} className="rounded-[2rem] border border-neutral-100 bg-surface p-6 shadow-sm space-y-4">
              <p className="text-sm font-medium leading-relaxed text-neutral-900">&ldquo;{review.quote}&rdquo;</p>
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-50 text-xs font-black text-primary">
                  {review.name.charAt(0)}
                </div>
                <div>
                  <p className="text-xs font-bold text-neutral-900">{review.name}</p>
                  <p className="text-[11px] font-medium text-neutral-600">{review.role}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}