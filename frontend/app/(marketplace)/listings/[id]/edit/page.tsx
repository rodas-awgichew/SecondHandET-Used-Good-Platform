"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useListing, useUpdateListing, useAddListingImages, useDeleteListingImage } from "@/hooks/useListings";
import { useCategories } from "@/hooks/useCategories";
import { useMe } from "@/hooks/useAuth";
import { Condition } from "@/types";
import { ArrowLeft, UploadCloud, X, Loader2, CheckCircle2 } from "lucide-react";

const CONDITIONS: { id: Condition; label: string; desc: string }[] = [
  { id: "brand_new", label: "Brand New", desc: "Never used, original packaging" },
  { id: "lightly_used", label: "Like New", desc: "Minimal signs of wear" },
  { id: "fair", label: "Fair / Used", desc: "Functional with visible wear" },
];

const LOCATIONS = ["Bole", "Kazanchis", "Piazza", "Sarbet", "CMC", "Megenagna", "4 Kilo"];

interface UploadSlot {
  previewUrl: string;
  status: "uploading" | "done" | "error";
  url?: string;
  public_id?: string;
}

interface UploadSignature {
  timestamp: number;
  signature: string;
  api_key: string;
  cloud_name: string;
  folder: string;
}

async function uploadToCloudinary(file: File): Promise<{ url: string; public_id: string }> {
  const sig = await api.get<UploadSignature>("/uploads/signature");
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
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error?.message ?? "Image upload failed");
  }
  const data = await res.json();
  return { url: data.secure_url as string, public_id: data.public_id as string };
}

export default function EditListingPage() {
  const params = useParams();
  const router = useRouter();
  const listingId = params?.id as string;

  const { data: me, isLoading: isLoadingMe } = useMe();
  const { data: listing, isLoading: isLoadingListing } = useListing(listingId);

  if (isLoadingMe || isLoadingListing) {
    return <div className="py-20 text-center text-sm font-medium text-neutral-600">Loading…</div>;
  }

  if (!me) {
    return (
      <div className="py-20 text-center space-y-3 max-w-3xl mx-auto">
        <p className="text-sm font-bold text-neutral-900">Log in to edit this listing.</p>
        <Link href="/login" className="text-sm font-semibold text-primary hover:underline">
          Log in
        </Link>
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="py-20 text-center space-y-3 max-w-3xl mx-auto">
        <p className="text-sm font-bold text-neutral-900">This listing couldn&apos;t be found.</p>
        <Link href="/dashboard/my-listings/" className="text-sm font-semibold text-primary hover:underline">
          Back to My Listings
        </Link>
      </div>
    );
  }

  if (listing.seller.id !== me.id) {
    return (
      <div className="py-20 text-center space-y-3 max-w-3xl mx-auto">
        <p className="text-sm font-bold text-neutral-900">You can only edit your own listings.</p>
        <Link href="/dashboard/my-listings/" className="text-sm font-semibold text-primary hover:underline">
          Back to My Listings
        </Link>
      </div>
    );
  }

  // Delegate to a child component so its form state can be initialized
  // directly from `listing` via useState's lazy initializer — the
  // listing is guaranteed loaded by this point (all the early returns
  // above), so there's no "prefill after the fact" effect needed at all.
  return <EditListingForm listingId={listingId} listing={listing} router={router} />;
}

