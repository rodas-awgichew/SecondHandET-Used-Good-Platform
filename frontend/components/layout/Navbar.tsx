"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Heart, CircleUserRound, LogOut, Menu, X } from "lucide-react";
import { useState } from "react";
import { SearchInput } from "@/components/ui/SearchInput";
import { useMe, useLogout } from "@/hooks/useAuth";

const links = [
  { href: "/", label: "Explore" },
  { href: "/search", label: "Categories" },
  { href: "/dashboard/", label: "Sell" },
  { href: "/messages/inbox", label: "Inbox" },
];

export default function Navbar() {
  const router = useRouter();
  const { data: me, isLoading } = useMe();
  const logout = useLogout();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    router.push("/");
  };

  return (
    <header className="sticky top-0 z-50 border-b border-neutral-100 bg-background/90 backdrop-blur-sm">
      <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
      <div className="flex items-center gap-3 sm:gap-6">
        <Link href="/" className="shrink-0 text-lg font-black tracking-tight text-primary">
          SecondHand ET
        </Link>

        <nav className="hidden items-center gap-8 md:flex">
          {links.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className="whitespace-nowrap text-sm font-medium text-neutral-600 transition-colors hover:text-primary"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden max-w-xs flex-1 md:block">
          <SearchInput />
        </div>

        <div className="ml-auto flex items-center gap-4 text-neutral-900">
          <Link href="/favorites" aria-label="Favorites" title="Favorites" className="transition-colors hover:text-primary">
            <Heart size={20} />
          </Link>

          {isLoading ? (
            <div className="h-8 w-8 animate-pulse rounded-full bg-neutral-100" />
          ) : me ? (
            <div className="flex items-center gap-3">
              <Link
                href="/dashboard/profile"
                className="hidden items-center gap-1.5 sm:flex text-sm font-semibold text-neutral-900 transition-colors hover:text-primary"
              >
                <CircleUserRound size={20} />
                {me.name.split(" ")[0]}
              </Link>
             
              <button
                onClick={handleLogout}
                aria-label="Log out"
                className="transition-colors hover:text-primary"
                title="Log out"
              >
                <LogOut size={19} />
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="flex items-center gap-1.5 text-sm font-semibold text-neutral-900 transition-colors hover:text-primary"
            >
              <CircleUserRound size={22} />
              <span className="hidden sm:inline">Log in</span>
            </Link>
          )}
          <button
            onClick={() => setMobileOpen((value) => !value)}
            aria-label="Open navigation menu"
            className="rounded-lg p-1 md:hidden"
          >
            {mobileOpen ? <X size={23} /> : <Menu size={23} />}
          </button>
        </div>
      </div>
      {mobileOpen && (
        <div className="space-y-4 border-t border-neutral-100 pt-4 md:hidden">
          <SearchInput />
          <nav className="grid grid-cols-2 gap-2">
            {links.map((link) => (
              <Link key={link.label} href={link.href} onClick={() => setMobileOpen(false)} className="rounded-xl bg-neutral-50 px-3 py-3 text-sm font-semibold text-neutral-700 hover:text-primary">
                {link.label}
              </Link>
            ))}
          </nav>
          {me && <Link href="/dashboard/profile" onClick={() => setMobileOpen(false)} className="block px-3 text-sm font-semibold text-neutral-700">Profile</Link>}
        </div>
      )}
      </div>
    </header>
  );
}
