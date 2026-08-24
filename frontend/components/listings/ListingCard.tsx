import Image from "next/image";
import Link from "next/link";
import { Star } from "lucide-react";
import { ListingSummary } from "@/types";
import { conditionLabel, conditionBadgeClass, formatPrice } from "@/lib/format";
import FavoriteButton from "@/components/listings/FavoriteButton";

export default function ListingCard({ listing }: { listing: ListingSummary }) {
  const image = listing.cover_image_url ?? "https://placehold.co/400x400/e2e8f0/94a3b8?text=No+Image";

  return (
    <Link
      href={`/listings/${listing.id}`}
      className="group block overflow-hidden rounded-2xl border border-neutral-100 bg-surface transition-shadow hover:shadow-md"
    >
      <div className="relative aspect-square w-full overflow-hidden bg-neutral-50">
        <Image src={image} alt={listing.title} fill className="object-cover transition-transform duration-300 group-hover:scale-105" sizes="(max-width: 768px) 50vw, 25vw" />
        <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
          <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${conditionBadgeClass(listing.condition)}`}>
            {conditionLabel(listing.condition)}
          </span>
          {listing.is_featured && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-100 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
              <Star size={11} className="fill-amber-400 text-amber-400" /> Featured
            </span>
          )}
        </div>
        <FavoriteButton
          listingId={listing.id}
          size={16}
          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-surface/90 text-neutral-600 shadow-sm backdrop-blur-sm transition-colors hover:text-primary"
        />
      </div>
      <div className="space-y-1 p-4">
        <h3 className="truncate font-bold text-neutral-900">{listing.title}</h3>
        <p className="truncate text-xs font-medium text-neutral-600">{listing.city}</p>
        <p className="pt-1 text-sm font-black text-primary">{formatPrice(listing.price)}</p>
      </div>
    </Link>
  );
}