"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useMe } from "@/hooks/useAuth";
import { User } from "@/types";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  UploadCloud,
  X,
  Loader2,
  CheckCircle2,
  Clock,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";

interface UploadSignature {
  timestamp: number;
  signature: string;
  api_key: string;
  cloud_name: string;
  folder: string;
}

export default function VerifyIdPage() {
  const { data: user, isLoading: isLoadingMe } = useMe();
  const queryClient = useQueryClient();

  const [number, setNumber] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] ?? null;
    setFile(selected);
    setPreviewUrl(selected ? URL.createObjectURL(selected) : null);
    setError("");
  };

  const removeFile = () => {
    setFile(null);
    setPreviewUrl(null);
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Choose a clear photo of your ID");
      return;
    }
    setIsSubmitting(true);
    setError("");
    try {
      const sig = await api.get<UploadSignature>("/uploads/signature");
      const form = new FormData();
      form.append("file", file);
      form.append("api_key", sig.api_key);
      form.append("timestamp", String(sig.timestamp));
      form.append("signature", sig.signature);
      form.append("folder", sig.folder);

      const upload = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloud_name}/image/upload`, {
        method: "POST",
        body: form,
      });
      if (!upload.ok) {
        const body = await upload.json().catch(() => ({}));
        throw new Error(body?.error?.message ?? "ID photo upload failed");
      }
      const data = await upload.json();

      const updatedUser = await api.post<User>("/users/me/verify-id", {
        national_id_number: number,
        national_id_photo_url: data.secure_url,
      });
      queryClient.setQueryData(["me"], updatedUser);
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit verification");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoadingMe) {
    return <div className="py-20 text-center text-sm font-medium text-neutral-600">Loading…</div>;
  }

  if (!user) {
    return (
      <div className="py-20 text-center space-y-3 max-w-xl mx-auto">
        <p className="text-sm font-bold text-neutral-900">Log in to verify your account.</p>
        <Link href="/login" className="text-sm font-semibold text-primary hover:underline">
          Log in
        </Link>
      </div>
    );
  }

  const status = user.id_verification_status;

  return (
    <div className="py-8 space-y-6 max-w-xl mx-auto">
      <Link
        href="/dashboard/profile/"
        className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 transition-colors hover:text-primary"
      >
        <ArrowLeft size={14} /> Back to Account Settings
      </Link>

      <div>
        <h1 className="text-2xl font-black text-neutral-900 md:text-3xl">Verify your identity</h1>
        <p className="mt-2 text-sm font-medium text-neutral-600">
          Your ID is reviewed by the marketplace team and is never shown publicly. Verified sellers get a badge buyers can see on their listings.
        </p>
      </div>

      {status === "verified" ? (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 p-5">
          <ShieldCheck size={22} className="text-emerald-600 shrink-0" />
          <p className="text-sm font-bold text-emerald-800">Your identity is verified.</p>
        </div>
      ) : status === "pending" && !submitted ? (
        <div className="flex items-center gap-3 rounded-2xl border border-amber-100 bg-amber-50 p-5">
          <Clock size={22} className="text-amber-600 shrink-0" />
          <div>
            <p className="text-sm font-bold text-amber-800">Your ID is under review.</p>
            <p className="text-xs text-amber-700 mt-0.5">This usually doesn&apos;t take long — check back soon.</p>
          </div>
        </div>
      ) : submitted ? (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 p-5">
          <CheckCircle2 size={22} className="text-emerald-600 shrink-0" />
          <p className="text-sm font-bold text-emerald-800">Submitted for review.</p>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-5 rounded-[2rem] border border-neutral-100 bg-surface p-6 shadow-sm">
          {status === "rejected" && (
            <div className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 p-3">
              <AlertCircle size={16} className="text-red-600 shrink-0 mt-0.5" />
              <p className="text-xs font-semibold text-red-700">
                Your last submission wasn&apos;t approved. Double-check the photo is clear and the number matches, then resubmit below.
              </p>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-neutral-900">National ID number</label>
            <input
              required
              type="text"
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              placeholder="Enter the number printed on your ID"
              className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs font-medium text-neutral-900 focus:outline-none focus:border-primary"
            />
          </div>

          {/* Styled dropzone — a bare native <input type="file"> renders as
              near-invisible browser chrome depending on theme/OS, so this
              hides the real input and drives it via a styled label + preview,
              same pattern as the listing-photo upload elsewhere in the app. */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-neutral-900">National ID photo</label>

            {previewUrl ? (
              <div className="relative aspect-video w-full max-w-xs overflow-hidden rounded-2xl border border-neutral-200">
                {/* Regular img — this is a local blob: preview, not eligible for next/image */}
                <img src={previewUrl} alt="ID preview" className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={removeFile}
                  className="absolute top-1.5 right-1.5 p-1 rounded-full bg-neutral-900/70 text-white hover:bg-neutral-900"
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <label className="flex aspect-video w-full max-w-xs cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-neutral-200 bg-neutral-50 text-neutral-600 transition-all hover:border-primary hover:bg-primary-50/50">
                <UploadCloud size={22} />
                <span className="text-xs font-bold">Upload ID Photo</span>
                <span className="text-[10px] text-neutral-500">JPEG, PNG, or WEBP</span>
                <input
                  required
                  accept="image/jpeg,image/png,image/webp"
                  type="file"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {error && <p className="text-xs font-semibold text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3.5 text-sm font-bold text-primary-foreground shadow-sm transition-all hover:bg-primary-600 disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <Loader2 size={16} className="animate-spin" /> Submitting…
              </>
            ) : (
              "Submit for Review"
            )}
          </button>
        </form>
      )}
    </div>
  );
}