function EditListingForm({
  listingId,
  listing,
  router,
}: {
  listingId: string;
  listing: NonNullable<ReturnType<typeof useListing>["data"]>;
  router: ReturnType<typeof useRouter>;
}) {
  const { data: categories = [] } = useCategories();
  const updateListing = useUpdateListing();
  const addImages = useAddListingImages(listingId);
  const deleteImage = useDeleteListingImage(listingId);

  const [title, setTitle] = useState(listing.title);
  const [price, setPrice] = useState(String(listing.price));
  const [categoryId, setCategoryId] = useState(listing.category.id);
  const [condition, setCondition] = useState<Condition>(listing.condition);
  const [neighborhood, setNeighborhood] = useState(listing.neighborhood ?? "Bole");
  const [address, setAddress] = useState(listing.address ?? "");
  const [description, setDescription] = useState(listing.description);
  const [categoryNote, setCategoryNote] = useState(listing.category_note ?? "");
  const [newImages, setNewImages] = useState<UploadSlot[]>([]);
  const [deletingImageId, setDeletingImageId] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const selectedCategory = categories.find((c) => c.id === categoryId);
  const isOtherCategory = selectedCategory?.slug === "other" || selectedCategory?.name?.toLowerCase() === "other";

  const existingImageCount = listing?.images.length ?? 0;
  const uploadedNewImages = newImages.filter((img): img is UploadSlot & { url: string; public_id: string } => img.status === "done");
  const isUploadingImages = newImages.some((img) => img.status === "uploading");
  const totalImageSlots = existingImageCount + newImages.length;

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const remaining = 10 - existingImageCount - newImages.length;
    const filesArray = Array.from(e.target.files).slice(0, Math.max(remaining, 0));
    e.target.value = "";

    const startIndex = newImages.length;
    const newSlots: UploadSlot[] = filesArray.map((file) => ({
      previewUrl: URL.createObjectURL(file),
      status: "uploading",
    }));
    setNewImages((prev) => [...prev, ...newSlots]);

    filesArray.forEach(async (file, i) => {
      const slotIndex = startIndex + i;
      try {
        const { url, public_id } = await uploadToCloudinary(file);
        setNewImages((prev) => prev.map((slot, idx) => (idx === slotIndex ? { ...slot, status: "done", url, public_id } : slot)));
      } catch {
        setNewImages((prev) => prev.map((slot, idx) => (idx === slotIndex ? { ...slot, status: "error" } : slot)));
      }
    });
  };

  const removeNewImage = (index: number) => {
    setNewImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDeleteExistingImage = (imageId: string) => {
    setDeletingImageId(imageId);
    deleteImage.mutate(imageId, { onSettled: () => setDeletingImageId(null) });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryId) return;
    setSaveSuccess(false);

    try {
      await updateListing.mutateAsync({
        id: listingId,
        title,
        description,
        price: parseFloat(price),
        condition,
        category_id: categoryId,
        neighborhood,
        address: address.trim() || undefined,
        category_note: isOtherCategory && categoryNote ? categoryNote : null,
      });

      if (uploadedNewImages.length > 0) {
        await addImages.mutateAsync(uploadedNewImages.map(({ url, public_id }) => ({ url, public_id })));
        setNewImages([]);
      }

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch {
      // updateListing.error / addImages.error render below
    }
  };

  return (
    <div className="py-8 space-y-8 max-w-3xl mx-auto">
      <div className="space-y-2">
        <Link
          href="/dashboard/my-listings/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 transition-colors hover:text-primary mb-2"
        >
          <ArrowLeft size={14} /> Back to My Listings
        </Link>
        <h1 className="text-2xl font-black text-neutral-900 md:text-3xl">Edit Listing</h1>
        <p className="text-xs font-medium text-neutral-600">
          Update the details below — this won&apos;t require paying again.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Photos */}
        <div className="rounded-[2rem] border border-neutral-100 bg-surface p-6 shadow-sm space-y-4">
          <div>
            <h2 className="text-sm font-bold text-neutral-900">Photos (Up to 10)</h2>
            <p className="text-xs text-neutral-600">Remove old photos or add new ones.</p>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
            {listing.images.map((img) => (
              <div key={img.id} className="relative aspect-square rounded-2xl overflow-hidden border border-neutral-200 group">
                <img src={img.url} alt={listing.title} className="w-full h-full object-cover" />
                {deletingImageId === img.id && (
                  <div className="absolute inset-0 flex items-center justify-center bg-neutral-900/40">
                    <Loader2 size={18} className="text-white animate-spin" />
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => handleDeleteExistingImage(img.id)}
                  disabled={deletingImageId !== null}
                  className="absolute top-1 right-1 p-1 rounded-full bg-neutral-900/70 text-white opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-50"
                >
                  <X size={12} />
                </button>
              </div>
            ))}

            {newImages.map((img, index) => (
              <div key={`new-${index}`} className="relative aspect-square rounded-2xl overflow-hidden border border-neutral-200 group">
                <img src={img.previewUrl} alt="New upload" className="w-full h-full object-cover" />
                {img.status === "uploading" && (
                  <div className="absolute inset-0 flex items-center justify-center bg-neutral-900/40">
                    <Loader2 size={18} className="text-white animate-spin" />
                  </div>
                )}
                {img.status === "error" && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-red-900/60 text-white">
                    <X size={16} />
                    <span className="text-[9px] font-bold">Failed</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => removeNewImage(index)}
                  className="absolute top-1 right-1 p-1 rounded-full bg-neutral-900/70 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <X size={12} />
                </button>
              </div>
            ))}

            {totalImageSlots < 10 && (
              <label className="aspect-square rounded-2xl border-2 border-dashed border-neutral-200 bg-neutral-50 flex flex-col items-center justify-center gap-1 cursor-pointer hover:border-primary hover:bg-primary-50/50 transition-all text-neutral-600">
                <UploadCloud size={20} className="text-neutral-600" />
                <span className="text-[11px] font-bold">Add Photo</span>
                <input type="file" accept="image/*" multiple onChange={handleImageUpload} className="hidden" />
              </label>
            )}
          </div>

          {addImages.isError && (
            <p className="text-xs font-semibold text-red-600">
              {(addImages.error as Error).message || "Couldn't save new photos — try again."}
            </p>
          )}
          {deleteImage.isError && (
            <p className="text-xs font-semibold text-red-600">
              {(deleteImage.error as Error).message || "Couldn't remove that photo — try again."}
            </p>
          )}
        </div>

        {/* Details */}
        <div className="rounded-[2rem] border border-neutral-100 bg-surface p-6 shadow-sm space-y-6">
          <h2 className="text-sm font-bold text-neutral-900">Item Details</h2>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-neutral-900">Title</label>
            <input
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs font-medium text-neutral-900 focus:outline-none focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-neutral-900">Price (ETB)</label>
              <input
                type="number"
                required
                min={0.01}
                step="0.01"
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
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
            </div>
          </div>

          {isOtherCategory && (
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-neutral-900">What kind of item is this?</label>
              <input
                type="text"
                maxLength={200}
                value={categoryNote}
                onChange={(e) => setCategoryNote(e.target.value)}
                className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs font-medium text-neutral-900 focus:outline-none focus:border-primary"
              />
            </div>
          )}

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

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-neutral-900">Location Hub</label>
            <select
              value={neighborhood}
              onChange={(e) => setNeighborhood(e.target.value)}
              className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs font-medium text-neutral-900 focus:outline-none focus:border-primary"
            >
              {LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>{loc}, Addis Ababa</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-neutral-900">
              Street Address / Landmark <span className="font-normal text-neutral-500">(optional)</span>
            </label>
            <input
              type="text"
              maxLength={200}
              placeholder="e.g. Near Edna Mall, behind the gas station"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs font-medium text-neutral-900 focus:outline-none focus:border-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-neutral-900">Description</label>
            <textarea
              rows={4}
              required
              minLength={10}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs font-medium text-neutral-900 focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        {saveSuccess && (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-emerald-100 bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">
            <CheckCircle2 size={16} /> Changes saved.
          </div>
        )}

        {updateListing.isError && (
          <p className="text-xs font-semibold text-red-600 text-center">
            {(updateListing.error as Error).message || "Couldn't save changes — try again."}
          </p>
        )}

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={updateListing.isPending || isUploadingImages}
            className="flex-1 py-4 rounded-2xl bg-primary text-sm font-bold text-primary-foreground shadow-sm hover:bg-primary-600 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {updateListing.isPending
              ? "Saving…"
              : isUploadingImages
              ? "Uploading photos..."
              : "Save Changes"}
          </button>
          <button
            type="button"
            onClick={() => router.push("/dashboard/my-listings/")}
            className="px-6 py-4 rounded-2xl border border-neutral-200 text-sm font-bold text-neutral-700 hover:bg-neutral-50 transition-all"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}