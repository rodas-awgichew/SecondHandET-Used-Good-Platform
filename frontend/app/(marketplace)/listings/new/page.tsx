// app/(marketplace)/listings/new/page.tsx
"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useCategories } from "@/hooks/useCategories";
import { useMe } from "@/hooks/useAuth";
import { Condition, ListingTier, PaymentInitiateResponse } from "@/types";
import { 
  ArrowLeft, 
  UploadCloud, 
  X, 
  Loader2,
  AlertCircle
} from "lucide-react";

const CONDITIONS: { id: Condition; label: string; desc: string }[] = [
  { id: "brand_new", label: "Brand New", desc: "Never used, original packaging" },
  { id: "lightly_used", label: "Like New", desc: "Minimal signs of wear" },
  { id: "fair", label: "Fair / Used", desc: "Functional with visible wear" },
];

const LOCATIONS = ["Bole", "Kazanchis", "Piazza", "Sarbet", "CMC", "Megenagna", "4 Kilo"];

interface UploadSlot {
  id: string;
  previewUrl: string;
  status: "uploading" | "done" | "error";
  url?: string;
  public_id?: string;
  error?: string;
}

interface UploadSignature {
  timestamp: number;
  signature: string;
  api_key: string;
  cloud_name: string;
  folder: string;
}

