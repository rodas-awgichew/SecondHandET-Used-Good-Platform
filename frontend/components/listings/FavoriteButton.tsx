"use client";

import { Heart } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMe } from "@/hooks/useAuth";
import { useIsFavorited, useToggleFavorite } from "@/hooks/useFavorites";

interface FavoriteButtonProps {
  listingId: string;
  className?: string;
  size?: number;
}

export default function FavoriteButton({ listingId, className = "", size = 18 }: FavoriteButtonProps) {
  const router = useRouter();
  const { data: me } = useMe();
  const isFavorited = useIsFavorited(listingId);
  const { toggle, isPending } = useToggleFavorite();

  const handleClick = (e: React.MouseEvent) => {
    // Cards wrap this in a <Link> to the listing — don't navigate when
    // the user just wants to toggle the heart.
    e.preventDefault();
    e.stopPropagation();

    if (!me) {
      router.push("/login");
      return;
    }
    toggle(listingId, isFavorited);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending}
      aria-label={isFavorited ? "Remove from favorites" : "Save to favorites"}
      aria-pressed={isFavorited}
      className={className}
    >
      <Heart size={size} className={isFavorited ? "fill-primary text-primary" : ""} />
    </button>
  );
}