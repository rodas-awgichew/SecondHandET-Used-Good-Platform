"use client";

import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  BadgeCheck,
  Ban,
  CheckCircle2,
  FileWarning,
  Shield,
  Search,
  DollarSign,
  TrendingUp,
  Clock,
  XCircle,
  Copy,
  Check,
} from "lucide-react";
import { api } from "@/lib/api";
import { useMe } from "@/hooks/useAuth";

type Report = { id: string; listing_id: string | null; listing_title: string | null; reporter_name: string; reason: string; status: "open" | "reviewed" | "dismissed"; created_at: string };
type Listing = { id: string; title: string; seller_name: string; seller_phone: string; status: "active" | "sold" | "flagged"; payment_status: string; price: number; city: string; open_report_count: number };
type AdminUser = { id: string; name: string; phone: string; email: string | null; is_verified: boolean; id_verification_status: "not_submitted" | "pending" | "verified" | "rejected"; national_id_number: string | null; national_id_photo_url: string | null; is_admin: boolean; is_banned: boolean; avg_rating: number | null };
type Paginated<T> = { items: T[]; total: number };
type Payment = { id: string; tx_ref: string; listing_title: string | null; seller_name: string | null; tier: string; amount: number; currency: string; status: "pending" | "success" | "failed"; created_at: string; paid_at: string | null };
type Tab = "overview" | "reports" | "verification" | "listings" | "payments" | "users";

const label = (value: string) => value.replaceAll("_", " ");
const badge = (value: string) => `inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ${value === "open" || value === "pending" || value === "flagged" ? "bg-amber-100 text-amber-800" : value === "active" || value === "verified" || value === "reviewed" || value === "success" ? "bg-emerald-100 text-emerald-800" : value === "failed" ? "bg-red-100 text-red-800" : "bg-neutral-100 text-neutral-700"}`;

// Purely decorative — an initials avatar chip, styled like the small
// circular avatar already used elsewhere in the product (e.g. the
// messaging widget), so admin lists don't read as a bare wall of text.
function InitialsAvatar({ name }: { name: string }) {
  const initial = name.trim().charAt(0).toUpperCase() || "?";
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-xs font-bold text-white">
      {initial}
    </div>
  );
}

