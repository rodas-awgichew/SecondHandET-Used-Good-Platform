"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMe } from "@/hooks/useAuth";

type Message = { id: string; sender_id: string; recipient_id: string; body: string; created_at: string; read_at: string | null };

function formatMessageTime(value: string) {
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", day: "numeric", month: "short" }).format(new Date(value));
}

export default function MessagesPage() {
  const params = useSearchParams();
  const otherUserId = params.get("other_user_id") ?? params.get("seller");
  const listingId = params.get("item");
  const { data: me } = useMe();
  const queryClient = useQueryClient();
  const [body, setBody] = useState("");
  const key = ["messages", listingId, otherUserId];
  const messages = useQuery({
    queryKey: key,
    enabled: Boolean(me && otherUserId && listingId),
    queryFn: () => api.get<Message[]>(`/messages/?listing_id=${listingId}&other_user_id=${otherUserId}`),
  });
  const send = useMutation({
    mutationFn: () => api.post<Message>("/messages/", { listing_id: listingId, recipient_id: otherUserId, body }),
    onSuccess: () => { setBody(""); queryClient.invalidateQueries({ queryKey: key }); },
  });

  if (!otherUserId || !listingId) return <main className="mx-auto max-w-xl py-16 text-center">Invalid conversation link.</main>;
  if (!me) return <main className="mx-auto max-w-xl py-16 text-center space-y-3"><p>Log in to contact the seller.</p><Link className="text-primary font-semibold" href="/login">Log in</Link></main>;

  function submit(e: FormEvent) { e.preventDefault(); if (body.trim()) send.mutate(); }
  return <main className="mx-auto max-w-2xl space-y-5 px-4 py-8">
    <Link href="/messages/inbox" className="text-sm font-semibold text-primary">← Back to inbox</Link>
    <section className="rounded-2xl border border-neutral-200 bg-surface p-5 space-y-4">
      <div><h1 className="text-xl font-bold">Conversation</h1><p className="text-sm text-neutral-600">Keep communication on-platform and never share passwords or payment PINs.</p></div>
      <div className="min-h-48 space-y-3 rounded-xl bg-neutral-50 p-4">
        {messages.isLoading ? <p className="text-sm text-neutral-500">Loading conversation…</p> : messages.isError ? <p className="text-sm text-red-600">{(messages.error as Error).message}. Restart the API after applying the latest migration, then try again.</p> : messages.data?.length ? messages.data.map(message => {
          const isMine = message.sender_id === me.id;
          return <div key={message.id} className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}>
            <span className="mb-1 px-1 text-[11px] font-semibold text-neutral-500">{isMine ? "You" : "Received"}</span>
            <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${isMine ? "bg-primary text-primary-foreground" : "border border-neutral-200 bg-white text-neutral-900"}`}>{message.body}</div>
            <span className="mt-1 px-1 text-[10px] text-neutral-500">{formatMessageTime(message.created_at)}{isMine && (message.read_at ? " · Read" : " · Sent")}</span>
          </div>;
        }) : <p className="text-sm text-neutral-500">Start the conversation by asking about the item.</p>}
      </div>
      <form onSubmit={submit} className="space-y-2"><textarea value={body} onChange={e => setBody(e.target.value)} maxLength={2000} required placeholder="Write a message…" className="w-full rounded-xl border p-3 text-sm" rows={3} />{send.isError && <p className="text-sm text-red-600">{(send.error as Error).message}</p>}<button disabled={send.isPending} className="rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50">{send.isPending ? "Sending…" : "Send message"}</button></form>
    </section>
  </main>;
}
