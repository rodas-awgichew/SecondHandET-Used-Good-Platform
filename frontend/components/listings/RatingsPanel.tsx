"use client";

import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

type Rating = { id: string; rater_id: string; score: number; comment: string | null; created_at: string };

export function RatingsPanel({ sellerId, listingId, currentUserId }: { sellerId: string; listingId: string; currentUserId?: string }) {
  const [score, setScore] = useState(5);
  const [hoverScore, setHoverScore] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const qc = useQueryClient();

  const ratings = useQuery({ 
    queryKey: ["ratings", sellerId], 
    queryFn: () => api.get<Rating[]>(`/ratings/seller/${sellerId}`) 
  });

  const create = useMutation({ 
    mutationFn: () => api.post<Rating>("/ratings/", { seller_id: sellerId, listing_id: listingId, score, comment: comment || undefined }), 
    onSuccess: () => { 
      setComment(""); 
      setScore(5);
      qc.invalidateQueries({ queryKey: ["ratings", sellerId] }); 
    } 
  });

  function submit(e: FormEvent) { 
    e.preventDefault(); 
    create.mutate(); 
  }

  const canRate = currentUserId && currentUserId !== sellerId;
  
  // Calculate average score
  const averageScore = ratings.data?.length 
    ? (ratings.data.reduce((acc, r) => acc + r.score, 0) / ratings.data.length).toFixed(1)
    : null;

  return (
    <section className="rounded-3xl border border-neutral-200/80 bg-white p-6 shadow-sm transition-all space-y-6">
      
      {/* Header with Average Score Badge */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-neutral-900">Seller Ratings</h2>
          <p className="text-xs text-neutral-500 mt-0.5">Feedback helps local buyers and sellers make safer choices.</p>
        </div>
        {averageScore && (
          <div className="flex items-center gap-1.5 bg-amber-50 px-3 py-1.5 rounded-full border border-amber-100">
            <span className="text-amber-500 text-base font-bold">★</span>
            <span className="text-sm font-semibold text-amber-900">{averageScore}</span>
            <span className="text-xs text-amber-700/70">({ratings.data?.length})</span>
          </div>
        )}
      </div>

      {/* Ratings Content State */}
      {ratings.isLoading ? (
        <div className="space-y-3 animate-pulse">
          <div className="h-16 bg-neutral-100 rounded-2xl" />
          <div className="h-16 bg-neutral-100 rounded-2xl" />
        </div>
      ) : ratings.data?.length ? (
        <div className="space-y-3">
          {ratings.data.slice(0, 5).map((r) => (
            <article key={r.id} className="rounded-2xl bg-neutral-50/70 border border-neutral-100 p-4 transition-all hover:bg-neutral-50">
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-1 text-sm font-medium">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <span key={i} className={i < r.score ? "text-amber-500" : "text-neutral-200"}>★</span>
                  ))}
                  <span className="ml-1 text-neutral-700 text-xs">({r.score}/5)</span>
                </div>
                <span className="text-[11px] text-neutral-400">
                  {new Date(r.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                </span>
              </div>
              {r.comment && <p className="text-sm text-neutral-600 leading-relaxed mt-1.5">{r.comment}</p>}
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-neutral-200 p-6 text-center">
          <p className="text-sm text-neutral-500">No ratings yet. Be the first to leave feedback!</p>
        </div>
      )}

      {/* Review Form */}
      {canRate && (
        <form onSubmit={submit} className="space-y-4 border-t border-neutral-100 pt-5">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-neutral-700 uppercase tracking-wider">Leave your rating</label>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  type="button"
                  key={n}
                  onClick={() => setScore(n)}
                  onMouseEnter={() => setHoverScore(n)}
                  onMouseLeave={() => setHoverScore(null)}
                  className="text-2xl transition-transform hover:scale-110 focus:outline-none"
                >
                  <span className={(hoverScore !== null ? n <= hoverScore : n <= score) ? "text-amber-400" : "text-neutral-200"}>
                    ★
                  </span>
                </button>
              ))}
              <span className="ml-2 text-sm font-medium text-neutral-600">{score} out of 5</span>
            </div>
          </div>

          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={1000}
            placeholder="Share details of your experience with this seller..."
            className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/50 p-3 text-sm text-neutral-800 placeholder-neutral-400 transition-all focus:bg-white focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none resize-none"
            rows={3}
          />

          <div className="flex items-center justify-between">
            {create.isError && <p className="text-xs text-red-600 font-medium">{(create.error as Error).message}</p>}
            <button
              disabled={create.isPending}
              className="ml-auto inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-50"
            >
              {create.isPending ? "Submitting…" : "Post Review"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}