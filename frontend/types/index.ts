export type Condition = "brand_new" | "lightly_used" | "fair";
export type ListingStatus = "active" | "sold" | "flagged";
export type ListingTier = "basic" | "featured";
export type ListingPaymentStatus = "pending" | "paid" | "failed";

export interface ListingImage {
  id: string;
  url: string;
  public_id: string;
  order: number;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
}

export interface Listing {
  id: string;
  seller_id: string;
  title: string;
  description: string;
  price: number;
  condition: Condition;
  category_id: string;
  category_note?: string | null;
  city: string;
  neighborhood: string | null;
  status: ListingStatus;
  view_count: number;
  created_at: string;
  cover_image_url: string | null;
  images: ListingImage[];
  category?: Category;
  seller?: { id: string; name: string; is_verified: boolean; avg_rating: number | null };
}

// GET /listings (browse/search) — one item, matches backend's ListingListItem
export interface ListingSummary {
  id: string;
  title: string;
  price: number;
  condition: Condition;
  city: string;
  status: ListingStatus;
  created_at: string;
  cover_image_url: string | null;
  is_featured: boolean;
}

export interface PaginatedListings {
  items: ListingSummary[];
  total: number;
  page: number;
  page_size: number;
}

// GET /listings/mine — a different, richer shape than ListingSummary
// (adds tier/payment_status/is_featured, and is paginated) since this is
// the seller's own dashboard, not the public browse grid. Unlike public
// search, this includes unpaid drafts and every status.
export interface MyListingItem {
  id: string;
  title: string;
  price: number;
  condition: Condition;
  city: string;
  status: ListingStatus;
  tier: ListingTier;
  payment_status: ListingPaymentStatus;
  view_count: number;
  created_at: string;
  cover_image_url: string | null;
  is_featured: boolean;
}

export interface PaginatedMyListings {
  items: MyListingItem[];
  total: number;
  page: number;
  page_size: number;
}

// Returned by POST /listings/ and POST /listings/{id}/retry-payment —
// NOT the listing itself. The frontend must do a full-page redirect
// (window.location.href) to checkout_url; there is no listing to show
// yet because it isn't paid/visible until Chapa confirms payment.
export interface PaymentInitiateResponse {
  listing_id: string;
  tx_ref: string;
  checkout_url: string;
  amount: number;
  tier: ListingTier;
}

export type PaymentStatus = "pending" | "success" | "failed";

// POST /payments/verify response
export interface VerifyPaymentResponse {
  status: PaymentStatus;
  listing_id: string | null;
  tx_ref: string;
}

// GET /listings/{id} — matches backend's ListingDetail.
// Note: the backend does NOT return seller_id, category_id, or
// cover_image_url on this endpoint — only the nested category/seller
// objects. Use listing.category / listing.seller.id instead.
export interface ListingDetail {
  id: string;
  title: string;
  description: string;
  price: number;
  condition: Condition;
  category_note: string | null;
  city: string;
  neighborhood: string | null;
  address: string | null;
  status: ListingStatus;
  view_count: number;
  created_at: string;
  images: ListingImage[];
  category: Category;
  seller: { id: string; name: string; phone: string; is_verified: boolean; avg_rating: number | null };
  is_featured: boolean;
}

export interface User {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  city: string | null;
  is_verified: boolean;
  is_admin: boolean;
  avg_rating: number | null;
  id_verification_status: "not_submitted" | "pending" | "verified" | "rejected";
  avatar_url?: string | null;
}