export default function AdminPage() {
  const { data: me, isLoading: loadingMe } = useMe();
  const [tab, setTab] = useState<Tab>("overview");
  const [userSearch, setUserSearch] = useState("");

  // Local state for Payments filtering & copying tx_ref
  const [paymentSearch, setPaymentSearch] = useState("");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<"all" | "success" | "pending" | "failed">("all");
  const [copiedTxRef, setCopiedTxRef] = useState<string | null>(null);

  const client = useQueryClient();
  const reports = useQuery({ queryKey: ["admin", "reports"], enabled: Boolean(me?.is_admin), queryFn: () => api.get<Paginated<Report>>("/admin/reports?status=open&page_size=100") });
  const pendingUsers = useQuery({ queryKey: ["admin", "pending-users"], enabled: Boolean(me?.is_admin), queryFn: () => api.get<Paginated<AdminUser>>("/admin/users?id_verification_status=pending&page_size=100") });
  const listings = useQuery({ queryKey: ["admin", "listings"], enabled: Boolean(me?.is_admin), queryFn: () => api.get<Paginated<Listing>>("/admin/listings?page_size=100") });
  const payments = useQuery({ queryKey: ["admin", "payments"], enabled: Boolean(me?.is_admin), queryFn: () => api.get<Paginated<Payment>>("/admin/payments?page_size=100") });
  const users = useQuery({ queryKey: ["admin", "users", userSearch], enabled: Boolean(me?.is_admin) && tab === "users", queryFn: () => api.get<Paginated<AdminUser>>(`/admin/users?page_size=100&q=${encodeURIComponent(userSearch)}`) });

  const refresh = () => client.invalidateQueries({ queryKey: ["admin"] });
  const reviewReport = useMutation({ mutationFn: ({ id, status }: { id: string; status: "reviewed" | "dismissed" }) => api.patch(`/admin/reports/${id}`, { status }), onSuccess: refresh });
  const setListing = useMutation({ mutationFn: ({ id, status }: { id: string; status: "active" | "flagged" | "sold" }) => api.patch(`/admin/listings/${id}/status`, { status }), onSuccess: refresh });
  const reviewId = useMutation({ mutationFn: ({ id, decision }: { id: string; decision: "approve" | "reject" }) => api.patch(`/admin/users/${id}/id-verification`, { decision }), onSuccess: refresh });
  const userAction = useMutation({ mutationFn: ({ id, banned }: { id: string; banned: boolean }) => banned ? api.patch(`/admin/users/${id}/unban`, {}) : api.patch(`/admin/users/${id}/ban`, { reason: "Account suspended by marketplace administration" }), onSuccess: refresh });

  const stats = useMemo(() => ({ reports: reports.data?.total ?? 0, verifications: pendingUsers.data?.total ?? 0, flagged: listings.data?.items.filter(item => item.status === "flagged").length ?? 0, revenue: payments.data?.items.filter(item => item.status === "success").reduce((sum, item) => sum + Number(item.amount), 0) ?? 0 }), [reports.data, pendingUsers.data, listings.data, payments.data]);

  // Payment Stats Breakdown
  const paymentStats = useMemo(() => {
    const items = payments.data?.items ?? [];
    const successItems = items.filter(p => p.status === "success");
    const pendingItems = items.filter(p => p.status === "pending");
    const failedItems = items.filter(p => p.status === "failed");
    const totalRev = successItems.reduce((sum, item) => sum + Number(item.amount), 0);

    return {
      totalCount: items.length,
      successCount: successItems.length,
      pendingCount: pendingItems.length,
      failedCount: failedItems.length,
      totalRev,
    };
  }, [payments.data]);

  // Payment Search/Status Filtering
  const filteredPayments = useMemo(() => {
    let list = payments.data?.items ?? [];
    if (paymentStatusFilter !== "all") {
      list = list.filter(p => p.status === paymentStatusFilter);
    }
    if (paymentSearch.trim()) {
      const q = paymentSearch.toLowerCase();
      list = list.filter(p =>
        (p.listing_title?.toLowerCase().includes(q) ?? false) ||
        (p.seller_name?.toLowerCase().includes(q) ?? false) ||
        p.tx_ref.toLowerCase().includes(q)
      );
    }
    return list;
  }, [payments.data, paymentStatusFilter, paymentSearch]);

  const handleCopyTx = (txRef: string) => {
    navigator.clipboard.writeText(txRef);
    setCopiedTxRef(txRef);
    setTimeout(() => setCopiedTxRef(null), 2000);
  };

  if (loadingMe) return <main className="py-24 text-center text-sm font-medium text-neutral-600">Loading admin workspace…</main>;
  if (!me) return (
    <main className="mx-auto max-w-md py-24 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary">
        <Shield size={22} />
      </div>
      <p className="mt-4 text-sm font-medium text-neutral-600">Sign in with an administrator account.</p>
      <Link href="/admin/login" className="mt-4 inline-block rounded-2xl bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground">Admin sign in</Link>
    </main>
  );
  if (!me.is_admin) return (
    <main className="mx-auto max-w-md py-24 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
        <Shield size={22} />
      </div>
      <h1 className="mt-4 text-xl font-black text-neutral-900">Admin access required</h1>
      <p className="mt-2 text-sm font-medium text-neutral-600">This account is not authorized to manage the marketplace.</p>
      <Link href="/admin/login" className="mt-4 inline-block text-sm font-bold text-primary hover:underline">Use a different admin account</Link>
    </main>
  );

  const tabs: { id: Tab; text: string }[] = [{ id: "overview", text: "Overview" }, { id: "reports", text: "Reports" }, { id: "verification", text: "Verification" }, { id: "listings", text: "Listings" }, { id: "payments", text: "Payments" }, { id: "users", text: "Users" }];

  return (
    <main className="mx-auto max-w-6xl space-y-7 px-4 py-8 sm:px-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-primary">Marketplace operations</p>
        <h1 className="mt-1 text-3xl font-black tracking-tight text-neutral-900 md:text-4xl">Admin dashboard</h1>
        <p className="mt-1 text-sm font-medium text-neutral-600">Review trust and safety activity, listings, accounts, and listing-fee payments.</p>
      </div>

      <nav className="flex gap-2 overflow-x-auto border-b border-neutral-100 pb-3">
        {tabs.map(item => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold transition-colors ${tab === item.id ? "bg-primary text-primary-foreground shadow-sm" : "bg-neutral-50 text-neutral-600 hover:bg-neutral-100"}`}
          >
            {item.text}
          </button>
        ))}
      </nav>

      {tab === "overview" && (
        <>
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              ["Open reports", stats.reports, FileWarning, "primary"],
              ["ID reviews", stats.verifications, BadgeCheck, "tertiary"],
              ["Flagged listings", stats.flagged, AlertTriangle, "secondary"],
              ["Fee revenue", `${stats.revenue.toLocaleString()} ETB`, DollarSign, "primary"],
            ].map(([name, value, Icon, accent]) => {
              const CardIcon = Icon as typeof DollarSign;
              const accentClasses =
                accent === "tertiary" ? "bg-tertiary-50 text-tertiary-foreground" :
                accent === "secondary" ? "bg-secondary-50 text-secondary" :
                "bg-primary-50 text-primary";
              return (
                <div key={name as string} className="rounded-2xl border border-neutral-100 bg-surface p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wide text-neutral-500">{name as string}</span>
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${accentClasses}`}>
                      <CardIcon size={15} />
                    </span>
                  </div>
                  <p className="mt-3 text-3xl font-black tracking-tight text-neutral-900">{value as string | number}</p>
                </div>
              );
            })}
          </section>

          <section className="grid gap-6 lg:grid-cols-2">
            <QuickQueue
              title="Open reports"
              empty="No reports waiting for review."
              items={reports.data?.items ?? []}
              render={report => (
                <div key={report.id} className="space-y-2 border-b border-neutral-100 py-3 last:border-0">
                  <p className="font-bold text-neutral-900">{report.listing_title ?? "Deleted listing"}</p>
                  <p className="text-xs font-medium text-neutral-600">Reported by {report.reporter_name}: {report.reason}</p>
                  <div className="flex gap-2">
                    <button onClick={() => reviewReport.mutate({ id: report.id, status: "reviewed" })} className="rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground">Review</button>
                    <button onClick={() => reviewReport.mutate({ id: report.id, status: "dismissed" })} className="rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-bold text-neutral-700">Dismiss</button>
                  </div>
                </div>
              )}
            />
            <QuickQueue
              title="Pending ID verification"
              empty="No identity checks waiting."
              items={pendingUsers.data?.items ?? []}
              render={user => (
                <div key={user.id} className="flex items-center justify-between gap-3 border-b border-neutral-100 py-3 last:border-0">
                  <div className="flex items-center gap-3">
                    <InitialsAvatar name={user.name} />
                    <div>
                      <p className="font-bold text-neutral-900">{user.name}</p>
                      <p className="text-xs font-medium text-neutral-600">{user.phone}</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => reviewId.mutate({ id: user.id, decision: "approve" })} className="rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground">Approve</button>
                    <button onClick={() => reviewId.mutate({ id: user.id, decision: "reject" })} className="rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-bold text-neutral-700">Reject</button>
                  </div>
                </div>
              )}
            />
          </section>
        </>
      )}

      {tab === "reports" && <Panel title="Open reports"><ReportTable reports={reports.data?.items ?? []} action={reviewReport.mutate} /></Panel>}
      {tab === "verification" && <Panel title="Identity verification queue"><VerificationTable users={pendingUsers.data?.items ?? []} action={reviewId.mutate} /></Panel>}

      {tab === "listings" && (
        <Panel title="Listing moderation">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-neutral-100 text-xs font-bold uppercase tracking-wide text-neutral-500">
                <tr>
                  <th className="pb-3 font-semibold">Listing</th>
                  <th className="pb-3 font-semibold">Seller</th>
                  <th className="pb-3 font-semibold">Status</th>
                  <th className="pb-3 font-semibold">Reports</th>
                  <th className="pb-3 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody>
                {listings.data?.items.map(item => (
                  <tr key={item.id} className="border-b border-neutral-100 last:border-0">
                    <td className="py-4">
                      <p className="font-bold text-neutral-900">{item.title}</p>
                      <p className="text-xs font-medium text-neutral-500">{item.price.toLocaleString()} ETB · {item.city}</p>
                    </td>
                    <td className="py-4 font-medium text-neutral-700">{item.seller_name}</td>
                    <td className="py-4"><span className={badge(item.status)}>{label(item.status)}</span></td>
                    <td className="py-4 font-bold text-neutral-800">{item.open_report_count}</td>
                    <td className="py-4">
                      <select
                        value={item.status}
                        onChange={event => setListing.mutate({ id: item.id, status: event.target.value as "active" | "flagged" | "sold" })}
                        className="rounded-xl border border-neutral-200 bg-neutral-50 p-2 text-xs font-semibold outline-none focus:border-primary"
                      >
                        <option value="active">Set active</option>
                        <option value="flagged">Flag</option>
                        <option value="sold">Mark sold</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {tab === "payments" && (
        <section className="space-y-6">
          {/* Top Info Banner */}
          <div className="rounded-[2rem] border border-neutral-100 bg-surface p-8 shadow-sm">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-primary">Fee payments</p>
                <h2 className="mt-1 text-xl font-black tracking-tight text-neutral-900">Listing fee payments & audit</h2>
                <p className="mt-1 text-xs font-medium text-neutral-600">
                  Audit log of Chapa gateway payments. Payment status is verified by webhooks.
                </p>
              </div>
              <span className="mt-2 inline-flex items-center gap-1.5 self-start rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 sm:mt-0 sm:self-auto">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                Live Chapa sync
              </span>
            </div>

            {/* Financial Metrics Bar */}
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-neutral-100 bg-neutral-50 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-neutral-500">
                  <DollarSign size={14} className="text-primary" /> Total fee revenue
                </div>
                <p className="mt-2 text-xl font-black tracking-tight text-neutral-900">
                  {paymentStats.totalRev.toLocaleString()} <span className="text-xs font-medium text-neutral-500">ETB</span>
                </p>
              </div>
              <div className="rounded-2xl border border-neutral-100 bg-neutral-50 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-neutral-500">
                  <TrendingUp size={14} className="text-emerald-600" /> Successful
                </div>
                <p className="mt-2 text-xl font-black tracking-tight text-emerald-600">{paymentStats.successCount}</p>
              </div>
              <div className="rounded-2xl border border-neutral-100 bg-neutral-50 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-neutral-500">
                  <Clock size={14} className="text-amber-600" /> Pending
                </div>
                <p className="mt-2 text-xl font-black tracking-tight text-amber-600">{paymentStats.pendingCount}</p>
              </div>
              <div className="rounded-2xl border border-neutral-100 bg-neutral-50 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-neutral-500">
                  <XCircle size={14} className="text-red-600" /> Failed
                </div>
                <p className="mt-2 text-xl font-black tracking-tight text-red-600">{paymentStats.failedCount}</p>
              </div>
            </div>
          </div>

          {/* Search & Filters */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full max-w-sm">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
              <input
                type="text"
                value={paymentSearch}
                onChange={(e) => setPaymentSearch(e.target.value)}
                placeholder="Search listing, seller, or reference…"
                className="w-full rounded-full border border-neutral-200 bg-surface py-2.5 pl-10 pr-4 text-xs font-medium shadow-sm outline-none focus:border-primary"
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto rounded-full border border-neutral-200 bg-surface p-1 shadow-sm">
              {(["all", "success", "pending", "failed"] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setPaymentStatusFilter(st)}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold capitalize transition-colors ${
                    paymentStatusFilter === st
                      ? "bg-primary text-primary-foreground"
                      : "text-neutral-600 hover:bg-neutral-100"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* Payments Table / List Card */}
          <div className="rounded-[2rem] border border-neutral-100 bg-surface p-8 shadow-sm">
            {filteredPayments.length === 0 ? (
              <div className="py-12 text-center">
                <p className="text-sm font-semibold text-neutral-500">No payment records match your query.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-neutral-100 text-xs font-bold uppercase tracking-wide text-neutral-500">
                    <tr>
                      <th className="pb-3 font-semibold">Listing & seller</th>
                      <th className="pb-3 font-semibold">Tier</th>
                      <th className="pb-3 font-semibold">Amount</th>
                      <th className="pb-3 font-semibold">Status</th>
                      <th className="pb-3 font-semibold">Date & reference</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {filteredPayments.map((payment) => (
                      <tr key={payment.id} className="transition-colors hover:bg-neutral-50">
                        <td className="py-4 pr-4">
                          <p className="font-bold text-neutral-900">
                            {payment.listing_title ?? "Deleted listing"}
                          </p>
                          <p className="text-xs font-medium text-neutral-500">
                            {payment.seller_name ?? "Unknown seller"}
                          </p>
                        </td>
                        <td className="py-4">
                          <span className="inline-block rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-bold capitalize text-neutral-700">
                            {payment.tier}
                          </span>
                        </td>
                        <td className="py-4 font-black text-neutral-900">
                          {Number(payment.amount).toLocaleString()}{" "}
                          <span className="text-xs font-semibold text-neutral-500">{payment.currency}</span>
                        </td>
                        <td className="py-4">
                          <span className={badge(payment.status)}>
                            {payment.status === "success" && <CheckCircle2 size={12} />}
                            {payment.status === "pending" && <Clock size={12} />}
                            {payment.status === "failed" && <XCircle size={12} />}
                            {payment.status}
                          </span>
                        </td>
                        <td className="py-4">
                          <div className="flex items-center gap-2">
                            <span className="rounded-lg border border-neutral-200 bg-neutral-50 px-2 py-1 font-mono text-xs text-neutral-600">
                              {payment.tx_ref}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyTx(payment.tx_ref)}
                              title="Copy transaction ref"
                              className="text-neutral-400 transition-colors hover:text-primary"
                            >
                              {copiedTxRef === payment.tx_ref ? (
                                <Check size={14} className="text-emerald-600" />
                              ) : (
                                <Copy size={14} />
                              )}
                            </button>
                          </div>
                          <p className="mt-1 text-[11px] font-medium text-neutral-400">
                            {payment.paid_at
                              ? new Date(payment.paid_at).toLocaleDateString("en-US", {
                                  month: "short",
                                  day: "numeric",
                                  year: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
                              : new Date(payment.created_at).toLocaleDateString("en-US", {
                                  month: "short",
                                  day: "numeric",
                                  year: "numeric",
                                })}
                          </p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {tab === "users" && (
        <Panel title="Account moderation">
          <div className="relative mb-5 w-full max-w-sm">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
            <input
              value={userSearch}
              onChange={event => setUserSearch(event.target.value)}
              placeholder="Search by name or phone"
              className="w-full rounded-full border border-neutral-200 bg-surface py-2.5 pl-10 pr-4 text-sm font-medium outline-none focus:border-primary"
            />
          </div>
          <div className="space-y-3">
            {users.data?.items.map(user => (
              <div key={user.id} className="flex flex-col gap-3 rounded-2xl border border-neutral-100 bg-surface p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <InitialsAvatar name={user.name} />
                  <div>
                    <p className="font-bold text-neutral-900">
                      {user.name}
                      {user.is_admin && <span className="ml-2 rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">Admin</span>}
                    </p>
                    <p className="text-xs font-medium text-neutral-500">{user.phone} · {user.email ?? "No email"}</p>
                    <div className="mt-1.5">
                      <span className={badge(user.is_banned ? "flagged" : user.id_verification_status)}>{user.is_banned ? "Suspended" : label(user.id_verification_status)}</span>
                    </div>
                  </div>
                </div>
                {!user.is_admin && (
                  <button
                    onClick={() => userAction.mutate({ id: user.id, banned: user.is_banned })}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-colors ${user.is_banned ? "bg-primary text-primary-foreground" : "border border-red-200 text-red-700 hover:bg-red-50"}`}
                  >
                    <Ban size={14} />
                    {user.is_banned ? "Restore account" : "Suspend account"}
                  </button>
                )}
              </div>
            ))}
          </div>
        </Panel>
      )}
    </main>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-[2rem] border border-neutral-100 bg-surface p-8 shadow-sm">
      <h2 className="mb-5 text-xl font-black tracking-tight text-neutral-900">{title}</h2>
      {children}
    </section>
  );
}

function QuickQueue<T>({ title, empty, items, render }: { title: string; empty: string; items: T[]; render: (item: T) => ReactNode }) {
  return (
    <section className="rounded-2xl border border-neutral-100 bg-surface p-6 shadow-sm">
      <h2 className="mb-2 text-lg font-bold text-neutral-900">{title}</h2>
      {items.length ? items.slice(0, 5).map(render) : <p className="py-5 text-sm font-medium text-neutral-500">{empty}</p>}
    </section>
  );
}

function ReportTable({ reports, action }: { reports: Report[]; action: (data: { id: string; status: "reviewed" | "dismissed" }) => void }) {
  return (
    <div className="space-y-3">
      {reports.map(report => (
        <div key={report.id} className="rounded-2xl border border-neutral-100 bg-neutral-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-bold text-neutral-900">{report.listing_title ?? "Deleted listing"}</p>
              <p className="text-xs font-medium text-neutral-500">Reporter: {report.reporter_name}</p>
            </div>
            <span className={badge(report.status)}>{report.status}</span>
          </div>
          <p className="mt-3 text-sm font-medium text-neutral-700">{report.reason}</p>
          <div className="mt-3 flex gap-2">
            <button onClick={() => action({ id: report.id, status: "reviewed" })} className="rounded-full bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground">Mark reviewed</button>
            <button onClick={() => action({ id: report.id, status: "dismissed" })} className="rounded-full border border-neutral-200 bg-surface px-3.5 py-2 text-xs font-bold text-neutral-700">Dismiss</button>
          </div>
        </div>
      ))}
    </div>
  );
}

function VerificationTable({ users, action }: { users: AdminUser[]; action: (data: { id: string; decision: "approve" | "reject" }) => void }) {
  return (
    <div className="space-y-3">
      {users.length ? users.map(user => (
        <div key={user.id} className="flex flex-col gap-4 rounded-2xl border border-neutral-100 bg-neutral-50 p-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <InitialsAvatar name={user.name} />
            <div className="min-w-0">
              <p className="font-bold text-neutral-900">{user.name}</p>
              <p className="text-xs font-medium text-neutral-500">{user.phone} · {user.email ?? "No email"}</p>
              <p className="mt-2 text-xs font-bold text-neutral-700">
                National ID: <span className="font-mono font-medium">{user.national_id_number ?? "Not provided"}</span>
              </p>
              {user.national_id_photo_url ? (
                <a
                  href={user.national_id_photo_url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 block w-fit"
                >
                  <img
                    src={user.national_id_photo_url}
                    alt={`National ID for ${user.name}`}
                    className="h-28 w-44 rounded-xl border border-neutral-200 object-cover"
                  />
                  <span className="mt-1 block text-[11px] font-bold text-primary hover:underline">Open full-size photo</span>
                </a>
              ) : (
                <p className="mt-2 text-xs font-semibold text-red-600">ID photo missing</p>
              )}
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            <button onClick={() => action({ id: user.id, decision: "approve" })} className="inline-flex items-center gap-1 rounded-full bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground">
              <CheckCircle2 size={14} />Approve
            </button>
            <button onClick={() => action({ id: user.id, decision: "reject" })} className="rounded-full border border-neutral-200 bg-surface px-3.5 py-2 text-xs font-bold text-neutral-700">Reject</button>
          </div>
        </div>
      )) : <p className="py-5 text-sm font-medium text-neutral-500">No identity checks are waiting.</p>}
    </div>
  );
}