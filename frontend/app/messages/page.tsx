"use client";

import { FormEvent, KeyboardEvent, Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowDown, Send, Clock, Check, CheckCheck } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMe } from "@/hooks/useAuth";

type Message = {
  id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
  pending?: boolean;
  failed?: boolean;
};

const GROUP_GAP_MS = 5 * 60 * 1000; // messages within 5 min of the same sender are visually grouped

function formatTime(value: string) {
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(value));
}

function formatDayLabel(value: string) {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const isSameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

  if (isSameDay(date, today)) return "Today";
  if (isSameDay(date, yesterday)) return "Yesterday";
  return new Intl.DateTimeFormat(undefined, { weekday: "long", month: "short", day: "numeric" }).format(date);
}

// Groups a flat message list into day sections, then into consecutive same-sender clusters within each day.
function groupMessages(messages: Message[]) {
  const days: { label: string; clusters: Message[][] }[] = [];

  for (const message of messages) {
    const label = formatDayLabel(message.created_at);
    let day = days.find((d) => d.label === label);
    if (!day) {
      day = { label, clusters: [] };
      days.push(day);
    }

    const lastCluster = day.clusters[day.clusters.length - 1];
    const lastMessage = lastCluster?.[lastCluster.length - 1];
    const sameSender = lastMessage?.sender_id === message.sender_id;
    const withinGap =
      lastMessage && new Date(message.created_at).getTime() - new Date(lastMessage.created_at).getTime() < GROUP_GAP_MS;

    if (lastCluster && sameSender && withinGap) {
      lastCluster.push(message);
    } else {
      day.clusters.push([message]);
    }
  }

  return days;
}

export default function MessagesPage() {
  return (
    <Suspense fallback={null}>
      <MessagesContent />
    </Suspense>
  );
}

