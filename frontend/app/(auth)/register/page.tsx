"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { registerSchema, RegisterInput } from "@/lib/schemas";
import { useRegister, useLogin } from "@/hooks/useAuth";
import { User, Phone, Mail, Lock, MapPin, Loader2, Eye, EyeOff } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

export default function RegisterPage() {
  const router = useRouter();
  const registerUser = useRegister();
  const login = useLogin();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterInput>({ resolver: zodResolver(registerSchema) });

  const onSubmit = async (data: RegisterInput) => {
    try {
      // Backend expects email to be either a valid address or omitted —
      // an empty string fails EmailStr validation, so drop it if blank.
      const payload = { ...data, email: data.email ? data.email : undefined };
      await registerUser.mutateAsync(payload);
      await login.mutateAsync({ identifier: data.phone, password: data.password });
      router.push("/");
    } catch {
      // Handled by mutation error state below
    }
  };

  const isLoading = registerUser.isPending || login.isPending;

  return (
    <div className="flex min-h-[calc(100vh-140px)] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-neutral-100 bg-white p-8 shadow-sm">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
            Create an account
          </h1>
          <p className="mt-1.5 text-xs text-neutral-500">
            Join the marketplace to buy, sell, and discover items.
          </p>
        </div>

        {/* Google OAuth Button */}
        <a
          href={`${API_URL}/auth/oauth/google/login`}
          className="mt-6 flex w-full items-center justify-center gap-3 rounded-2xl border border-neutral-200 bg-white py-2.5 text-sm font-semibold text-neutral-700 transition-all hover:bg-neutral-50 hover:shadow-sm"
        >
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.9c1.7-1.57 2.7-3.88 2.7-6.62Z"
            />
            <path
              fill="#34A853"
              d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.9-2.26c-.8.54-1.83.86-3.06.86-2.35 0-4.34-1.59-5.05-3.72H.95v2.33A9 9 0 0 0 9 18Z"
            />
            <path
              fill="#FBBC05"
              d="M3.95 10.7A5.4 5.4 0 0 1 3.67 9c0-.59.1-1.17.28-1.7V4.97H.95A9 9 0 0 0 0 9c0 1.45.35 2.83.95 4.03l3-2.33Z"
            />
            <path
              fill="#EA4335"
              d="M9 3.58c1.32 0 2.51.46 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .95 4.97l3 2.33C4.66 5.17 6.65 3.58 9 3.58Z"
            />
          </svg>
          Continue with Google
        </a>

        {/* Separator Divider */}
        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-neutral-100" />
          <span className="text-[11px] font-medium tracking-wider text-neutral-400 uppercase">
            or
          </span>
          <div className="h-px flex-1 bg-neutral-100" />
        </div>

        {/* Registration Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Full Name */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-neutral-700">Full Name</label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                {...register("name")}
                placeholder="Abebe Bikila"
                className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/50 pl-10 pr-4 py-2.5 text-sm transition-colors focus:border-primary focus:bg-white focus:outline-none"
              />
            </div>
            {errors.name && (
              <p className="pl-1 text-[11px] font-medium text-red-500">{errors.name.message}</p>
            )}
          </div>

          {/* Phone */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-neutral-700">Phone Number</label>
            <div className="relative">
              <Phone className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                {...register("phone")}
                placeholder="0911234567"
                className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/50 pl-10 pr-4 py-2.5 text-sm transition-colors focus:border-primary focus:bg-white focus:outline-none"
              />
            </div>
            {errors.phone && (
              <p className="pl-1 text-[11px] font-medium text-red-500">{errors.phone.message}</p>
            )}
          </div>

          {/* Email */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-neutral-700">
              Email <span className="font-normal text-neutral-400">(optional)</span>
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                {...register("email")}
                placeholder="name@example.com"
                className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/50 pl-10 pr-4 py-2.5 text-sm transition-colors focus:border-primary focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Password with Toggle */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-neutral-700">Password</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                type={showPassword ? "text" : "password"}
                {...register("password")}
                placeholder="••••••••"
                className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/50 pl-10 pr-10 py-2.5 text-sm transition-colors focus:border-primary focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 focus:outline-none"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="pl-1 text-[11px] font-medium text-red-500">{errors.password.message}</p>
            )}
          </div>

          {/* City */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-neutral-700">City</label>
            <div className="relative">
              <MapPin className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                {...register("city")}
                defaultValue="Addis Ababa"
                className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/50 pl-10 pr-4 py-2.5 text-sm transition-colors focus:border-primary focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Backend Error Banner */}
          {(registerUser.error || login.error) && (
            <p className="rounded-xl bg-red-50 p-3 text-center text-xs font-medium text-red-600">
              {(registerUser.error ?? login.error)?.message}
            </p>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isLoading}
            className="mt-2 flex w-full items-center justify-center rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground transition-all hover:bg-primary/90 hover:shadow-md disabled:opacity-50"
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Creating account…
              </span>
            ) : (
              "Register"
            )}
          </button>
        </form>

        {/* Login Footer Link */}
        <p className="mt-6 text-center text-xs text-neutral-500">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}