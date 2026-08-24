"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Mail, Loader2, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { api, clearTokens, setTokens } from "@/lib/api";
import { User } from "@/types";

type LoginResponse = { access_token: string; refresh_token: string; user: User };

export default function AdminLoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault(); 
    setLoading(true); 
    setError("");
    try { 
      const result = await api.post<LoginResponse>("/admin/auth/login", { identifier, password }); 
      setTokens(result.access_token, result.refresh_token); 
      router.replace("/admin"); 
    }
    catch (err) { 
      clearTokens(); 
      setError(err instanceof Error ? err.message : "Could not sign in"); 
    }
    finally { 
      setLoading(false); 
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-140px)] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-neutral-100 bg-white p-8 shadow-sm">
        
        {/* Header */}
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
            Administrator sign in
          </h1>
          <p className="mt-1.5 text-xs text-neutral-500">
            Use an administrator account provisioned by the platform owner.
          </p>
        </div>

        {/* Login Form */}
        <form onSubmit={submit} className="mt-6 space-y-4">
          
          {/* Email or Phone Field */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-neutral-700">
              Email or phone
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                autoComplete="username"
                placeholder="admin@example.com or phone"
                className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/50 pl-10 pr-4 py-2.5 text-sm transition-colors focus:border-primary focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Password Field with Toggle */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-neutral-700">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                required
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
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
          </div>

          {/* Error Message */}
          {error && (
            <p className="rounded-xl bg-red-50 p-3 text-center text-xs font-medium text-red-600">
              {error}
            </p>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="mt-2 flex w-full items-center justify-center rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground transition-all hover:bg-primary/90 hover:shadow-md disabled:opacity-50"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing in…
              </span>
            ) : (
              "Sign in to admin portal"
            )}
          </button>
        </form>

        {/* Security Note Footer */}
        <p className="mt-6 text-center text-[11px] text-neutral-400">
          Restricted access. Authorized attempts are logged.
        </p>

      </div>
    </div>
  );
}