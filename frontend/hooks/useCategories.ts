import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Category } from "@/types";
import { mockCategories } from "@/lib/mocks/data";

const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS === "true";

export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: async (): Promise<Category[]> => {
      if (USE_MOCKS) return mockCategories;
    
      return api.get<Category[]>("/categories/");
    },
    staleTime: 5 * 60 * 1000, 
  });
}