function MessagesContent() {
  const params = useSearchParams();
  const otherUserId = params.get("other_user_id") ?? params.get("seller");
  const listingId = params.get("item");
  const { data: me } = useMe();
  const queryClient = useQueryClient();
  const [body, setBody] = useState("");
  const [isNearBottom, setIsNearBottom] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const key = ["messages", listingId, otherUserId];

  const messages = useQuery({
    queryKey: key,
    enabled: Boolean(me && otherUserId && listingId),
    queryFn: () => api.get<Message[]>(`/messages/?listing_id=${listingId}&other_user_id=${otherUserId}`),
    refetchInterval: 5000, // lightweight polling so replies show up without a manual refresh
  });

  const send = useMutation({
    mutationFn: (draft: string) =>
      api.post<Message>("/messages/", { listing_id: listingId, recipient_id: otherUserId, body: draft }),
    onMutate: async (draft: string) => {
      const tempId = `temp-${Date.now()}`;
      const optimistic: Message = {
        id: tempId,
        sender_id: me!.id,
        recipient_id: otherUserId!,
        body: draft,
        created_at: new Date().toISOString(),
        read_at: null,
        pending: true,
      };
      queryClient.setQueryData<Message[]>(key, (old) => [...(old ?? []), optimistic]);
      return { tempId };
    },
    onError: (_err, _draft, context) => {
      queryClient.setQueryData<Message[]>(key, (old) =>
        old?.map((m) => (m.id === context?.tempId ? { ...m, pending: false, failed: true } : m))
      );
    },
    onSuccess: (saved, _draft, context) => {
      queryClient.setQueryData<Message[]>(key, (old) => old?.map((m) => (m.id === context?.tempId ? saved : m)));
    },
  });

  useEffect(() => {
    if (isNearBottom) bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.data?.length, isNearBottom]);

  function handleScroll() {
    const el = scrollRef.current;
    if (!el) return;
    setIsNearBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 120);
  }

  function autoResize() {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }

  if (!otherUserId || !listingId) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="text-sm font-semibold text-neutral-900">Invalid conversation link</p>
        <p className="mt-1 text-sm text-neutral-500">This message link is missing an item or recipient.</p>
      </main>
    );
  }

  if (!me) {
    return (
      <main className="mx-auto max-w-xl space-y-3 px-4 py-16 text-center">
        <p className="text-sm text-neutral-600">Log in to contact the seller.</p>
        <Link href="/login" className="text-sm font-semibold text-primary">
          Log in
        </Link>
      </main>
    );
  }

  function dispatch() {
    const draft = body.trim();
    if (!draft || send.isPending) return;
    setBody("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    send.mutate(draft);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    dispatch();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      dispatch();
    }
  }

  const days = groupMessages(messages.data ?? []);
  const lastMessage = messages.data?.[messages.data.length - 1];

  return (
    <main className="mx-auto flex h-[calc(100vh-4rem)] max-w-5xl flex-col px-4 py-6">
      <div className="mb-4 flex items-center justify-between">
        <Link href="/messages/inbox" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
          <ArrowLeft className="h-4 w-4" />
          Inbox
        </Link>
      </div>

      <section className="relative flex min-h-0 flex-1 flex-col rounded-xl border border-neutral-200 bg-surface">
        <header className="border-b border-neutral-200 px-5 py-3">
          <h1 className="text-sm font-bold text-neutral-900">Conversation</h1>
          <p className="mt-0.5 text-xs text-neutral-500">
            Keep communication on-platform. Never share passwords or payment PINs.
          </p>
        </header>

        <div ref={scrollRef} onScroll={handleScroll} className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {messages.isLoading && <p className="text-sm text-neutral-500">Loading conversation…</p>}

          {messages.isError && (
            <p className="text-sm text-red-600">Couldn&apos;t load this conversation. Try refreshing the page.</p>
          )}

          {!messages.isLoading && !messages.isError && (messages.data?.length ?? 0) === 0 && (
            <p className="text-sm text-neutral-500">Start the conversation by asking about the item.</p>
          )}

          {days.map((day) => (
            <div key={day.label} className="space-y-3">
              <div className="flex items-center justify-center">
                <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-semibold text-neutral-500">
                  {day.label}
                </span>
              </div>

              {day.clusters.map((cluster) => {
                const isMine = cluster[0].sender_id === me.id;
                return (
                  <div
                    key={cluster[0].id}
                    className={`flex flex-col gap-0.5 ${isMine ? "items-end" : "items-start"}`}
                  >
                    {cluster.map((message, i) => (
                      <div
                        key={message.id}
                        className={`message-in max-w-[75%] rounded-xl px-3.5 py-2 text-sm leading-relaxed ${
                          isMine
                            ? "bg-primary text-primary-foreground"
                            : "border border-neutral-200 bg-white text-neutral-900"
                        } ${message.failed ? "opacity-60" : ""}`}
                        style={{
                          borderTopRightRadius: isMine && i > 0 ? 4 : undefined,
                          borderBottomRightRadius: isMine && i < cluster.length - 1 ? 4 : undefined,
                          borderTopLeftRadius: !isMine && i > 0 ? 4 : undefined,
                          borderBottomLeftRadius: !isMine && i < cluster.length - 1 ? 4 : undefined,
                        }}
                      >
                        {message.body}
                      </div>
                    ))}

                    <span className="flex items-center gap-1 px-1 text-xs text-neutral-400">
                      {cluster[cluster.length - 1].pending ? (
                        <>
                          <Clock className="h-3 w-3" /> Sending…
                        </>
                      ) : cluster[cluster.length - 1].failed ? (
                        <span className="text-red-600">Not sent — tap to retry</span>
                      ) : (
                        <>
                          {formatTime(cluster[cluster.length - 1].created_at)}
                          {isMine && cluster[cluster.length - 1].id === lastMessage?.id && (
                            <>
                              {lastMessage?.read_at ? (
                                <CheckCheck className="h-3 w-3" />
                              ) : (
                                <Check className="h-3 w-3" />
                              )}
                            </>
                          )}
                        </>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}

          <div ref={bottomRef} />
        </div>

        {!isNearBottom && (
          <button
            onClick={() => bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" })}
            className="absolute bottom-24 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-700 shadow-sm"
          >
            <ArrowDown className="h-3.5 w-3.5" />
            Jump to latest
          </button>
        )}

        <form onSubmit={submit} className="border-t border-neutral-200 p-3">
          <div className="flex items-end gap-2">
            <textarea
              ref={textareaRef}
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                autoResize();
              }}
              onKeyDown={handleKeyDown}
              maxLength={2000}
              required
              placeholder="Write a message…"
              rows={1}
              className="flex-1 resize-none rounded-lg border border-neutral-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            <button
              type="submit"
              disabled={!body.trim()}
              aria-label="Send message"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </form>
      </section>

      <style jsx>{`
        .message-in {
          animation: messageIn 160ms ease-out;
        }
        @keyframes messageIn {
          from {
            opacity: 0;
            transform: translateY(4px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .message-in {
            animation: none;
          }
        }
      `}</style>
    </main>
  );
}