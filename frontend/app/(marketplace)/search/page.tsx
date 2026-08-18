"use client";

import React, { useState, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useListings } from "@/hooks/useListings";
import { useCategories } from "@/hooks/useCategories";
import ListingCard from "@/components/listings/ListingCard";
import { 
  SlidersHorizontal, 
  X, 
  ArrowUpDown, 
  Search,
  RotateCcw
} from "lucide-react";

const CONDITIONS = [
  { label: "All conditions", value: "all" },
  { label: "Brand New", value: "brand_new" },
  { label: "Like New", value: "lightly_used" },
  { label: "Fair", value: "fair" },
];

const NEIGHBORHOODS = ["All areas", "Bole", "Kazanchis", "Piazza", "Sarbet", "CMC", "Megenagna"];

function SearchContent() {
  const searchParams = useSearchParams();
  const initialCategory = searchParams?.get("category") || "all";
  const initialQuery = searchParams?.get("q") || "";

  // State
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedCondition, setSelectedCondition] = useState("all");
  const [selectedLocation, setSelectedLocation] = useState("All areas");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sortBy, setSortBy] = useState<"newest" | "price_asc" | "price_desc">("newest");
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  // Debounce the free-text query so we're not hitting the API on every keystroke
  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery), 350);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const { data: categories = [] } = useCategories();

  // The URL/category buttons can carry either a category id or a slug
  // (the footer links use slugs, e.g. /search?category=electronics) —
  // resolve whichever we have down to the real id the backend expects.
  const resolvedCategoryId =
    selectedCategory === "all"
      ? undefined
      : categories.find((c) => c.id === selectedCategory || c.slug === selectedCategory)?.id;

  const {
    data: listingsPage,
    isLoading,
    isError,
  } = useListings({
    q: debouncedQuery || undefined,
    category_id: resolvedCategoryId,
    condition: selectedCondition !== "all" ? selectedCondition : undefined,
    min_price: minPrice !== "" ? parseFloat(minPrice) : undefined,
    max_price: maxPrice !== "" ? parseFloat(maxPrice) : undefined,
    sort: sortBy,
    page_size: 50,
  });


  const filteredListings = useMemo(() => {
    const items = listingsPage?.items ?? [];
    if (selectedLocation === "All areas") return items;
    return items.filter((listing) => listing.city === selectedLocation);
  }, [listingsPage, selectedLocation]);

  // Active filter count calculation
  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (selectedCategory !== "all") count++;
    if (selectedCondition !== "all") count++;
    if (selectedLocation !== "All areas") count++;
    if (minPrice !== "") count++;
    if (maxPrice !== "") count++;
    if (searchQuery !== "") count++;
    return count;
  }, [selectedCategory, selectedCondition, selectedLocation, minPrice, maxPrice, searchQuery]);

  const resetFilters = () => {
    setSearchQuery("");
    setSelectedCategory("all");
    setSelectedCondition("all");
    setSelectedLocation("All areas");
    setMinPrice("");
    setMaxPrice("");
    setSortBy("newest");
  };

  return (
    <div className="py-8 space-y-8">
      
      {/* Top Banner & Title Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-black text-neutral-900 md:text-3xl">
            Explore Marketplace
          </h1>
          <p className="text-xs font-medium text-neutral-600 mt-1">
            Discover pre-owned tech, gear, and goods across Addis Ababa.
          </p>
        </div>

        {/* Mobile Filter Toggle */}
        <button
          onClick={() => setIsMobileFilterOpen(!isMobileFilterOpen)}
          className="flex items-center justify-center gap-2 rounded-2xl border border-neutral-200 bg-surface px-4 py-2.5 text-xs font-bold text-neutral-900 md:hidden"
        >
          <SlidersHorizontal size={16} /> Filters
          {activeFiltersCount > 0 && (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground">
              {activeFiltersCount}
            </span>
          )}
        </button>
      </div>

      {/* Main Grid Layout: Sidebar Filters + Product Grid */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        
        {/* Sidebar Filters Section */}
        <aside className={`space-y-6 lg:col-span-3 ${isMobileFilterOpen ? "block" : "hidden md:block"}`}>
          <div className="rounded-[2rem] border border-neutral-100 bg-surface p-6 shadow-sm space-y-6 sticky top-24">
            
            {/* Header & Reset */}
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-900">Filters</h2>
              {activeFiltersCount > 0 && (
                <button 
                  onClick={resetFilters}
                  className="flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  <RotateCcw size={12} /> Reset
                </button>
              )}
            </div>

            <hr className="border-neutral-100" />

            {/* 1. SEARCH SECTION */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-neutral-600">
                SEARCH
              </label>
              <div className="relative">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-600" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder='Try "desk" or "camera"'
                  className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/50 pl-10 pr-4 py-2.5 text-xs font-medium text-neutral-900 placeholder:text-neutral-600 focus:outline-none focus:border-primary focus:bg-surface"
                />
              </div>
            </div>

            <hr className="border-neutral-100" />

            {/* 2. CATEGORY PILLS SECTION */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-neutral-600">
                CATEGORY
              </label>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  onClick={() => setSelectedCategory("all")}
                  className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all ${
                    selectedCategory === "all"
                      ? "bg-primary text-primary-foreground font-bold shadow-xs"
                      : "border border-neutral-200 bg-surface text-neutral-700 hover:border-neutral-300"
                  }`}
                >
                  All
                </button>
                {categories.map((cat) => {
                  const isSelected = selectedCategory === cat.id || selectedCategory === cat.slug;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all ${
                        isSelected
                          ? "bg-primary text-primary-foreground font-bold shadow-xs"
                          : "border border-neutral-200 bg-surface text-neutral-700 hover:border-neutral-300"
                      }`}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <hr className="border-neutral-100" />

            {/* 3. CONDITION SELECTOR */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-neutral-600">
                CONDITION
              </label>
              <select
                value={selectedCondition}
                onChange={(e) => setSelectedCondition(e.target.value)}
                className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/50 px-4 py-2.5 text-xs font-medium text-neutral-900 focus:outline-none focus:border-primary focus:bg-surface"
              >
                {CONDITIONS.map((cond) => (
                  <option key={cond.value} value={cond.value}>
                    {cond.label}
                  </option>
                ))}
              </select>
            </div>

            <hr className="border-neutral-100" />

            {/* 4. PRICE RANGE (ETB) */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-neutral-600">
                PRICE IN ETB
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  placeholder="Min"
                  className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/50 px-4 py-2.5 text-xs font-medium text-neutral-900 placeholder:text-neutral-600 focus:outline-none focus:border-primary focus:bg-surface"
                />
                <input
                  type="number"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="Max"
                  className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/50 px-4 py-2.5 text-xs font-medium text-neutral-900 placeholder:text-neutral-600 focus:outline-none focus:border-primary focus:bg-surface"
                />
              </div>
            </div>

            <hr className="border-neutral-100" />

            {/* 5. NEIGHBORHOOD SELECTOR */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-neutral-600">
                NEIGHBORHOOD
              </label>
              <select
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
                className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/50 px-4 py-2.5 text-xs font-medium text-neutral-900 focus:outline-none focus:border-primary focus:bg-surface"
              >
                {NEIGHBORHOODS.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </div>

          </div>
        </aside>

        {/* Results Display Area */}
        <main className="space-y-6 lg:col-span-9">
          
          {/* Active Filter Chips & Sort Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-neutral-100 bg-surface px-6 py-4 shadow-sm">
            
            {/* Left: Active Chips or Count */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-neutral-600">
                Showing <span className="font-bold text-neutral-900">{filteredListings.length}</span> results
              </span>

              {/* Active Filter Chips */}
              {selectedCategory !== "all" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-primary-50 px-2.5 py-1 text-[11px] font-bold text-primary border border-primary-100">
                  Category: {categories.find(c => c.id === selectedCategory || c.slug === selectedCategory)?.name || selectedCategory}
                  <X size={12} className="cursor-pointer" onClick={() => setSelectedCategory("all")} />
                </span>
              )}
              {selectedCondition !== "all" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-primary-50 px-2.5 py-1 text-[11px] font-bold text-primary border border-primary-100">
                  Condition: {CONDITIONS.find(c => c.value === selectedCondition)?.label}
                  <X size={12} className="cursor-pointer" onClick={() => setSelectedCondition("all")} />
                </span>
              )}
              {selectedLocation !== "All areas" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-primary-50 px-2.5 py-1 text-[11px] font-bold text-primary border border-primary-100">
                  Area: {selectedLocation}
                  <X size={12} className="cursor-pointer" onClick={() => setSelectedLocation("All areas")} />
                </span>
              )}
            </div>

            {/* Right: Sorting Select */}
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-medium text-neutral-600 flex items-center gap-1">
                <ArrowUpDown size={14} /> Sort:
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as "newest" | "price_asc" | "price_desc")}
                className="rounded-xl border border-neutral-200 bg-neutral-50/50 px-3 py-1.5 text-xs font-bold text-neutral-900 focus:outline-none focus:border-primary"
              >
                <option value="newest">Newest First</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </div>
          </div>

          {/* Listing Cards Grid */}
          {isLoading ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="aspect-square animate-pulse rounded-2xl bg-neutral-100" />
              ))}
            </div>
          ) : isError ? (
            <div className="rounded-[2rem] border border-neutral-100 bg-surface p-12 text-center space-y-2">
              <p className="text-base font-bold text-neutral-900">Couldn&apos;t load listings.</p>
              <p className="text-xs text-neutral-600">Check that the API is running and try again.</p>
            </div>
          ) : filteredListings.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredListings.map((listing) => (
                <ListingCard key={listing.id} listing={listing} />
              ))}
            </div>
          ) : (
            /* Empty State */
            <div className="rounded-[2rem] border border-neutral-100 bg-surface p-12 text-center space-y-4">
              <p className="text-base font-bold text-neutral-900">No items match your search criteria.</p>
              <p className="text-xs text-neutral-600 max-w-sm mx-auto">
                Try widening your price limits, choosing a different location, or clearing search keywords.
              </p>
              <button
                onClick={resetFilters}
                className="inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground transition-all hover:bg-primary-600"
              >
                Clear All Filters
              </button>
            </div>
          )}

        </main>

      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="py-8 text-center text-xs text-neutral-600">Loading marketplace listings...</div>}>
      <SearchContent />
    </Suspense>
  );
}