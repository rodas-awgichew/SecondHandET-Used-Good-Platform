// components/layout/Footer.tsx
"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, Send, Camera, Share2 } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-20 border-t border-neutral-100 bg-surface">
      <div className="mx-auto max-w-6xl px-6 py-16">
        
        

        {/* Links & Brand Grid */}
        <div className="grid grid-cols-2 gap-8 md:grid-cols-5 lg:gap-12">
          
          {/* Column 1: Brand Info & Ethiopian Social Channels */}
          <div className="col-span-2 space-y-4">
            <Link href="/" className="text-xl font-black tracking-tight text-primary">
              SecondHand ET
            </Link>
            <p className="max-w-xs text-xs font-medium text-neutral-600 leading-relaxed">
              Ethiopia’s sustainable marketplace for pre-owned electronics, furniture, and local treasures. Recirculating value across communities.
            </p>

            {/* Social Icons (Telegram, Instagram, Facebook, TikTok) */}
            <div className="flex items-center gap-3 pt-2 text-neutral-600">
              {/* Telegram */}
              <a 
                href="https://t.me" 
                target="_blank" 
                rel="noreferrer" 
                aria-label="Telegram"
                className="rounded-xl border border-neutral-200 p-2.5 transition-colors hover:border-primary hover:text-primary"
              >
                <Send size={16} />
              </a>

              {/* Instagram */}
              <a 
                href="https://instagram.com" 
                target="_blank" 
                rel="noreferrer" 
                aria-label="Instagram"
                className="rounded-xl border border-neutral-200 p-2.5 transition-colors hover:border-primary hover:text-primary"
              >
                <Camera size={16} />
              </a>

              
              {/* TikTok / Channels */}
              <a 
                href="https://tiktok.com" 
                target="_blank" 
                rel="noreferrer" 
                aria-label="TikTok"
                className="rounded-xl border border-neutral-200 p-2.5 transition-colors hover:border-primary hover:text-primary"
              >
                <Share2 size={16} />
              </a>
            </div>
          </div>

          {/* Column 2: Marketplace Navigation */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-widest text-neutral-900">Marketplace</h4>
            <ul className="space-y-2.5 text-xs font-medium text-neutral-600">
              <li><Link href="/search" className="transition-colors hover:text-primary">All Categories</Link></li>
              <li><Link href="/search?category=electronics" className="transition-colors hover:text-primary">Electronics</Link></li>
              <li><Link href="/search?category=furniture" className="transition-colors hover:text-primary">Furniture</Link></li>
              <li><Link href="/search?category=vehicles" className="transition-colors hover:text-primary">Vehicles</Link></li>
            </ul>
          </div>

          {/* Column 3: Platform & Safety */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-widest text-neutral-900">Platform</h4>
            <ul className="space-y-2.5 text-xs font-medium text-neutral-600">
              <li><Link href="/listings/new" className="transition-colors hover:text-primary">Sell an Item</Link></li>
              <li><Link href="/dashboard/verify-id" className="transition-colors hover:text-primary">Verification</Link></li>
              <li><Link href="/guidelines#safety" className="transition-colors hover:text-primary">Safety Guidelines</Link></li>
              <li><Link href="/guidelines#community" className="transition-colors hover:text-primary">Community Standards</Link></li>
            </ul>
          </div>

          {/* Column 4: Local Hubs */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-widest text-neutral-900">Popular Hubs</h4>
            <ul className="space-y-2.5 text-xs font-medium text-neutral-600">
              <li><span className="text-neutral-900 font-semibold">Addis Ababa:</span></li>
              <li className="pl-2"><Link href="/search?city=Addis%20Ababa&q=Bole" className="hover:text-primary">Bole</Link></li>
              <li className="pl-2"><Link href="/search?city=Addis%20Ababa&q=Kazanchis" className="hover:text-primary">Kazanchis</Link></li>
              <li className="pl-2"><Link href="/search?city=Addis%20Ababa&q=Piazza" className="hover:text-primary">Piazza</Link></li>
              <li className="pl-2"><Link href="/search?city=Addis%20Ababa&q=Sarbet" className="hover:text-primary">Sarbet</Link></li>
            </ul>
          </div>

        </div>

        {/* Bottom Bar */}
        <div className="mt-16 flex flex-col items-center justify-between gap-4 border-t border-neutral-100 pt-8 text-xs font-medium text-neutral-600 md:flex-row">
          <p>© {new Date().getFullYear()} SecondHand ET. All rights reserved.</p>
          <div className="flex gap-6">
            <Link href="/guidelines#privacy" className="hover:text-primary transition-colors">Privacy Policy</Link>
            <Link href="/guidelines#terms" className="hover:text-primary transition-colors">Terms of Service</Link>
            <Link href="/guidelines#safety" className="hover:text-primary transition-colors">Trust & Safety</Link>
          </div>
        </div>

      </div>
    </footer>
  );
}
