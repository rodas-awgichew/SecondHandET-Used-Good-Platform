"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, LoginInput } from "@/lib/schemas";
import { useLogin } from "@/hooks/useAuth";
import { Mail, Lock, Loader2, AlertCircle, Eye, EyeOff } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const oauthError = searchParams?.get("error") === "oauth_failed";
  const login = useLogin();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (data: LoginInput) => {
    try {
      await login.mutateAsync(data);
      router.push("/");
    } catch {
      // login.error state handles rendering the error message
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-140px)] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-neutral-100 bg-white p-8 shadow-sm">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
            Welcome back
          </h1>
          <p className="mt-1.5 text-xs text-neutral-500">
            Enter your credentials to access your account.
          </p>
        </div>

        {/* OAuth Banner Error */}
        {oauthError && (
          <div className="mt-6 flex items-start gap-2.5 rounded-2xl bg-red-50 p-3.5 text-xs font-medium text-red-600">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-500 mt-0.5" />
            <span>
              Google sign-in didn&apos;t go through. Try again, or log in with your phone or email below.
            </span>
          </div>
        )}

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

        {/* Login Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Phone or Email Field */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-neutral-700">
              Phone or email
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                {...register("identifier")}
                placeholder="0911234567 or name@example.com"
                className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/50 pl-10 pr-4 py-2.5 text-sm transition-colors focus:border-primary focus:bg-white focus:outline-none"
              />
            </div>
            {errors.identifier && (
              <p className="pl-1 text-[11px] font-medium text-red-500">
                {errors.identifier.message}
              </p>
            )}
          </div>

          {/* Password Field with Toggle */}
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-neutral-700">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-[11px] font-semibold text-primary hover:underline"
              >
                Forgot password?
              </Link>
            </div>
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
              <p className="pl-1 text-[11px] font-medium text-red-500">
                {errors.password.message}
              </p>
            )}
          </div>

          {/* Backend Login Error */}
          {login.error && (
            <p className="rounded-xl bg-red-50 p-3 text-center text-xs font-medium text-red-600">
              {login.error.message}
            </p>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={login.isPending}
            className="mt-2 flex w-full items-center justify-center rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground transition-all hover:bg-primary/90 hover:shadow-md disabled:opacity-50"
          >
            {login.isPending ? (
              <span className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Logging in…
              </span>
            ) : (
              "Log in"
            )}
          </button>
        </form>

        {/* Register Footer Link */}
        <p className="mt-6 text-center text-xs text-neutral-500">
          No account?{" "}
          <Link href="/register" className="font-semibold text-primary hover:underline">
            Register
          </Link>
        </p>
      </div>
    </div>
  );
}