// Uploads a single file straight to Cloudinary using a freshly-fetched
// signature from our backend (GET /uploads/signature) — the backend never
// touches the image bytes, it only ever mints a short-lived signed upload.
async function uploadToCloudinary(file: File): Promise<{ url: string; public_id: string }> {
  const sig = await api.get<UploadSignature>("/uploads/signature");

  if (!sig.cloud_name || !sig.api_key || !sig.signature || !sig.timestamp || !sig.folder) {
    throw new Error("Upload service is not configured correctly.");
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", sig.api_key);
  formData.append("timestamp", String(sig.timestamp));
  formData.append("signature", sig.signature);
  formData.append("folder", sig.folder);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloud_name}/image/upload`, {
    method: "POST",
    body: formData,
  });

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body?.error?.message ?? `Image upload failed (${res.status})`);
  }

  if (!body.secure_url || !body.public_id) {
    throw new Error("Cloudinary returned an incomplete upload response.");
  }

  return { url: body.secure_url as string, public_id: body.public_id as string };
}

export default function CreateListingPage() {
  const { data: me, isLoading: isLoadingMe } = useMe();
  const { data: categories = [] } = useCategories();

  // Form State
  const [images, setImages] = useState<UploadSlot[]>([]);
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [condition, setCondition] = useState<Condition>("lightly_used");
  const [neighborhood, setNeighborhood] = useState("Bole");
  const [description, setDescription] = useState("");
  const [categoryNote, setCategoryNote] = useState("");
  const [tier, setTier] = useState<ListingTier>("basic");

  const selectedCategory = categories.find((c) => c.id === categoryId);
  const isOtherCategory = selectedCategory?.slug === "other" || selectedCategory?.name?.toLowerCase() === "other";

  const createListing = useMutation({
    mutationFn: (payload: {
      title: string;
      description: string;
      price: number;
      condition: Condition;
      category_id: string;
      city: string;
      neighborhood: string;
      category_note: string | null;
      images: { url: string; public_id: string }[];
      tier: ListingTier;
    }) => api.post<PaymentInitiateResponse>("/listings/", payload),
    onSuccess: (payment) => {
      window.location.href = payment.checkout_url;
    },
  });

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const filesArray = Array.from(e.target.files).slice(0, 5 - images.length);
    e.target.value = ""; // allow re-selecting the same file later

    // Show local previews immediately, upload each in the background.
    const newSlots: UploadSlot[] = filesArray.map((file) => ({
      id: crypto.randomUUID(),
      previewUrl: URL.createObjectURL(file),
      status: "uploading",
    }));
    setImages((prev) => [...prev, ...newSlots].slice(0, 5));

    filesArray.forEach(async (file, i) => {
      const slotId = newSlots[i].id;
      try {
        const { url, public_id } = await uploadToCloudinary(file);
        setImages((prev) =>
          prev.map((slot) => (slot.id === slotId ? { ...slot, status: "done", url, public_id } : slot))
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : "Image upload failed.";
        setImages((prev) =>
          prev.map((slot) => (slot.id === slotId ? { ...slot, status: "error", error: message } : slot))
        );
      }
    });
  };

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const uploadedImages = images.filter((img): img is UploadSlot & { url: string; public_id: string } => img.status === "done");
  const isUploadingImages = images.some((img) => img.status === "uploading");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryId) return;

    createListing.mutate({
      title,
      description,
      price: parseFloat(price),
      condition,
      category_id: categoryId,
      city: "Addis Ababa",
      neighborhood,
      category_note: isOtherCategory && categoryNote ? categoryNote : null,
      images: uploadedImages.map(({ url, public_id }) => ({ url, public_id })),
      tier,
    });
  };

  if (isLoadingMe) {
    return <div className="py-20 text-center text-sm font-medium text-neutral-600">Loading…</div>;
  }

  if (!me) {
    return (
      <div className="py-20 text-center space-y-3 max-w-3xl mx-auto">
        <p className="text-sm font-bold text-neutral-900">Log in to post an item.</p>
        <Link href="/login" className="text-sm font-semibold text-primary hover:underline">
          Log in
        </Link>
      </div>
    );
  }

  return (
    <div className="py-8 space-y-8 max-w-3xl mx-auto">
      
      {/* Header */}
      <div className="space-y-2">
        <Link
          href="/dashboard/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 transition-colors hover:text-primary mb-2"
        >
          <ArrowLeft size={14} /> Back to Dashboard
        </Link>
        <h1 className="text-2xl font-black text-neutral-900 md:text-3xl">
          Post an Item
        </h1>
        <p className="text-xs font-medium text-neutral-600">
          List your pre-owned goods for thousands of buyers across Addis Ababa.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        
        {/* Section 1: Photos */}
        <div className="rounded-[2rem] border border-neutral-100 bg-surface p-6 shadow-sm space-y-4">
          <div>
            <h2 className="text-sm font-bold text-neutral-900">Photos (Up to 5)</h2>
            <p className="text-xs text-neutral-600">Add clear shots of your item from multiple angles.</p>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
            {images.map((img, index) => (
              <div key={img.id} className="relative aspect-square rounded-2xl overflow-hidden border border-neutral-200 group">
                <img src={img.previewUrl} alt={`Preview ${index}`} className="w-full h-full object-cover" />
                {img.status === "uploading" && (
                  <div className="absolute inset-0 flex items-center justify-center bg-neutral-900/40">
                    <Loader2 size={18} className="text-white animate-spin" />
                  </div>
                )}
                {img.status === "error" && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-red-900/60 text-white">
                    <AlertCircle size={16} />
                    <span className="px-1 text-center text-[9px] font-bold">{img.error ?? "Failed"}</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => removeImage(index)}
                  className="absolute top-1 right-1 p-1 rounded-full bg-neutral-900/70 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <X size={12} />
                </button>
              </div>
            ))}

            {images.length < 5 && (
              <label className="aspect-square rounded-2xl border-2 border-dashed border-neutral-200 bg-neutral-50 flex flex-col items-center justify-center gap-1 cursor-pointer hover:border-primary hover:bg-primary-50/50 transition-all text-neutral-600">
                <UploadCloud size={20} className="text-neutral-600" />
                <span className="text-[11px] font-bold">Add Photo</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
            )}
          </div>
        </div>

        {/* Section 2: Details */}
        <div className="rounded-[2rem] border border-neutral-100 bg-surface p-6 shadow-sm space-y-6">
          <h2 className="text-sm font-bold text-neutral-900">Item Details</h2>

          {/* Title */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-neutral-900">Title</label>
            <input
              type="text"
              required
              minLength={3}
              placeholder="e.g. Sony WH-1000XM4 Wireless Headphones"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs font-medium text-neutral-900 focus:outline-none focus:border-primary"
            />
          </div>

          {/* Price & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-neutral-900">Price (ETB)</label>
              <input
                type="number"
                required
                min={0.01}
                step="0.01"
                placeholder="18,500"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs font-medium text-neutral-900 focus:outline-none focus:border-primary"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-neutral-900">Category</label>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs font-medium text-neutral-900 focus:outline-none focus:border-primary"
              >
                <option value="">Select Category</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Category note — only meaningful for "Other" */}
          {isOtherCategory && (
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-neutral-900">What kind of item is this?</label>
              <input
                type="text"
                maxLength={200}
                placeholder="Briefly describe what it actually is"
                value={categoryNote}
                onChange={(e) => setCategoryNote(e.target.value)}
                className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs font-medium text-neutral-900 focus:outline-none focus:border-primary"
              />
            </div>
          )}

          {/* Condition Radio Pills */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-neutral-900">Condition</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {CONDITIONS.map((cond) => (
                <button
                  type="button"
                  key={cond.id}
                  onClick={() => setCondition(cond.id)}
                  className={`p-3 rounded-2xl border text-left space-y-1 transition-all ${
                    condition === cond.id
                      ? "border-primary bg-primary-50/50 ring-1 ring-primary"
                      : "border-neutral-200 hover:border-neutral-300"
                  }`}
                >
                  <p className="text-xs font-bold text-neutral-900">{cond.label}</p>
                  <p className="text-[10px] text-neutral-600">{cond.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Location Hub */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-neutral-900">Location Hub</label>
            <select
              value={neighborhood}
              onChange={(e) => setNeighborhood(e.target.value)}
              className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs font-medium text-neutral-900 focus:outline-none focus:border-primary"
            >
              {LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}, Addis Ababa
                </option>
              ))}
            </select>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-neutral-900">Description</label>
            <textarea
              rows={4}
              required
              minLength={10}
              placeholder="Describe flaws, included accessories, purchase date..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs font-medium text-neutral-900 focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        {/* Section 3: Listing plan */}
        <div className="rounded-[2rem] border border-neutral-100 bg-surface p-6 shadow-sm space-y-4">
          <div>
            <h2 className="text-sm font-bold text-neutral-900">Choose a listing plan</h2>
            <p className="text-xs text-neutral-600">Payment is required before your item appears in the marketplace.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {([
              { id: "basic" as const, name: "Basic", price: "100 ETB", detail: "Standard marketplace listing" },
              { id: "featured" as const, name: "Featured", price: "250 ETB", detail: "Featured placement for 14 days" },
            ]).map((plan) => (
              <button
                type="button"
                key={plan.id}
                onClick={() => setTier(plan.id)}
                className={`rounded-2xl border p-4 text-left transition-all ${tier === plan.id ? "border-primary bg-primary-50/50 ring-1 ring-primary" : "border-neutral-200 hover:border-neutral-300"}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-bold text-neutral-900">{plan.name}</span>
                  <span className="text-sm font-black text-primary">{plan.price}</span>
                </div>
                <p className="mt-1 text-xs font-medium text-neutral-600">{plan.detail}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Buyers reach you via the phone number on your account — same
            number used by the "Call Seller" button on the listing detail
            page — so there's no separate per-listing contact method to
            configure here. */}
        <p className="text-xs text-neutral-600 text-center">
          Buyers will contact you using the phone number on your account.
        </p>

        {createListing.isError && (
          <p className="text-xs font-semibold text-red-600 text-center">
            {(createListing.error as Error).message || "Couldn't publish this listing — try again."}
          </p>
        )}

        {/* Submit Action */}
        <button
          type="submit"
          disabled={createListing.isPending || isUploadingImages}
          className="w-full py-4 rounded-2xl bg-primary text-sm font-bold text-primary-foreground shadow-sm hover:bg-primary-600 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {createListing.isPending
            ? "Publishing Listing..."
            : isUploadingImages
            ? "Uploading photos..."
            : "Publish Item"}
        </button>

      </form>
    </div>
  );
}