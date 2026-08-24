"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMe } from "@/hooks/useAuth";

type Conversation = {
  listing_id: string;
  listing_title: string;
  other_user_id: string;
  other_user_name: string;
  latest_message: string;
  latest_message_at: string;
  latest_is_sent_by_me: boolean;
  unread_count: number;
};

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function formatRelativeTime(value: string) {
  const date = new Date(value);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.round(diffMs / 60000);
  const diffHours = Math.round(diffMs / 3600000);
  const diffDays = Math.round(diffMs / 86400000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m`;
  if (diffHours < 24) return `${diffHours}h`;
  if (diffDays < 7) return `${diffDays}d`;
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
}

export default function InboxPage() {
  const { data: me } = useMe();
  const inbox = useQuery({
    queryKey: ["message-inbox"],
    enabled: Boolean(me),
    queryFn: () => api.get<Conversation[]>("/messages/inbox"),
    refetchInterval: 15000,
  });

  if (!me) {
    return (
      <main className="mx-auto max-w-xl space-y-3 px-4 py-16 text-center">
        <p className="text-sm text-neutral-600">Log in to see your messages.</p>
        <Link href="/login" className="text-sm font-semibold text-primary">
          Log in
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-neutral-900">Inbox</h1>
        <p className="mt-0.5 text-sm text-neutral-500">Buyer and seller conversations about your listings.</p>
      </div>

      {inbox.isLoading && <p className="text-sm text-neutral-500">Loading conversations…</p>}

      {inbox.isError && (
        <p className="text-sm text-red-600">Couldn&apos;t load your inbox. Try refreshing the page.</p>
      )}

      {!inbox.isLoading && !inbox.isError && inbox.data?.length === 0 && (
        <div className="rounded-xl border border-dashed border-neutral-200 px-6 py-12 text-center">
          <p className="text-sm font-semibold text-neutral-700">No messages yet</p>
          <p className="mt-1 text-sm text-neutral-500">Buyers who contact you will appear here.</p>
        </div>
      )}

      {(inbox.data?.length ?? 0) > 0 && (
        <section className="overflow-hidden rounded-xl border border-neutral-200 bg-surface">
          {inbox.data!.map((conversation) => {
            const unread = conversation.unread_count > 0;
            return (
              <Link
                key={`${conversation.listing_id}-${conversation.other_user_id}`}
                href={`/messages?other_user_id=${conversation.other_user_id}&item=${conversation.listing_id}`}
                className={`flex items-start gap-3 border-b border-neutral-100 px-4 py-4 transition-colors last:border-0 hover:bg-neutral-50 ${
                  unread ? "bg-primary/[0.03]" : ""
                }`}
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  {initials(conversation.other_user_name)}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className={`truncate text-sm ${unread ? "font-bold text-neutral-900" : "font-semibold text-neutral-800"}`}>
                      {conversation.other_user_name}
                    </p>
                    <span className={`shrink-0 text-xs ${unread ? "font-semibold text-primary" : "text-neutral-400"}`}>
                      {formatRelativeTime(conversation.latest_message_at)}
                    </span>
                  </div>

                  <p className="truncate text-xs text-neutral-500">{conversation.listing_title}</p>

                  <div className="mt-1 flex items-center justify-between gap-2">
                    <p className={`truncate text-sm ${unread ? "font-medium text-neutral-800" : "text-neutral-500"}`}>
                      {conversation.latest_is_sent_by_me && <span className="text-neutral-400">You: </span>}
                      {conversation.latest_message}
                    </p>
                    {unread && (
                      <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">
                        {conversation.unread_count}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </section>
      )}
    </main>
  );
}