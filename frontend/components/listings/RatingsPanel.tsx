"use client";

import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

type Rating = { id: string; rater_id: string; score: number; comment: string | null; created_at: string };

export function RatingsPanel({ sellerId, listingId, currentUserId }: { sellerId: string; listingId: string; currentUserId?: string }) {
  const [score, setScore] = useState(5); const [comment, setComment] = useState(""); const qc = useQueryClient();
  const ratings = useQuery({ queryKey: ["ratings", sellerId], queryFn: () => api.get<Rating[]>(`/ratings/seller/${sellerId}`) });
  const create = useMutation({ mutationFn: () => api.post<Rating>("/ratings/", { seller_id: sellerId, listing_id: listingId, score, comment: comment || undefined }), onSuccess: () => { setComment(""); qc.invalidateQueries({ queryKey: ["ratings", sellerId] }); } });
  function submit(e: FormEvent) { e.preventDefault(); create.mutate(); }
  const canRate = currentUserId && currentUserId !== sellerId;
  return <section className="rounded-[2rem] border border-neutral-100 bg-surface p-6 shadow-sm space-y-4"><div><h2 className="text-lg font-bold">Seller ratings</h2><p className="text-xs text-neutral-600">Feedback helps local buyers and sellers make safer choices.</p></div>{ratings.data?.length ? <div className="space-y-3">{ratings.data.slice(0, 5).map(r => <article key={r.id} className="rounded-xl bg-neutral-50 p-3 text-sm"><span className="font-bold text-primary">{r.score}/5 ★</span>{r.comment && <p className="mt-1 text-neutral-700">{r.comment}</p>}</article>)}</div> : <p className="text-sm text-neutral-600">No ratings yet.</p>}{canRate && <form onSubmit={submit} className="space-y-2 border-t pt-4"><div className="flex gap-2"><label className="text-sm">Your rating</label><select value={score} onChange={e => setScore(Number(e.target.value))} className="rounded border px-2">{[5,4,3,2,1].map(n => <option key={n} value={n}>{n} stars</option>)}</select></div><textarea value={comment} onChange={e => setComment(e.target.value)} maxLength={1000} placeholder="Optional feedback" className="w-full rounded-xl border p-2 text-sm" rows={2} /><button disabled={create.isPending} className="rounded-xl border border-primary px-3 py-2 text-sm font-bold text-primary">{create.isPending ? "Saving…" : "Leave rating"}</button>{create.isError && <p className="text-sm text-red-600">{(create.error as Error).message}</p>}</form>}</section>;
}
