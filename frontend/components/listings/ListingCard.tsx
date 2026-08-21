import Image from "next/image";
import Link from "next/link";
import { ListingSummary } from "@/types";
import { conditionLabel, conditionBadgeClass, formatPrice } from "@/lib/format";

export default function ListingCard({ listing }: { listing: ListingSummary }) {
  const imageUrl = listing.cover_image_url || "https://placehold.co/500x500/e8efe9/1f5f4a?text=Item";

  return (
    <Link
      href={`/listings/${listing.id}`}
      className="group block overflow-hidden rounded-2xl border border-neutral-100 bg-surface transition-shadow hover:shadow-md"
    >
      <div className="relative aspect-square w-full overflow-hidden bg-neutral-50">
      


<Image 
  src={imageUrl} 
  alt={listing.title} 
  fill 
  className="object-cover transition-transform duration-300 group-hover:scale-105" 
  sizes="(max-width: 768px) 50vw, 25vw" 
/>
        <span className={`absolute left-3 top-3 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${conditionBadgeClass(listing.condition)}`}>
          {conditionLabel(listing.condition)}
        </span>
      </div>
      <div className="space-y-1 p-4">
        <h3 className="truncate font-bold text-neutral-900">{listing.title}</h3>
        <p className="truncate text-xs font-medium text-neutral-600">{listing.city}</p>
        <p className="pt-1 text-sm font-black text-primary">{formatPrice(listing.price)}</p>
      </div>
    </Link>
  );
}