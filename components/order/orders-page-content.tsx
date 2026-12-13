"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import { Search, Loader2, Eye, Calendar, X, RotateCcw, AlertTriangle, Package, RefreshCw, CheckCircle, XCircle, Clock, MessageSquare, DollarSign, Truck, ExternalLink, User, FileText } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { supabase } from "@/app/[locale]/supabase-client";
import { formatAed } from "@/lib/pricing";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import Image from "next/image";

// ============ TYPES ============
type OrderRow = {
    id: string;
    order_number: string;
    status: string;
    total: number;
    created_at: string;
};

type ReturnRequest = {
    id: string;
    order_id: string;
    reason: string;
    notes: string | null;
    images: string[] | null;
    status: string;
    refund_amount: number | null;
    refund_method: string | null;
    created_at: string;
    updated_at: string;
    admin_notes: string | null;
    tracking_number: string | null;
    return_reason_category: string | null;
    orders?: {
        order_number: string;
        total: number;
    };
};

// ============ STATUS CONFIG ============
const ORDER_STATUS_STEPS = ["pending", "processing", "shipped", "delivered"];
const RETURN_STATUSES = [
    { id: "pending", label: "pending", color: "bg-yellow-500", icon: Clock },
    { id: "approved", label: "approved", color: "bg-blue-500", icon: CheckCircle },
    { id: "rejected", label: "rejected", color: "bg-red-500", icon: XCircle },
    { id: "completed", label: "completed", color: "bg-green-500", icon: CheckCircle },
    { id: "refunded", label: "refunded", color: "bg-purple-500", icon: RotateCcw },
];

const RETURN_REASON_CATEGORIES = [
    { id: "defective", label: "defective", icon: AlertTriangle },
    { id: "wrong_item", label: "wrong_item", icon: Package },
    { id: "size_issue", label: "size_issue", icon: User },
    { id: "not_as_described", label: "not_as_described", icon: FileText },
    { id: "changed_mind", label: "changed_mind", icon: RefreshCw },
    { id: "other", label: "other", icon: MessageSquare },
];

function statusPillClass(status: string) {
    switch (status) {
        case "delivered": return "bg-emerald-500 text-white";
        case "shipped": return "bg-blue-500 text-white";
        case "processing": return "bg-amber-500 text-white";
        case "cancelled": return "bg-rose-500 text-white";
        default: return "bg-gray-500 text-white";
    }
}

function statusProgress(status: string) {
    const index = ORDER_STATUS_STEPS.indexOf(status);
    if (index < 0) return 10;
    return ((index + 1) / ORDER_STATUS_STEPS.length) * 100;
}

function getReturnStatusBadge(status: string, t: any) {
    const config = RETURN_STATUSES.find(s => s.id === status) || { label: status, color: "bg-gray-500", icon: Clock };
    const Icon = config.icon;
    return (
        <Badge className={cn("rounded-full px-2 py-0.5 text-white flex items-center gap-1 text-[10px]", config.color)}>
            <Icon className="h-2.5 w-2.5" />
            {t(`returnStatus.${config.label}`)}
        </Badge>
    );
}

const PAGE_SIZE = 8;

