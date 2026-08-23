"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMe } from "@/hooks/useAuth";
import { ListingSummary } from "@/types";

// Buyer-only — never exposed on a listing's public/seller-facing data,
// per the "saved listings stay private to the buyer" decision.
export function useFavorites() {
  const { data: me } = useMe();
  return useQuery({
    queryKey: ["favorites"],
    queryFn: () => api.get<ListingSummary[]>("/favorites"),
    enabled: !!me, // no point calling this while logged out
  });
}

export function useIsFavorited(listingId: string) {
  const { data: favorites = [] } = useFavorites();
  return favorites.some((f) => f.id === listingId);
}

export function useToggleFavorite() {
  const queryClient = useQueryClient();

  const add = useMutation({
    mutationFn: (listingId: string) => api.post(`/favorites/${listingId}`, {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["favorites"] }),
  });

  const remove = useMutation({
    mutationFn: (listingId: string) => api.delete(`/favorites/${listingId}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["favorites"] }),
  });

  return {
    toggle: (listingId: string, isCurrentlyFavorited: boolean) =>
      isCurrentlyFavorited ? remove.mutate(listingId) : add.mutate(listingId),
    isPending: add.isPending || remove.isPending,
  };
}