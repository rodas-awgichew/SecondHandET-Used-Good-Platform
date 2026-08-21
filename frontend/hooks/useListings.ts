import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { ListingDetail, ListingSummary, PaginatedListings, PaymentInitiateResponse } from "@/types";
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
      return api.get<PaginatedListings>(`/listings/?${params}`);
    },
  });
}

export function useMyListings() {
  return useQuery({
    queryKey: ["listings", "mine"],
    queryFn: async (): Promise<ListingSummary[]> => {
      if (USE_MOCKS) {
        // No concept of "current user" in mock mode — just return everything
        // so the dashboard has something to render locally.
        return mockListings.map((l): ListingSummary => ({
          id: l.id,
          title: l.title,
          price: l.price,
          condition: l.condition,
          city: l.city,
          status: l.status,
          payment_status: "paid",
          tier: "basic",
          view_count: l.view_count,
          created_at: l.created_at,
          cover_image_url: l.images[0]?.url ?? null,
        }));
      }

      const response = await api.get<{ items?: ListingSummary[] }>("/listings/mine");
      return Array.isArray(response.items) ? response.items : [];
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
          category_note: null,
          images: mock.images.map((img) => ({ ...img, public_id: img.id })),
          category,
          seller: { id: mock.seller_id, name: "Mock Seller", phone: "+251900000000", is_verified: true, avg_rating: 4.5 },
        };
      }
      return api.get<ListingDetail>(`/listings/${id}`);
    },
    enabled: !!id,
  });
}

// Covers "mark as sold/active" and other partial edits from the dashboard.
export function useUpdateListing() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }: { id: string } & Partial<Pick<ListingDetail, "status" | "title" | "price">>) =>
      api.patch<ListingDetail>(`/listings/${id}`, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["listings"] });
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

export function useRetryPayment() {
  return useMutation({
    mutationFn: (listingId: string) =>
      api.post<PaymentInitiateResponse>(`/listings/${listingId}/retry-payment`),
  });
}