export function OrdersPageContent() {
    const router = useRouter();
    const locale = useLocale();
    const t = useTranslations("orders");
    const [loading, setLoading] = useState(true);
    const [query, setQuery] = useState("");
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [totalCount, setTotalCount] = useState(0);
    const [orders, setOrders] = useState<OrderRow[]>([]);
    const [latestOrder, setLatestOrder] = useState<OrderRow | null>(null);
    const [activeTab, setActiveTab] = useState<"orders" | "returns">("orders");

    // Return requests states
    const [returnRequests, setReturnRequests] = useState<ReturnRequest[]>([]);
    const [returnsTotalCount, setReturnsTotalCount] = useState(0);
    const [returnsPage, setReturnsPage] = useState(1);
    const [returnsLoading, setReturnsLoading] = useState(false);
    const [returnStatusFilter, setReturnStatusFilter] = useState<string>("all");
    const [viewReturnDialogOpen, setViewReturnDialogOpen] = useState(false);
    const [selectedReturn, setSelectedReturn] = useState<ReturnRequest | null>(null);

    // Date filter states
    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");
    const [showDateFilter, setShowDateFilter] = useState(false);

    const totalPages = useMemo(() => Math.max(1, Math.ceil(totalCount / PAGE_SIZE)), [totalCount]);
    const returnsTotalPages = useMemo(() => Math.max(1, Math.ceil(returnsTotalCount / PAGE_SIZE)), [returnsTotalCount]);

    // Orders fetch
    useEffect(() => {
        const timer = setTimeout(() => {
            setSearch(query.trim());
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [query]);

    useEffect(() => {
        setPage(1);
    }, [dateFrom, dateTo]);

    // Fetch orders
    const fetchOrders = useCallback(async () => {
        setLoading(true);
        try {
            const { data: authData } = await supabase.auth.getUser();
            if (!authData.user) {
                setOrders([]);
                setLatestOrder(null);
                setTotalCount(0);
                setLoading(false);
                return;
            }

            const latestPromise = supabase
                .from("orders")
                .select("id, order_number, status, total, created_at")
                .eq("user_id", authData.user.id)
                .order("created_at", { ascending: false })
                .limit(1)
                .maybeSingle();

            let listQuery = supabase
                .from("orders")
                .select("id, order_number, status, total, created_at", { count: "exact" })
                .eq("user_id", authData.user.id)
                .order("created_at", { ascending: false });

            if (search) {
                listQuery = listQuery.or(`order_number.ilike.%${search}%,status.ilike.%${search}%`);
            }
            if (dateFrom) {
                listQuery = listQuery.gte("created_at", `${dateFrom}T00:00:00`);
            }
            if (dateTo) {
                listQuery = listQuery.lte("created_at", `${dateTo}T23:59:59`);
            }

            const from = (page - 1) * PAGE_SIZE;
            const to = from + PAGE_SIZE - 1;

            const [latestRes, listRes] = await Promise.all([latestPromise, listQuery.range(from, to)]);

            if (latestRes.error) throw latestRes.error;
            if (listRes.error) throw listRes.error;

            setLatestOrder((latestRes.data as OrderRow | null) ?? null);
            setOrders((listRes.data as OrderRow[]) ?? []);
            setTotalCount(listRes.count ?? 0);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    }, [page, search, dateFrom, dateTo]);

    // Fetch return requests
    const fetchReturnRequests = useCallback(async () => {
        setReturnsLoading(true);
        try {
            const { data: authData } = await supabase.auth.getUser();
            if (!authData.user) {
                setReturnRequests([]);
                setReturnsTotalCount(0);
                setReturnsLoading(false);
                return;
            }

            let query = supabase
                .from("return_requests")
                .select(`
                    id,
                    order_id,
                    reason,
                    notes,
                    images,
                    status,
                    refund_amount,
                    refund_method,
                    created_at,
                    updated_at,
                    admin_notes,
                    tracking_number,
                    return_reason_category,
                    orders:order_id (
                        order_number,
                        total
                    )
                `, { count: "exact" })
                .eq("user_id", authData.user.id)
                .order("created_at", { ascending: false });

            if (returnStatusFilter !== "all") {
                query = query.eq("status", returnStatusFilter);
            }

            const from = (returnsPage - 1) * PAGE_SIZE;
            const to = from + PAGE_SIZE - 1;
            query = query.range(from, to);

            const { data, error, count } = await query;

            if (error) throw error;

            setReturnRequests(
              (data || []).map((item) => ({
                ...item,
                orders: item.orders?.[0] ?? undefined,
              }))
            );
            setReturnsTotalCount(count || 0);
        } catch (error) {
            console.error("Error fetching return requests:", error);
        } finally {
            setReturnsLoading(false);
        }
    }, [returnsPage, returnStatusFilter]);

    useEffect(() => {
        fetchOrders();
    }, [fetchOrders]);

    useEffect(() => {
        if (activeTab === "returns") {
            fetchReturnRequests();
        }
    }, [activeTab, fetchReturnRequests]);

    const clearFilters = () => {
        setQuery("");
        setSearch("");
        setDateFrom("");
        setDateTo("");
        setPage(1);
        setReturnStatusFilter("all");
        setReturnsPage(1);
    };

    const hasActiveFilters = query !== "" || dateFrom !== "" || dateTo !== "";

    const today = new Date().toISOString().split('T')[0];

    const getReasonCategoryLabel = (category: string | null, t: any) => {
        const cat = RETURN_REASON_CATEGORIES.find(c => c.id === category);
        if (!cat) return t(`returnReason.other`);
        return t(`returnReason.${cat.label}`);
    };

    return (
        <div className="min-h-screen bg-background pt-24 pb-16">
            <div className="max-w-6xl mx-auto px-4 md:px-8 space-y-8">
                {/* Header Section */}
                <header className="text-center space-y-3">
                    <p className="text-[11px] font-black uppercase tracking-[0.2em] text-primary/60">
                        {t("badge")}
                    </p>
                    <h1 className="text-4xl md:text-5xl font-black text-primary tracking-tight">
                        {t("title")}
                    </h1>
                    <p className="text-base text-foreground/70 max-w-md mx-auto">
                        {t("subtitle")}
                    </p>
                </header>

                {/* Tabs Section */}
                <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "orders" | "returns")} className="w-full">
                    <TabsList className="grid w-full max-w-md mx-auto grid-cols-2 bg-muted/50 p-1 rounded-2xl">
                        <TabsTrigger value="orders" className="rounded-xl data-[state=active]:bg-primary data-[state=active]:text-primary-foreground font-black text-sm gap-2">
                            <Package className="w-4 h-4" />
                            {t("tabs.orders")}
                        </TabsTrigger>
                        <TabsTrigger value="returns" className="rounded-xl data-[state=active]:bg-primary data-[state=active]:text-primary-foreground font-black text-sm gap-2">
                            <RotateCcw className="w-4 h-4" />
                            {t("tabs.returns")}
                        </TabsTrigger>
                    </TabsList>

                    {/* ============ ORDERS TAB ============ */}
                    <TabsContent value="orders" className="space-y-6 mt-6">
                        {/* Latest Order Section */}
                        <section className="rounded-2xl border-2 border-primary/20 p-6 md:p-8 bg-gradient-to-br from-primary/5 via-background to-background transition-all duration-300 hover:border-primary/40">
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                                <div>
                                    <p className="text-xs uppercase tracking-widest text-primary/70 font-bold">
                                        {t("latestOrder")}
                                    </p>
                                    {latestOrder ? (
                                        <>
                                            <p className="mt-2 text-3xl font-black text-primary tracking-tight">
                                                #{latestOrder.order_number}
                                            </p>
                                            <p className="text-sm text-foreground/60 mt-1">
                                                {t("currentStatus")}:{" "}
                                                <span className="font-semibold text-foreground capitalize">
                                                    {t(`status.${latestOrder.status}`)}
                                                </span>
                                            </p>
                                        </>
                                    ) : (
                                        <p className="mt-2 text-base text-foreground/50">{t("noOrders")}</p>
                                    )}
                                </div>
                                {latestOrder ? (
                                    <Button asChild className="h-11 px-6 font-bold bg-primary text-primary-foreground hover:bg-primary/90 transition-all duration-200 shadow-md hover:shadow-lg">
                                        <Link href={`/orders/${latestOrder.id}`}>{t("trackLatest")}</Link>
                                    </Button>
                                ) : null}
                            </div>
                            {latestOrder ? (
                                <div className="mt-6">
                                    <div className="h-2 bg-primary/10 rounded-full overflow-hidden">
                                        <div
                                            className="h-full rounded-full bg-primary transition-all duration-700 ease-out"
                                            style={{ width: `${statusProgress(latestOrder.status)}%` }}
                                        />
                                    </div>
                                    <div className="flex items-center justify-between mt-3 text-[10px] font-bold uppercase tracking-wider text-foreground/50">
                                        <span>{t("steps.placed")}</span>
                                        <span>{t("steps.processing")}</span>
                                        <span>{t("steps.shipped")}</span>
                                        <span>{t("steps.delivered")}</span>
                                    </div>
                                </div>
                            ) : null}
                        </section>

                        {/* Orders List Section */}
                        <section className="rounded-2xl border-2 border-primary/10 p-5 md:p-6">
                            {/* Filters */}
                            <div className="flex flex-col gap-4 mb-6">
                                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                                    <div className="relative w-full md:max-w-sm">
                                        <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-foreground/40" />
                                        <input
                                            value={query}
                                            onChange={(e) => setQuery(e.target.value)}
                                            placeholder={t("searchPlaceholder")}
                                            className="w-full h-11 rounded-xl border-2 border-primary/10 bg-background pl-10 pr-4 text-sm outline-none transition-all duration-200 focus:border-primary/40 focus:ring-2 focus:ring-primary/20 hover:border-primary/30"
                                        />
                                    </div>
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setShowDateFilter(!showDateFilter)}
                                            className="gap-2 border-2 border-primary/20 hover:bg-primary hover:text-primary-foreground hover:border-primary transition-all duration-200"
                                        >
                                            <Calendar className="w-4 h-4" />
                                            {showDateFilter ? t("hideDateFilter") : t("filterByDate")}
                                        </Button>
                                        {hasActiveFilters && (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={clearFilters}
                                                className="gap-1 text-rose-600 hover:text-rose-700 hover:bg-rose-50 transition-all duration-200"
                                            >
                                                <X className="w-4 h-4" />
                                                {t("clear")}
                                            </Button>
                                        )}
                                        <p className="text-sm font-semibold text-foreground/60 ml-auto">
                                            {t("count", { count: totalCount })}
                                        </p>
                                    </div>
                                </div>

                                {showDateFilter && (
                                    <div className="flex flex-col sm:flex-row items-end gap-3 p-4 rounded-xl border-2 border-primary/10 bg-background">
                                        <div className="w-full sm:w-auto">
                                            <label className="text-xs font-bold text-foreground/70 block mb-1.5">{t("fromDate")}</label>
                                            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} max={dateTo || today} className="w-full sm:w-48 px-3 py-2 rounded-lg border-2 border-primary/10 bg-background text-sm outline-none transition-all duration-200 focus:border-primary/40 focus:ring-2 focus:ring-primary/20 hover:border-primary/30" />
                                        </div>
                                        <div className="w-full sm:w-auto">
                                            <label className="text-xs font-bold text-foreground/70 block mb-1.5">{t("toDate")}</label>
                                            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} min={dateFrom || undefined} max={today} className="w-full sm:w-48 px-3 py-2 rounded-lg border-2 border-primary/10 bg-background text-sm outline-none transition-all duration-200 focus:border-primary/40 focus:ring-2 focus:ring-primary/20 hover:border-primary/30" />
                                        </div>
                                        {(dateFrom || dateTo) && (
                                            <Button variant="ghost" size="sm" onClick={() => { setDateFrom(""); setDateTo(""); }} className="text-primary hover:text-primary/80 hover:bg-primary/10">
                                                {t("clearDates")}
                                            </Button>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Orders Table */}
                            {loading ? (
                                <div className="h-64 flex items-center justify-center">
                                    <Loader2 className="w-8 h-8 animate-spin text-primary" />
                                </div>
                            ) : (
                                <>
                                    <div className="overflow-x-auto">
                                        <table className="w-full">
                                            <thead>
                                                <tr className="border-b-2 border-primary/20">
                                                    <th className="text-left text-foreground/80 font-bold py-4">{t("table.date")}</th>
                                                    <th className="text-left text-foreground/80 font-bold py-4">{t("table.order")}</th>
                                                    <th className="text-left text-foreground/80 font-bold py-4">{t("table.status")}</th>
                                                    <th className="text-right text-foreground/80 font-bold py-4">{t("table.total")}</th>
                                                    <th className="text-right text-foreground/80 font-bold py-4">{t("table.action")}</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {orders.length === 0 ? (
                                                    <tr>
                                                        <td colSpan={5} className="text-center py-16 text-foreground/50 text-base">{t("noOrdersFound")}</td>
                                                    </tr>
                                                ) : (
                                                    orders.map((order) => (
                                                        <tr key={order.id} className="border-b border-primary/5 cursor-pointer transition-all duration-200 hover:bg-primary/5 group" onClick={() => router.push(`/orders/${order.id}`)}>
                                                            <td className="py-4 text-foreground/70">{new Date(order.created_at).toLocaleDateString(locale, { year: "numeric", month: "short", day: "numeric" })}</td>
                                                            <td className="font-bold text-primary group-hover:text-primary/80 transition-colors duration-200">{order.order_number}</td>
                                                            <td><span className={`inline-flex px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wide ${statusPillClass(order.status)}`}>{t(`status.${order.status}`)}</span></td>
                                                            <td className="text-right font-bold text-foreground">{formatAed(order.total, locale)}</td>
                                                            <td className="text-right">
                                                                <Button size="sm" variant="ghost" className="font-bold gap-1.5 hover:bg-primary/10">
                                                                    <Eye className="w-4 h-4 text-primary" /> {t("table.action")}
                                                                </Button>
                                                            </td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Pagination */}
                                    <div className="mt-6 flex items-center justify-between gap-3 pt-4 border-t-2 border-primary/10">
                                        <Button variant="outline" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className="border-2 border-primary/20 hover:bg-primary hover:text-primary-foreground">{t("pagination.previous")}</Button>
                                        <p className="text-sm font-semibold text-foreground/70">{t("pagination.page", { page, total: totalPages })}</p>
                                        <Button variant="outline" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="border-2 border-primary/20 hover:bg-primary hover:text-primary-foreground">{t("pagination.next")}</Button>
                                    </div>
                                </>
                            )}
                        </section>
                    </TabsContent>

                    {/* ============ RETURNS TAB ============ */}
                    <TabsContent value="returns" className="space-y-6 mt-6">
                        <section className="rounded-2xl border-2 border-primary/10 p-5 md:p-6">
                            {/* Returns Header */}
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                                <div>
                                    <h2 className="text-xl font-black flex items-center gap-2">
                                        <RotateCcw className="w-5 h-5 text-primary" />
                                        {t("returns.title")}
                                    </h2>
                                    <p className="text-sm text-muted-foreground">{t("returns.subtitle")}</p>
                                </div>
                                <div className="flex items-center gap-3">
                                    <Select value={returnStatusFilter} onValueChange={setReturnStatusFilter}>
                                        <SelectTrigger className="w-[140px] h-9 text-sm">
                                            <SelectValue placeholder={t("returns.filterStatus")} />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">{t("returns.all")}</SelectItem>
                                            {RETURN_STATUSES.map(status => (
                                                <SelectItem key={status.id} value={status.id}>{t(`returnStatus.${status.label}`)}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <Button variant="outline" size="sm" onClick={() => { setReturnStatusFilter("all"); setReturnsPage(1); }}>
                                        <RefreshCw className="w-3 h-3 mr-1" /> {t("returns.reset")}
                                    </Button>
                                </div>
                            </div>

                            {/* Returns Table */}
                            {returnsLoading ? (
                                <div className="h-64 flex items-center justify-center">
                                    <Loader2 className="w-8 h-8 animate-spin text-primary" />
                                </div>
                            ) : returnRequests.length === 0 ? (
                                <div className="text-center py-16">
                                    <div className="w-20 h-20 rounded-full  flex items-center justify-center mx-auto mb-4">
                                        <RotateCcw className="w-10 h-10 text-muted-foreground/30" />
                                    </div>
                                    <h3 className="text-lg font-black mb-2">{t("returns.noReturns")}</h3>
                                    <p className="text-sm text-muted-foreground">{t("returns.noReturnsDesc")}</p>
                                </div>
                            ) : (
                                <>
                                    <div className="overflow-x-auto">
                                        <table className="w-full">
                                            <thead>
                                                <tr className="border-b-2 border-primary/20">
                                                    <th className="text-left text-foreground/80 font-bold py-4">{t("returns.table.requestDate")}</th>
                                                    <th className="text-left text-foreground/80 font-bold py-4">{t("returns.table.order")}</th>
                                                    <th className="text-left text-foreground/80 font-bold py-4">{t("returns.table.reason")}</th>
                                                    <th className="text-left text-foreground/80 font-bold py-4">{t("returns.table.status")}</th>
                                                    <th className="text-right text-foreground/80 font-bold py-4">{t("returns.table.refundAmount")}</th>
                                                    <th className="text-right text-foreground/80 font-bold py-4">{t("returns.table.action")}</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {returnRequests.map((req) => (
                                                    <tr key={req.id} className="border-b border-primary/5 cursor-pointer transition-all duration-200 hover:bg-primary/5 group" onClick={() => { setSelectedReturn(req); setViewReturnDialogOpen(true); }}>
                                                        <td className="py-4 text-foreground/70">{format(new Date(req.created_at), "MMM d, yyyy")}</td>
                                                        <td className="font-mono text-sm font-bold">{req.orders?.order_number || "N/A"}</td>
                                                        <td>
                                                            <Badge variant="outline" className="rounded-full text-[10px]">
                                                                {getReasonCategoryLabel(req.return_reason_category, t)}
                                                            </Badge>
                                                        </td>
                                                        <td>{getReturnStatusBadge(req.status, t)}</td>
                                                        <td className="text-right font-bold">{req.refund_amount ? formatAed(req.refund_amount, locale) : "—"}</td>
                                                        <td className="text-right">
                                                            <Button size="sm" variant="ghost" className="font-bold gap-1.5 hover:bg-primary/10">
                                                                <Eye className="w-4 h-4 text-primary" /> {t("returns.table.view")}
                                                            </Button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Returns Pagination */}
                                    {returnsTotalPages > 1 && (
                                        <div className="mt-6 flex items-center justify-between gap-3 pt-4 border-t-2 border-primary/10">
                                            <Button variant="outline" onClick={() => setReturnsPage((p) => Math.max(1, p - 1))} disabled={returnsPage <= 1} className="border-2 border-primary/20">
                                                {t("pagination.previous")}
                                            </Button>
                                            <p className="text-sm font-semibold text-foreground/70">{t("pagination.page", { page: returnsPage, total: returnsTotalPages })}</p>
                                            <Button variant="outline" onClick={() => setReturnsPage((p) => Math.min(returnsTotalPages, p + 1))} disabled={returnsPage >= returnsTotalPages} className="border-2 border-primary/20">
                                                {t("pagination.next")}
                                            </Button>
                                        </div>
                                    )}
                                </>
                            )}
                        </section>
                    </TabsContent>
                </Tabs>

                {/* Concierge Section */}
                <section className="rounded-2xl bg-primary p-6 md:p-8 transition-all duration-300 hover:shadow-xl">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <p className="text-xl font-black text-primary-foreground tracking-tight">{t("concierge.title")}</p>
                            <p className="text-sm text-primary-foreground/80 mt-1">{t("concierge.description")}</p>
                        </div>
                    </div>
                </section>
            </div>

            {/* View Return Dialog */}
            <Dialog open={viewReturnDialogOpen} onOpenChange={setViewReturnDialogOpen}>
                <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto sm:max-w-2xl rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-2xl font-black">
                            <RotateCcw className="w-5 h-5 text-primary" />
                            {t("returns.dialog.title")}
                        </DialogTitle>
                        <DialogDescription>{t("returns.dialog.subtitle")}</DialogDescription>
                    </DialogHeader>

                    {selectedReturn && (
                        <div className="space-y-6">
                            {/* Status Banner */}
                            <div className={cn(
                                "p-4 rounded-xl flex items-center gap-3",
                                selectedReturn.status === "pending" && "bg-yellow-50 border border-yellow-200",
                                selectedReturn.status === "approved" && "bg-blue-50 border border-blue-200",
                                selectedReturn.status === "rejected" && "bg-red-50 border border-red-200",
                                selectedReturn.status === "completed" && "bg-green-50 border border-green-200",
                                selectedReturn.status === "refunded" && "bg-purple-50 border border-purple-200",
                            )}>
                                {getReturnStatusBadge(selectedReturn.status, t)}
                                <p className="text-sm font-medium">
                                    {selectedReturn.status === "pending" && t("returns.dialog.statusPending")}
                                    {selectedReturn.status === "approved" && t("returns.dialog.statusApproved")}
                                    {selectedReturn.status === "rejected" && t("returns.dialog.statusRejected")}
                                    {selectedReturn.status === "completed" && t("returns.dialog.statusCompleted")}
                                    {selectedReturn.status === "refunded" && t("returns.dialog.statusRefunded")}
                                </p>
                            </div>

                            {/* Request Details */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <p className="text-xs text-muted-foreground">{t("returns.dialog.requestId")}</p>
                                    <p className="font-mono text-sm">{selectedReturn.id.slice(0, 8)}...</p>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-xs text-muted-foreground">{t("returns.dialog.createdAt")}</p>
                                    <p className="text-sm">{format(new Date(selectedReturn.created_at), "MMM d, yyyy 'at' h:mm a")}</p>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-xs text-muted-foreground">{t("returns.dialog.orderNumber")}</p>
                                    <p className="font-mono text-sm font-bold">{selectedReturn.orders?.order_number}</p>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-xs text-muted-foreground">{t("returns.dialog.orderTotal")}</p>
                                    <p className="font-bold">{formatAed(selectedReturn.orders?.total || 0, locale)}</p>
                                </div>
                            </div>

                            {/* Reason */}
                            <div className="border rounded-xl p-4">
                                <h3 className="font-bold text-sm mb-2 flex items-center gap-2">
                                    <AlertTriangle className="w-4 h-4 text-yellow-500" />
                                    {t("returns.dialog.reason")}
                                </h3>
                                <p className="text-sm text-muted-foreground">{selectedReturn.reason}</p>
                                {selectedReturn.return_reason_category && (
                                    <Badge variant="outline" className="mt-2 text-[10px]">
                                        {getReasonCategoryLabel(selectedReturn.return_reason_category, t)}
                                    </Badge>
                                )}
                            </div>

                            {/* Customer Notes */}
                            {selectedReturn.notes && (
                                <div className="border rounded-xl p-4">
                                    <h3 className="font-bold text-sm mb-2 flex items-center gap-2">
                                        <MessageSquare className="w-4 h-4 text-blue-500" />
                                        {t("returns.dialog.customerNotes")}
                                    </h3>
                                    <p className="text-sm text-muted-foreground">{selectedReturn.notes}</p>
                                </div>
                            )}

                            {/* Admin Notes */}
                            {selectedReturn.admin_notes && (
                                <div className="bg-blue-50 border border-blue-100 rounded-xl p-4">
                                    <h3 className="font-bold text-sm mb-2 flex items-center gap-2 text-blue-700">
                                        <User className="w-4 h-4" />
                                        {t("returns.dialog.adminNotes")}
                                    </h3>
                                    <p className="text-sm text-blue-600">{selectedReturn.admin_notes}</p>
                                </div>
                            )}

                            {/* Refund Info */}
                            {(selectedReturn.status === "approved" || selectedReturn.status === "refunded" || selectedReturn.status === "completed") && (
                                <div className="border-2 border-green-200 bg-green-50 rounded-xl p-4">
                                    <h3 className="font-bold text-sm mb-3 flex items-center gap-2 text-green-700">
                                        <DollarSign className="w-4 h-4" />
                                        {t("returns.dialog.refundInfo")}
                                    </h3>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <p className="text-xs text-green-600">{t("returns.dialog.refundAmount")}</p>
                                            <p className="text-xl font-bold text-green-700">{formatAed(selectedReturn.refund_amount || 0, locale)}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-green-600">{t("returns.dialog.refundMethod")}</p>
                                            <p className="font-medium capitalize">{selectedReturn.refund_method?.replace("_", " ") || "—"}</p>
                                        </div>
                                        {selectedReturn.tracking_number && (
                                            <div className="col-span-2">
                                                <p className="text-xs text-green-600">{t("returns.dialog.trackingNumber")}</p>
                                                <p className="font-mono text-sm">{selectedReturn.tracking_number}</p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Images */}
                            {selectedReturn.images && selectedReturn.images.length > 0 && (
                                <div>
                                    <h3 className="font-bold text-sm mb-3">{t("returns.dialog.images")}</h3>
                                    <div className="grid grid-cols-3 gap-2">
                                        {selectedReturn.images.map((img, idx) => (
                                            <div key={idx} className="border rounded-lg overflow-hidden">
                                                <img src={img} alt={`Return ${idx + 1}`} className="w-full h-24 object-cover" />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    <DialogFooter className="mt-4">
                        <Button variant="outline" onClick={() => setViewReturnDialogOpen(false)}>{t("returns.dialog.close")}</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}