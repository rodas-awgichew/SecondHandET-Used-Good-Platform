"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShoppingCart, CircleUserRound, LogOut } from "lucide-react";
import { SearchInput } from "@/components/ui/SearchInput";
import { useMe, useLogout } from "@/hooks/useAuth";

const links = [
  { href: "/", label: "Explore" },
  { href: "/search", label: "Categories" },
  { href: "/dashboard/", label: "Sell" },
  { href: "#", label: "Community" },
];

export default function Navbar() {
  const router = useRouter();
  const { data: me, isLoading } = useMe();
  const logout = useLogout();

  const handleLogout = () => {
    logout();
    router.push("/");
  };

  return (
    <header className="sticky top-0 z-50 border-b border-neutral-100 bg-background/90 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-6 py-4">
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
          <button aria-label="Cart" className="transition-colors hover:text-primary">
            <ShoppingCart size={20} />
          </button>

          {isLoading ? (
            <div className="h-8 w-8 animate-pulse rounded-full bg-neutral-100" />
          ) : me ? (
            <div className="flex items-center gap-3">
              <Link
                href="/dashboard"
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
        </div>
      </div>
    </header>
  );
}