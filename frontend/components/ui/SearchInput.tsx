"use client";

import { Search } from "lucide-react";
import { InputHTMLAttributes } from "react";

export function SearchInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="relative w-full">
      <Search
        size={16}
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-600"
      />
      <input
        type="search"
        placeholder="Search"
        className="w-full rounded-full border border-neutral-200 bg-white py-2.5 pl-10 pr-4 text-sm text-neutral-900 placeholder:text-neutral-600 outline-none transition-colors focus:border-primary"
        {...props}
      />
    </div>
  );
}
