"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMe } from "@/hooks/useAuth";
import { useUpdateProfile, useChangePassword } from "@/hooks/useProfile";
import { api } from "@/lib/api";
import { Camera, User, Mail, Phone, MapPin, Lock, Loader2, CheckCircle2, ArrowLeft } from "lucide-react";

const profileSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  city: z.string().min(2, "City is required"),
});

const passwordSchema = z
  .object({
    current_password: z.string().min(1, "Current password is required"),
    new_password: z.string().min(6, "New password must be at least 6 characters"),
    confirm_password: z.string().min(6, "Please confirm your password"),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

type ProfileInput = z.infer<typeof profileSchema>;
type PasswordInput = z.infer<typeof passwordSchema>;

// Matches the flat shape GET /uploads/signature already returns for the
// create-listing photo flow — reusing the same contract, not inventing a
// new one, so there's only ever one signed-upload pattern in the app.
interface UploadSignature {
  timestamp: number;
  signature: string;
  api_key: string;
  cloud_name: string;
  folder: string;
}

export default function ProfileSettingsPage() {
  const { data: user, isLoading: isLoadingMe } = useMe();
  const updateProfile = useUpdateProfile();
  const changePassword = useChangePassword();

  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Profile Form
  const {
    register: registerProfile,
    handleSubmit: handleProfileSubmit,
    formState: { errors: profileErrors },
  } = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    values: {
      name: user?.name ?? "",
      email: user?.email ?? "",
      city: user?.city ?? "Addis Ababa",
    },
  });

  // Password Form
  const {
    register: registerPassword,
    handleSubmit: handlePasswordSubmit,
    reset: resetPasswordForm,
    formState: { errors: passwordErrors },
  } = useForm<PasswordInput>({
    resolver: zodResolver(passwordSchema),
  });

  // Reusing the same signed-upload flow the create-listing form uses.
  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = ""; // allow re-selecting the same file later

    setUploadError(null);
    setIsUploading(true);
    try {
      const sig = await api.get<UploadSignature>("/uploads/signature");

      const formData = new FormData();
      formData.append("file", file);
      formData.append("api_key", sig.api_key);
      formData.append("timestamp", String(sig.timestamp));
      formData.append("signature", sig.signature);
      formData.append("folder", sig.folder);

      const cloudRes = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloud_name}/image/upload`, {
        method: "POST",
        body: formData,
      });
      if (!cloudRes.ok) {
        const body = await cloudRes.json().catch(() => ({}));
        throw new Error(body?.error?.message ?? "Image upload failed");
      }
      const cloudData = await cloudRes.json();

      await updateProfile.mutateAsync({ avatar_url: cloudData.secure_url });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Couldn't upload photo — try again.");
    } finally {
      setIsUploading(false);
    }
  };

  const onUpdateProfile = async (data: ProfileInput) => {
    setProfileSuccess(false);
    try {
      await updateProfile.mutateAsync({
        name: data.name,
        email: data.email ? data.email : undefined,
        city: data.city,
      });
      setProfileSuccess(true);
      setTimeout(() => setProfileSuccess(false), 3000);
    } catch {
      // updateProfile.error below renders the message
    }
  };

  const onChangePassword = async (data: PasswordInput) => {
    setPasswordSuccess(false);
    try {
      await changePassword.mutateAsync({
        current_password: data.current_password,
        new_password: data.new_password,
      });
      setPasswordSuccess(true);
      resetPasswordForm();
      setTimeout(() => setPasswordSuccess(false), 3000);
    } catch {
      // changePassword.error below renders the message
    }
  };

  if (isLoadingMe) {
    return <div className="py-20 text-center text-sm font-medium text-neutral-600">Loading…</div>;
  }

  if (!user) {
    return (
      <div className="py-20 text-center space-y-3 max-w-4xl mx-auto">
        <p className="text-sm font-bold text-neutral-900">Log in to view account settings.</p>
        <Link href="/login" className="text-sm font-semibold text-primary hover:underline">
          Log in
        </Link>
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <Link
        href="/dashboard/"
        className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 transition-colors hover:text-primary mb-6"
      >
        <ArrowLeft size={14} /> Back to Dashboard
      </Link>

      <h1 className="text-2xl font-bold tracking-tight text-neutral-900">Account Settings</h1>
      <p className="mt-1 text-xs text-neutral-500">
        Manage your profile details, avatar, and security preferences.
      </p>
      <Link href="/dashboard/verify-id" className="mt-3 inline-flex rounded-xl border border-primary px-3 py-2 text-xs font-bold text-primary">
        {user?.is_verified ? "Identity verified" : "Verify your identity"}
      </Link>

      <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-3">
        {/* Avatar Sidebar Card */}
        <div className="flex flex-col items-center rounded-3xl border border-neutral-100 bg-white p-6 shadow-sm h-fit text-center">
          <div className="relative group">
            <div className="h-28 w-28 overflow-hidden rounded-full border-2 border-neutral-100 bg-neutral-100 flex items-center justify-center text-neutral-400">
              {user.avatar_url ? (
                <img
                  src={user.avatar_url}
                  alt={user.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <User className="h-12 w-12" />
              )}
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="absolute bottom-0 right-0 flex h-9 w-9 items-center justify-center rounded-full bg-primary text-white shadow-md transition-all hover:bg-primary/90 disabled:opacity-50"
            >
              {isUploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Camera className="h-4 w-4" />
              )}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarChange}
            />
          </div>

          {uploadError && <p className="mt-3 text-[11px] font-medium text-red-500">{uploadError}</p>}

          <h2 className="mt-4 font-bold text-neutral-900">{user.name}</h2>
          <p className="text-xs text-neutral-500">{user.phone}</p>
          <span className="mt-3 inline-flex items-center rounded-full bg-neutral-100 px-3 py-1 text-[11px] font-medium text-neutral-600">
            {user.city || "Addis Ababa"}
          </span>
        </div>

        {/* Forms Container */}
        <div className="space-y-8 md:col-span-2">
          {/* Profile Details Form */}
          <div className="rounded-3xl border border-neutral-100 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-neutral-900">Personal Information</h2>

            {profileSuccess && (
              <div className="mt-4 flex items-center gap-2 rounded-2xl bg-emerald-50 p-3 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Profile updated successfully!
              </div>
            )}

            <form onSubmit={handleProfileSubmit(onUpdateProfile)} className="mt-6 space-y-4">
              {/* Full Name */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700">Full Name</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    {...registerProfile("name")}
                    className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/50 pl-10 pr-4 py-2.5 text-sm transition-colors focus:border-primary focus:bg-white focus:outline-none"
                  />
                </div>
                {profileErrors.name && (
                  <p className="pl-1 text-[11px] font-medium text-red-500">{profileErrors.name.message}</p>
                )}
              </div>

              {/* Phone (Read only) */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700">Phone Number</label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    value={user.phone}
                    disabled
                    className="w-full rounded-2xl border border-neutral-200 bg-neutral-100/70 pl-10 pr-4 py-2.5 text-sm text-neutral-500 cursor-not-allowed"
                  />
                </div>
              </div>

              {/* Email */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700">
                  Email Address <span className="font-normal text-neutral-400">(optional)</span>
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    {...registerProfile("email")}
                    placeholder="name@example.com"
                    className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/50 pl-10 pr-4 py-2.5 text-sm transition-colors focus:border-primary focus:bg-white focus:outline-none"
                  />
                </div>
                {profileErrors.email && (
                  <p className="pl-1 text-[11px] font-medium text-red-500">{profileErrors.email.message}</p>
                )}
              </div>

              {/* City */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700">City</label>
                <div className="relative">
                  <MapPin className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    {...registerProfile("city")}
                    className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/50 pl-10 pr-4 py-2.5 text-sm transition-colors focus:border-primary focus:bg-white focus:outline-none"
                  />
                </div>
                {profileErrors.city && (
                  <p className="pl-1 text-[11px] font-medium text-red-500">{profileErrors.city.message}</p>
                )}
              </div>

              {updateProfile.error && (
                <p className="rounded-xl bg-red-50 p-3 text-center text-xs font-medium text-red-600">
                  {(updateProfile.error as Error).message}
                </p>
              )}

              <button
                type="submit"
                disabled={updateProfile.isPending}
                className="flex items-center justify-center rounded-2xl bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition-all hover:bg-primary/90 disabled:opacity-50"
              >
                {updateProfile.isPending ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving…
                  </span>
                ) : (
                  "Save Changes"
                )}
              </button>
            </form>
          </div>

          {/* Change Password Form */}
          <div className="rounded-3xl border border-neutral-100 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-neutral-900">Change Password</h2>

            {passwordSuccess && (
              <div className="mt-4 flex items-center gap-2 rounded-2xl bg-emerald-50 p-3 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Password updated successfully!
              </div>
            )}

            <form onSubmit={handlePasswordSubmit(onChangePassword)} className="mt-6 space-y-4">
              {/* Current Password */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700">Current Password</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="password"
                    {...registerPassword("current_password")}
                    placeholder="••••••••"
                    className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/50 pl-10 pr-4 py-2.5 text-sm transition-colors focus:border-primary focus:bg-white focus:outline-none"
                  />
                </div>
                {passwordErrors.current_password && (
                  <p className="pl-1 text-[11px] font-medium text-red-500">
                    {passwordErrors.current_password.message}
                  </p>
                )}
              </div>

              {/* New Password */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700">New Password</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="password"
                    {...registerPassword("new_password")}
                    placeholder="••••••••"
                    className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/50 pl-10 pr-4 py-2.5 text-sm transition-colors focus:border-primary focus:bg-white focus:outline-none"
                  />
                </div>
                {passwordErrors.new_password && (
                  <p className="pl-1 text-[11px] font-medium text-red-500">
                    {passwordErrors.new_password.message}
                  </p>
                )}
              </div>

              {/* Confirm Password */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700">Confirm New Password</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="password"
                    {...registerPassword("confirm_password")}
                    placeholder="••••••••"
                    className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/50 pl-10 pr-4 py-2.5 text-sm transition-colors focus:border-primary focus:bg-white focus:outline-none"
                  />
                </div>
                {passwordErrors.confirm_password && (
                  <p className="pl-1 text-[11px] font-medium text-red-500">
                    {passwordErrors.confirm_password.message}
                  </p>
                )}
              </div>

              {changePassword.error && (
                <p className="rounded-xl bg-red-50 p-3 text-center text-xs font-medium text-red-600">
                  {(changePassword.error as Error).message}
                </p>
              )}

              <button
                type="submit"
                disabled={changePassword.isPending}
                className="flex items-center justify-center rounded-2xl bg-neutral-900 px-6 py-2.5 text-sm font-semibold text-white transition-all hover:bg-neutral-800 disabled:opacity-50"
              >
                {changePassword.isPending ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Updating…
                  </span>
                ) : (
                  "Update Password"
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}
