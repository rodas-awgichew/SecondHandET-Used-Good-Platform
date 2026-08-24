"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMe } from "@/hooks/useAuth";

type Conversation = { listing_id: string; listing_title: string; other_user_id: string; other_user_name: string; latest_message: string; latest_message_at: string; latest_is_sent_by_me: boolean; unread_count: number };

export default function InboxPage() {
  const { data: me } = useMe();
  const inbox = useQuery({ queryKey: ["message-inbox"], enabled: Boolean(me), queryFn: () => api.get<Conversation[]>("/messages/inbox") });
  if (!me) return <main className="mx-auto max-w-xl py-16 text-center"><p>Log in to see your messages.</p><Link href="/login" className="mt-3 inline-block font-semibold text-primary">Log in</Link></main>;
  return <main className="mx-auto max-w-3xl space-y-6 px-4 py-10"><div><h1 className="text-2xl font-bold">Inbox</h1><p className="text-sm text-neutral-600">Buyer and seller conversations about your listings.</p></div>{inbox.isLoading ? <p className="text-sm text-neutral-500">Loading conversations…</p> : inbox.isError ? <p className="text-sm text-red-600">{(inbox.error as Error).message}</p> : inbox.data?.length ? <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-surface">{inbox.data.map(conversation => <Link key={`${conversation.listing_id}-${conversation.other_user_id}`} href={`/messages?other_user_id=${conversation.other_user_id}&item=${conversation.listing_id}`} className="block border-b border-neutral-100 p-5 last:border-0 hover:bg-neutral-50"><div className="flex items-start justify-between gap-3"><div><p className="font-bold">{conversation.other_user_name}</p><p className="text-xs text-neutral-500">About: {conversation.listing_title}</p></div>{conversation.unread_count > 0 && <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">{conversation.unread_count} new</span>}</div><p className={`mt-2 truncate text-sm ${conversation.latest_is_sent_by_me ? "text-neutral-500" : "font-semibold text-neutral-800"}`}><span className="mr-1 text-xs font-bold text-primary">{conversation.latest_is_sent_by_me ? "You:" : `${conversation.other_user_name}:`}</span>{conversation.latest_message}</p></Link>)}</section> : <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-neutral-600">No messages yet. Buyers who contact you will appear here.</div>}</main>;
}
