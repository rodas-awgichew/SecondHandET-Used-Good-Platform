"use client";

import Link from "next/link";
import ListingCard from "@/components/listings/ListingCard";
import HeroVisual from "@/components/marketplace/HeroVisual";
import { Button } from "@/components/ui/Button";
import { useListings } from "@/hooks/useListings";

export default function Home() {
  const { data: listings, isLoading } = useListings();
  const activeListings = listings?.items?.filter((l) => l.status === "active") ?? [];

  return (
    <div className="space-y-20 py-6">
      {/* HERO */}
      <section className="grid grid-cols-1 items-center gap-12 rounded-[2.5rem] border border-neutral-100 bg-surface p-8 shadow-[0_4px_20px_rgba(0,0,0,0.01)] md:grid-cols-12 md:p-20">
        <div className="space-y-6 md:col-span-7">
          <h1 className="text-4xl font-black leading-[1.1] tracking-tight text-neutral-900 md:text-6xl">
            Redefining <br />Value in the <br />
            <span className="text-primary">Digital Era.</span>
          </h1>
          <p className="max-w-sm text-md font-medium leading-relaxed text-neutral-600">
            Discover premium, pre-owned electronic components and sustainable tech solutions curated for the modern professional.
          </p>
          <div className="flex items-center gap-4 pt-2">
            <Link href="/search">
              <Button variant="primary">Start Exploring</Button>
            </Link>
            <Link
              href="#how"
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

      {/* FEATURED */}
      <section className="space-y-8">
        <div className="flex items-center justify-between">
          <h2 className="text-3xl font-black tracking-tight text-neutral-900">Featured Tech</h2>
          <div className="flex gap-2">
            <button className="flex h-10 w-10 items-center justify-center rounded-full border border-neutral-200 bg-surface text-neutral-900 transition-all hover:bg-neutral-50">
              ‹
            </button>
            <button className="flex h-10 w-10 items-center justify-center rounded-full border border-neutral-200 bg-surface text-neutral-900 transition-all hover:bg-neutral-50">
              ›
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="aspect-square animate-pulse rounded-2xl bg-neutral-100" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {activeListings.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        )}
      </section>

      {/* CURATED COLLECTIONS */}
      <section className="space-y-8">
        <h2 className="text-3xl font-black tracking-tight text-neutral-900">Curated Collections</h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="group relative flex min-h-[320px] flex-col justify-between overflow-hidden rounded-[2rem] border border-neutral-100 bg-surface p-10 md:col-span-2">
            <div className="z-10 max-w-xs space-y-4">
              <h3 className="text-3xl font-black tracking-tight text-neutral-900">Minimalist Workspace</h3>
              <p className="text-sm font-medium leading-relaxed text-neutral-600">
                Elevate your daily grind with curated, pre-owned essentials designed for focus and clarity.
              </p>
              <Link
                href="/search"
                className="group/link inline-flex items-center gap-1 pt-2 text-sm font-bold text-primary hover:text-primary-700"
              >
                View Collection
                <span className="transition-transform group-hover/link:translate-x-1">→</span>
              </Link>
            </div>
            <div className="pointer-events-none absolute bottom-0 right-0 top-0 w-1/2 rounded-r-[2rem] bg-gradient-to-l from-primary-50 to-transparent" />
          </div>

          <div className="grid grid-rows-2 gap-6">
            <div className="flex cursor-pointer items-center justify-between gap-4 rounded-[1.5rem] border border-neutral-100 bg-surface p-6 transition-all hover:border-neutral-200">
              <div className="space-y-1">
                <h4 className="text-lg font-bold text-neutral-900">Analog Revival</h4>
                <p className="text-xs font-medium text-neutral-600">Timeless structural gear.</p>
              </div>
              <div className="h-16 w-16 shrink-0 rounded-xl border border-neutral-100 bg-secondary-50" />
            </div>

            <div className="flex flex-col justify-center gap-2 rounded-[1.5rem] border border-tertiary-100 bg-gradient-to-br from-tertiary-50 to-transparent p-6">
              
              <div>
                <h4 className="font-bold text-neutral-900">Sustainable Tech</h4>
                <p className="text-xs font-medium text-neutral-600">Zero-waste computing options.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* IMPACT */}
      <section className="space-y-8 rounded-[2rem] border border-neutral-100 bg-surface p-10 text-center md:p-14">
        <span className="block text-[10px] font-bold uppercase tracking-widest text-neutral-600">Our Impact</span>
        <div className="grid grid-cols-1 gap-8 divide-neutral-100 md:grid-cols-3 md:divide-x">
          {[
            ["12.5k", "Devices Recirculated"],
            ["8.2t", "E-Waste Prevented"],
            ["98%", "Functional Rate"],
          ].map(([stat, label]) => (
            <div key={label} className="space-y-1 pt-6 first:pt-0 md:pt-0">
              <div className="text-5xl font-black tracking-tight text-neutral-900">{stat}</div>
              <div className="text-xs font-semibold uppercase tracking-wider text-neutral-600">{label}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
