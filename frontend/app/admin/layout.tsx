"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Shield, ArrowLeft } from "lucide-react";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "";
  const isLoginRoute = pathname === "/admin/login";
  if (isLoginRoute) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-background text-neutral-900">
      <header className="sticky top-0 z-40 border-b border-neutral-100 bg-surface/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link
            href="/admin"
            className="flex items-center gap-2.5 font-bold tracking-tight text-neutral-900 transition-opacity hover:opacity-80"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary-50 text-primary">
              <Shield size={18} />
            </div>
            <span className="text-base font-black tracking-tight text-primary">SecondHand ET</span>
            <span className="rounded-full border border-primary-100 bg-primary-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-primary">
              Admin
            </span>
          </Link>

          <Link
            href="/"
            className="hidden items-center gap-1.5 text-xs font-semibold text-neutral-600 transition-colors hover:text-primary sm:flex"
          >
            <ArrowLeft size={14} />
            Back to marketplace
          </Link>
        </div>
      </header>

      {children}
    </div>
  );
}