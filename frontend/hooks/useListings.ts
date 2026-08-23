import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import {
  ListingDetail,
  ListingSummary,
  MyListingItem,
  PaginatedListings,
  PaginatedMyListings,
  PaymentInitiateResponse,
  ListingTier,
} from "@/types";
import { mockListings, mockCategories } from "@/lib/mocks/data";

const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS === "true";

export interface ListingFilters {
  q?: string;
  category_id?: string;
  city?: string;
  condition?: string;
  min_price?: number;
  max_price?: number;
  sort?: "newest" | "price_asc" | "price_desc";
  page?: number;
  page_size?: number;
}

function filterMockListings(filters: ListingFilters): PaginatedListings {
  const items = mockListings
    .filter((l) => {
      const q = filters.q?.toLowerCase();
      const matchesQuery = !q || l.title.toLowerCase().includes(q) || l.description.toLowerCase().includes(q);
      const matchesCategory = !filters.category_id || l.category_id === filters.category_id;
      const matchesCity = !filters.city || l.city === filters.city;
      const matchesCondition = !filters.condition || l.condition === filters.condition;
      const matchesMin = filters.min_price === undefined || l.price >= filters.min_price;
      const matchesMax = filters.max_price === undefined || l.price <= filters.max_price;
      return matchesQuery && matchesCategory && matchesCity && matchesCondition && matchesMin && matchesMax;
    })
    .map((l): ListingSummary => ({
      id: l.id,
      title: l.title,
      price: l.price,
      condition: l.condition,
      city: l.city,
      status: l.status,
      created_at: l.created_at,
      cover_image_url: l.images[0]?.url ?? null,
      is_featured: false,
    }));

  if (filters.sort === "price_asc") items.sort((a, b) => a.price - b.price);
  else if (filters.sort === "price_desc") items.sort((a, b) => b.price - a.price);
  else items.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  return { items, total: items.length, page: filters.page ?? 1, page_size: filters.page_size ?? 20 };
}

export function useListings(filters: ListingFilters = {}) {
  return useQuery({
    queryKey: ["listings", filters],
    queryFn: async (): Promise<PaginatedListings> => {
      if (USE_MOCKS) return filterMockListings(filters);
      const params = new URLSearchParams(
        Object.entries(filters).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)])
      ).toString();
      // Trailing slash matters — the backend only registers "/" under the
      // /listings prefix, so a bare "/listings" 307-redirects (fetch follows
      // it fine, but it's a wasted round trip and drops query params on some
      // strict setups).
      return api.get<PaginatedListings>(`/listings/?${params}`);
    },
  });
}

export function useMyListings() {
  return useQuery({
    queryKey: ["listings", "mine"],
    queryFn: async (): Promise<PaginatedMyListings> => {
      if (USE_MOCKS) {
        // No concept of "current user" (or payment/tier) in mock mode —
        // just return everything as already-paid basic listings so the
        // dashboard has something to render locally.
        const items: MyListingItem[] = mockListings.map((l) => ({
          id: l.id,
          title: l.title,
          price: l.price,
          condition: l.condition,
          city: l.city,
          status: l.status,
          tier: "basic",
          payment_status: "paid",
          view_count: l.view_count ?? 0,
          created_at: l.created_at,
          cover_image_url: l.images[0]?.url ?? null,
          is_featured: false,
        }));
        return { items, total: items.length, page: 1, page_size: items.length || 20 };
      }
      // Trailing slash for the same reason as /listings/ above.
      return api.get<PaginatedMyListings>("/listings/mine");
    },
  });
}

export function useListing(id: string) {
  return useQuery({
    queryKey: ["listing", id],
    queryFn: async (): Promise<ListingDetail> => {
      if (USE_MOCKS) {
        const mock = mockListings.find((l) => l.id === id) ?? mockListings[0];
        const category = mockCategories.find((c) => c.id === mock.category_id) ?? mockCategories[0];
        return {
          ...mock,
          address: "",
          category_note: null,
          images: mock.images.map((img) => ({ ...img, public_id: img.id })),
          category,
          seller: { id: mock.seller_id, name: "Mock Seller", phone: "+251900000000", is_verified: true, avg_rating: 4.5 },
          is_featured: false,
        };
      }
      return api.get<ListingDetail>(`/listings/${id}`);
    },
    enabled: !!id,
  });
}

export interface UpdateListingPayload {
  title?: string;
  description?: string;
  price?: number;
  condition?: string;
  category_id?: string;
  city?: string;
  neighborhood?: string;
  address?: string;
  category_note?: string | null;
  status?: string;
}

// Covers every field-level edit — marking sold, editing price/title/etc.
// from the dashboard, or the full edit form.
export function useUpdateListing() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }: { id: string } & UpdateListingPayload) =>
      api.patch<ListingDetail>(`/listings/${id}`, patch),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["listings"] });
      queryClient.invalidateQueries({ queryKey: ["listing", variables.id] });
    },
  });
}

// Appends photos to an EXISTING listing (separate from the ones sent at
// creation time) — used by the edit form. Images still go to Cloudinary
// client-side first; this just persists the resulting url/public_id.
export function useAddListingImages(listingId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (images: { url: string; public_id: string }[]) =>
      api.post(`/listings/${listingId}/images`, images),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["listing", listingId] });
    },
  });
}

export function useDeleteListingImage(listingId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (imageId: string) => api.delete(`/listings/${listingId}/images/${imageId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["listing", listingId] });
    },
  });
}

export function useDeleteListing() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/listings/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["listings"] });
    },
  });
}

export interface CreateListingPayload {
  title: string;
  description: string;
  price: number;
  condition: string;
  category_id: string;
  city: string;
  neighborhood: string;
  address?: string;
  category_note: string | null;
  images: { url: string; public_id: string }[];
  tier: ListingTier;
}

// Does NOT return the listing — the backend creates it in a 'pending
// payment' state (invisible everywhere, including to its own owner) and
// returns a Chapa checkout_url instead. The caller must redirect the
// whole browser there (window.location.href), not client-side route —
// Chapa's hosted checkout is a different origin.
export function useCreateListing() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateListingPayload) => api.post<PaymentInitiateResponse>("/listings/", payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["listings", "mine"] });
    },
  });
}

// For a listing stuck in payment_status 'pending' or 'failed' (Chapa
// hiccup, user abandoned checkout, card declined) — re-initiates payment
// for the SAME listing rather than making the seller redo the whole form.
export function useRetryPayment() {
  return useMutation({
    mutationFn: (listingId: string) =>
      api.post<PaymentInitiateResponse>(`/listings/${listingId}/retry-payment`, {}),
  });
}
