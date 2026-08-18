"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { setTokens } from "@/lib/api";

function OAuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  useEffect(() => {
    const accessToken = searchParams?.get("access_token");
    const refreshToken = searchParams?.get("refresh_token");

    if (accessToken && refreshToken) {
      setTokens(accessToken, refreshToken);
     
      queryClient.invalidateQueries({ queryKey: ["me"] });
      router.replace("/");
    } else {
      
      router.replace("/login?error=oauth_failed");
    }
  
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <p className="text-sm font-medium text-neutral-600">Signing you in…</p>
    </div>
  );
}

export default function OAuthCallbackPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-neutral-600">Signing you in…</div>}>
      <OAuthCallbackContent />
    </Suspense>
  );
}