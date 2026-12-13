"use client";

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { format } from "date-fns";
import { DateRange } from "react-day-picker";
import {
  Wallet,
  Landmark,
  QrCode,
  History,
  TrendingUp,
  ArrowUpRight,
  ArrowDownLeft,
  Loader2,
  AlertCircle,
  Plus,
  Minus,
  RefreshCw,
  Search,
  Calendar as CalendarIcon,
  Filter,
  CreditCard,
  Gift,
  CheckCircle2,
  XCircle,
  Gavel
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { supabase } from "@/app/[locale]/supabase-client";
import { Wallet as WalletType, WalletTransaction, GiftCard } from "@/app/[locale]/types";
import { toast } from "sonner";
import { useLocale } from "next-intl";
import { formatAed } from "@/lib/pricing";
import { useRouter, useSearchParams } from "next/navigation";

export default function WalletPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [wallet, setWallet] = useState<WalletType | null>(null);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingTransactions, setLoadingTransactions] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  // Filter states
  const [date, setDate] = useState<DateRange | undefined>({
    from: undefined,
    to: undefined,
  });

  // Add Funds states
  const [isAddFundsOpen, setIsAddFundsOpen] = useState(false);
  const [targetWallet, setTargetWallet] = useState<"cash" | "auction">("cash");
  const [addFundsMode, setAddFundsMode] = useState<"fixed" | "giftcard">("fixed");
  const [amount, setAmount] = useState<string>("");
  const [giftCardCode, setGiftCardCode] = useState<string>("");
  const [processingAddFunds, setProcessingAddFunds] = useState(false);

  // Get current user
  const getCurrentUser = useCallback(async () => {
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) {
        router.push("/login");
        return null;
      }
      setUserId(user.id);
      return user.id;
    } catch (err) {
      console.error("Error getting user:", err);
      setError("Please login to view your wallet");
      return null;
    }
  }, [router]);

  // Fetch transactions
  const fetchTransactions = useCallback(async () => {
    if (!userId) return;

    setLoadingTransactions(true);
    try {
      let query = supabase
        .from("wallet_transactions")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (date?.from) {
        query = query.gte("created_at", date.from.toISOString());
      }
      if (date?.to) {
        // Set to end of day
        const toDate = new Date(date.to);
        toDate.setHours(23, 59, 59, 999);
        query = query.lte("created_at", toDate.toISOString());
      }

      const { data, error } = await query;
      if (error) throw error;
      setTransactions(data || []);
    } catch (err) {
      console.error("Error fetching transactions:", err);
      toast.error("Could not load transactions");
    } finally {
      setLoadingTransactions(false);
    }
  }, [userId, date]);

  // Fetch or create wallet
  const fetchWallet = useCallback(async () => {
    const uid = await getCurrentUser();
    if (!uid) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);

      let { data: existingWallet, error: fetchError } = await supabase
        .from("wallets")
        .select("*")
        .eq("user_id", uid)
        .maybeSingle();

      if (fetchError && fetchError.code !== "PGRST116") {
        console.error("Fetch error:", fetchError);
        throw fetchError;
      }

      if (existingWallet) {
        setWallet(existingWallet);
      } else {
        setError("Wallet not found. Please contact support.");
        toast.error("Could not find your wallet");
      }

      // Fetch transactions after wallet is ready
      await fetchTransactions();
    } catch (err) {
      console.error("Wallet error:", err);
      setError("Failed to load wallet data. Please try again.");
      toast.error("Could not load wallet");
    } finally {
      setLoading(false);
    }
  }, [getCurrentUser, fetchTransactions]);

  // Handle Add Funds
  const handleAddFunds = async () => {
    if (!userId || !wallet) return;

    setProcessingAddFunds(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;

      if (addFundsMode === "fixed") {
        const finalAmount = parseFloat(amount);
        if (isNaN(finalAmount) || finalAmount <= 0) {
          toast.error("Please enter a valid amount");
          setProcessingAddFunds(false);
          return;
        }

        // Use Order API for Wallet Topup (Stripe)
        const response = await fetch("/api/orders", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            type: "wallet_topup",
            
            amount: finalAmount,
            targetWallet: targetWallet,
            paymentMethod: "card",
          }),
        });

        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Failed to initiate topup");

        if (payload.checkoutUrl) {
          window.location.href = payload.checkoutUrl;
        } else if (payload.redirectUrl) {
          toast.success("Funds added successfully");
          setIsAddFundsOpen(false);
          setAmount("");
          // Use localized redirect if it's a relative path
          const targetUrl = payload.redirectUrl.startsWith("/") 
            ? `/${useLocale()}${payload.redirectUrl}` 
            : payload.redirectUrl;
          router.push(targetUrl);
          await fetchWallet();
        } else {
          toast.success("Funds added successfully");
          setIsAddFundsOpen(false);
          setAmount("");
          await fetchWallet();
        }
      } else {
        // Gift Card Redemption for Wallet Topup
        if (!giftCardCode) {
          toast.error("Please enter a gift card code");
          setProcessingAddFunds(false);
          return;
        }

        const response = await fetch("/api/orders", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            type: "wallet_topup",
            paymentMethod: "gift_card",
            giftCardCode: giftCardCode,
            giftCardAmount: 0, // The API should handle fetching the gift card amount
            targetWallet: targetWallet,
          }),
        });

        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Failed to redeem gift card");

        toast.success(`Successfully redeemed gift card to your ${targetWallet} wallet`);
        setIsAddFundsOpen(false);
        setGiftCardCode("");

        if (payload.redirectUrl) {
          const targetUrl = payload.redirectUrl.startsWith("/") 
            ? `/${useLocale()}${payload.redirectUrl}` 
            : payload.redirectUrl;
          router.push(targetUrl);
        }

        await fetchWallet();
      }
    } catch (err: any) {
      console.error("Add funds error:", err);
      toast.error(err.message || "Failed to add funds. Please try again.");
    } finally {
      setProcessingAddFunds(false);
    }
  };

  // Refresh wallet data
  const refreshWallet = useCallback(async () => {
    if (!userId) return;

    setRefreshing(true);
    try {
      const { data, error } = await supabase
        .from("wallets")
        .select("*")
        .eq("user_id", userId)
        .single();

      if (error) throw error;
      setWallet(data);
      await fetchTransactions();
      toast.success("Wallet refreshed");
    } catch (err) {
      console.error("Refresh error:", err);
      toast.error("Failed to refresh wallet");
    } finally {
      setRefreshing(false);
    }
  }, [userId, fetchTransactions]);

  useEffect(() => {
    fetchWallet();
  }, []);

  // Handle URL success/cancelled status from Stripe
  useEffect(() => {
    const status = searchParams.get("status");
    const orderId = searchParams.get("order_id");

    if (status === "success") {
      // Clear URL params immediately
      const newUrl = window.location.pathname;
      window.history.replaceState({}, "", newUrl);

      const showSuccess = async () => {
        // Initial success toast
        const toastId = toast.loading("Verifying your payment and updating your wallet...", {
          icon: <Loader2 className="h-5 w-5 animate-spin" />
        });

        // Try to fetch the latest wallet for this user multiple times (polling for webhook)
        let found = false;
        let attempts = 0;
        const maxAttempts = 5;

        const checkFulfillment = async () => {
          if (!userId) return;
          
          // Check if the order is paid
          const { data: order } = await supabase
            .from("orders")
            .select("payment_status, total")
            .eq("id", orderId)
            .maybeSingle();

          if (order?.payment_status === "paid") {
            // Success! 
            // Fetch updated wallet balance
            const { data: updatedWallet } = await supabase
              .from("wallets")
              .select("balance_cash, balance_auction")
              .eq("user_id", userId)
              .single();

            toast.dismiss(toastId);
            const newBalance = targetWallet === "auction" ? updatedWallet?.balance_auction : updatedWallet?.balance_cash;
            
            toast.success(`Funds added successfully! ${formatAed(order.total)} added to your ${targetWallet} wallet.`, {
              description: `New ${targetWallet} balance: ${formatAed(newBalance || 0)}`,
              duration: 10000,
              icon: <CheckCircle2 className="h-5 w-5 text-green-500" />
            });
            found = true;
            fetchWallet();
            return;
          }

          attempts++;
          if (attempts < maxAttempts && !found) {
            setTimeout(checkFulfillment, 2000);
          } else if (!found) {
            toast.dismiss(toastId);
            toast.info("Payment confirmed! Your balance is being updated and will appear shortly.", {
              duration: 7000,
            });
            fetchWallet();
          }
        };

        if (orderId) {
          checkFulfillment();
        } else {
          toast.dismiss(toastId);
          toast.success("Payment successful! Your wallet is being updated.");
          fetchWallet();
        }
      };

      showSuccess();
    } else if (status === "cancelled") {
      toast.error("Payment was cancelled.");
      const newUrl = window.location.pathname;
      window.history.replaceState({}, "", newUrl);
    }
  }, [searchParams, fetchWallet, userId]);

  // Effect to re-fetch transactions when filters change
  useEffect(() => {
    if (userId) {
      fetchTransactions();
    }
  }, [date, userId]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <Loader2 className="w-12 h-12 animate-spin text-primary mx-auto" />
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground animate-pulse">
            Loading your wallet...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-background">
        <Card className="max-w-md w-full border-destructive/20 bg-destructive/5">
          <CardContent className="pt-6 text-center space-y-4">
            <AlertCircle className="w-12 h-12 text-destructive mx-auto" />
            <h2 className="text-xl font-bold text-black">{error}</h2>
            <div className="flex gap-3 justify-center">
              <Button onClick={() => window.location.reload()} variant="outline">
                Try Again
              </Button>
              <Button onClick={() => router.push("/")}>
                Go Home
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!wallet) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-background">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center space-y-4">
            <Wallet className="w-12 h-12 text-muted-foreground mx-auto" />
            <h2 className="text-xl font-bold">No Wallet Found</h2>
            <Button onClick={fetchWallet}>Create Wallet</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex  justify-center pt-32 pb-16">
      <div className="container  px-4 ">
        {/* Header with Refresh Button */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-12">
          <div>
            <h1 className="text-4xl md:text-6xl font-black tracking-tight text-primary mb-2">
              My Wallet
            </h1>
            <p className="text-muted-foreground uppercase tracking-widest text-xs font-bold">
              Manage your funds and auction balances
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={refreshWallet}
            disabled={refreshing}
            className="rounded-xl gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? "Refreshing..." : "Refresh"}
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Cash Wallet */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="group relative overflow-hidden rounded-[2.5rem] bg-foreground p-8 md:p-10 text-white shadow-2xl min-h-[380px] flex flex-col justify-between"
          >
            <div className="absolute top-0 right-0 p-10 opacity-5 pointer-events-none">
              <Landmark className="h-48 w-48 rotate-12" />
            </div>
            <div className="absolute -right-20 -top-20 w-64 h-64 bg-primary/20 rounded-full blur-3xl group-hover:bg-primary/30 transition-all duration-700" />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-primary flex items-center justify-center shadow-lg shadow-primary/20">
                    <Wallet className="h-7 w-7 text-white" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-black">Cash Balance</h3>
                    <Badge variant="secondary" className="bg-white/10 text-white border-white/10 text-[10px] uppercase tracking-widest font-bold">
                      {wallet?.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                </div>
                <QrCode className="h-6 w-6 opacity-40 hover:opacity-100 cursor-pointer transition-opacity" />
              </div>

              <div className="space-y-1">
                <span className="text-[10px] opacity-50 uppercase tracking-[0.3em] font-black">
                  Available for shopping
                </span>
                <div className="text-5xl md:text-6xl font-black tracking-tighter flex items-baseline gap-2">
                  <span className="text-xl opacity-40">AED</span>
                  {wallet?.balance_cash?.toLocaleString(undefined, { minimumFractionDigits: 2 }) || "0.00"}
                </div>
              </div>
            </div>

            <div className="relative z-10 flex gap-3 mt-8">
              <Button
                onClick={() => {
                  setTargetWallet("cash");
                  setIsAddFundsOpen(true);
                }}
                className="flex-1 h-14 bg-white text-foreground hover:bg-white/90 rounded-2xl font-black text-xs uppercase tracking-widest transition-all gap-2"
              >
                <Plus className="h-4 w-4" />
                Add Funds
              </Button>
              <Dialog open={isAddFundsOpen} onOpenChange={setIsAddFundsOpen}>
                <DialogContent className=" sm:max-w-[400px] rounded-[2rem] border-border/50 bg-card  p-8">
                  <DialogHeader className="space-y-3">
                    <DialogTitle className="text-3xl font-black tracking-tight text-primary">Add Funds</DialogTitle>
                    <DialogDescription className="text-muted-foreground uppercase tracking-widest text-[10px] font-bold">
                      Choose your preferred method to top up your wallet balance
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid grid-cols-2 gap-4 my-8">
                    <button
                      onClick={() => setAddFundsMode("fixed")}
                      className={`flex flex-col items-center justify-center gap-3 p-6 rounded-3xl border-2 transition-all duration-300 ${addFundsMode === "fixed" ? "border-primary bg-primary/5 text-primary" : "border-border/50 hover:border-primary/20 text-muted-foreground"}`}
                    >
                      <CreditCard className="h-8 w-8" />
                      <span className="text-xs font-black uppercase tracking-widest">Fixed Amount</span>
                    </button>
                    <button
                      onClick={() => setAddFundsMode("giftcard")}
                      className={`flex flex-col items-center justify-center gap-3 p-6 rounded-3xl border-2 transition-all duration-300 ${addFundsMode === "giftcard" ? "border-primary bg-primary/5 text-primary" : "border-border/50 hover:border-primary/20 text-muted-foreground"}`}
                    >
                      <Gift className="h-8 w-8" />
                      <span className="text-xs font-black uppercase tracking-widest">Gift Card</span>
                    </button>
                  </div>

                  <div className="space-y-6">
                    {/* Wallet Selection */}
                    <div className="space-y-3">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Select Wallet</Label>
                      <Select value={targetWallet} onValueChange={(val: any) => setTargetWallet(val)}>
                        <SelectTrigger className="h-14 rounded-2xl bg-muted/30 border-border/50 focus:border-primary/50 text-sm font-bold">
                          <SelectValue placeholder="Select target wallet" />
                        </SelectTrigger>
                        <SelectContent className="rounded-2xl border-border/50 bg-card">
                          <SelectItem value="cash" className="text-xs font-bold py-3">
                            <div className="flex items-center gap-2">
                              <Wallet className="h-4 w-4 text-primary" />
                              <span>Cash Wallet</span>
                            </div>
                          </SelectItem>
                          <SelectItem value="auction" className="text-xs font-bold py-3">
                            <div className="flex items-center gap-2">
                              <TrendingUp className="h-4 w-4 text-primary" />
                              <span>Auction Wallet</span>
                            </div>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {addFundsMode === "fixed" ? (
                      <div className="space-y-3">
                        <Label htmlFor="amount" className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Enter Amount (AED)</Label>
                        <div className="relative">
                          <Input
                            id="amount"
                            type="number"
                            placeholder="0.00 AED"
                            className="h-14 pl-14 rounded-2xl bg-muted/30 placeholder:text-white/50 border-border/50  focus:border-primary/50 text-lg text-white font-black"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <Label htmlFor="giftcard" className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Gift Card Code</Label>
                        <Input
                          id="giftcard"
                          placeholder="XXXX-XXXX-XXXX"
                          className="h-14 rounded-2xl bg-muted/30 border-secondary/50 placeholder:text-white/50 text-white focus:border-primary/50 text-lg font-black tracking-[0.2em] uppercase"
                          value={giftCardCode}
                          onChange={(e) => setGiftCardCode(e.target.value)}
                        />
                      </div>
                    )}
                  </div>

                  <DialogFooter className="mt-8">
                    <Button
                      onClick={handleAddFunds}
                      disabled={processingAddFunds || (addFundsMode === "fixed" ? !amount : !giftCardCode)}
                      className="w-full h-14 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-primary/20"
                    >
                      {processingAddFunds ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Processing...
                        </>
                      ) : (
                        addFundsMode === "fixed" ? "Confirm Top-up" : "Redeem Gift Card"
                      )}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </motion.div>

          {/* Auction Wallet */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="group relative overflow-hidden rounded-[2.5rem] bg-card border border-border/50 p-8 md:p-10 shadow-xl min-h-[380px] flex flex-col justify-between"
          >
            <div className="absolute -right-20 -top-20 w-64 h-64 bg-primary/5 rounded-full blur-3xl group-hover:bg-primary/10 transition-all duration-700" />

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-secondary/10 flex items-center justify-center border border-secondary/20">
                    <TrendingUp className="h-7 w-7 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-black text-white">Auction Balance</h3>
                    <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">Reserved for bidding</p>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] text-muted-foreground uppercase tracking-[0.3em] font-black">
                  Locked in active bids
                </span>
                <div className="text-5xl md:text-6xl font-black tracking-tighter text-primary flex items-baseline gap-2">
                  <span className="text-xl text-primary/40">AED</span>
                  {wallet?.balance_auction?.toLocaleString(undefined, { minimumFractionDigits: 2 }) || "0.00"}
                </div>
              </div>
            </div>
            <div className="relative z-10 flex gap-3 mt-8">
              <Button
                onClick={() => {
                  setTargetWallet("auction");
                  setIsAddFundsOpen(true);
                }}
                className="flex-1 h-14 bg-white text-foreground hover:bg-white/90 rounded-2xl font-black text-xs uppercase tracking-widest transition-all gap-2"
              >
                <Plus className="h-4 w-4" />
                Add Funds
              </Button>
            </div>
          </motion.div>
        </div>

        <section className="mt-20">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-10 pb-6 border-b border-border/50">
            <h2 className="text-3xl font-black flex items-center gap-3">
              <History className="h-8 w-8 text-primary" />
              Transactions
            </h2>

            <div className="flex flex-wrap items-center gap-4">
              {/* Date Range Picker */}
              <div className="grid gap-2">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      id="date"
                      variant={"outline"}
                      className={cn(
                        "w-[260px] h-12 justify-start text-left font-bold text-[11px] uppercase tracking-widest rounded-2xl bg-muted/30 border-border/50",
                        !date && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {date?.from ? (
                        date.to ? (
                          <>
                            {format(date.from, "LLL dd, y")} -{" "}
                            {format(date.to, "LLL dd, y")}
                          </>
                        ) : (
                          format(date.from, "LLL dd, y")
                        )
                      ) : (
                        <span>Pick a date range</span>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="" align="start">
                    <Calendar
                      initialFocus
                      mode="range"
                      defaultMonth={date?.from}
                      selected={date}
                      onSelect={setDate}
                      numberOfMonths={2}
                      className="rounded-3xl"
                    />
                  </PopoverContent>
                </Popover>
              </div>

              {(date?.from || date?.to) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setDate({ from: undefined, to: undefined });
                  }}
                  className="rounded-xl text-[10px] font-black uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors"
                >
                  Clear Filters
                </Button>
              )}
            </div>
          </div>

          <div className="space-y-4">
            {loadingTransactions ? (
              <div className="py-20 text-center">
                <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto mb-4" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Fetching transaction history...</p>
              </div>
            ) : transactions.length === 0 ? (
              <div className="py-24 text-center rounded-[2.5rem] border border-dashed border-border/50 bg-muted/5">
                <div className="w-16 h-16 rounded-full bg-muted/10 flex items-center justify-center mx-auto mb-6">
                  <Search className="h-8 w-8 text-muted-foreground/30" />
                </div>
                <h3 className="text-xl font-bold mb-2">No Transactions Found</h3>
                <p className="text-sm text-muted-foreground max-w-xs mx-auto">We couldn't find any transactions matching your current filters.</p>
              </div>
            ) : (
              transactions.map((transaction) => {
                const isPositive = ["deposit", "refund", "auction_release"].includes(transaction.type);
                const isAuction = transaction.metadata?.target_wallet === "auction" || ["auction_hold", "auction_release"].includes(transaction.type);
                const Icon = isAuction ? Gavel : (isPositive ? ArrowDownLeft : ArrowUpRight);
                const statusColor = transaction.status === "completed" ? "bg-emerald-500/10 text-emerald-500" : transaction.status === "failed" ? "bg-red-500/10 text-red-500" : "bg-amber-500/10 text-amber-500";

                return (
                  <motion.div
                    key={transaction.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="group rounded-3xl border border-secondary  p-6 flex flex-col md:flex-row items-center justify-between gap-4 hover:border-primary/20 transition-all duration-300 hover:shadow-lg hover:shadow-primary/5"
                  >
                    <div className="flex items-center gap-5 w-full md:w-auto">
                      <div className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all duration-500 ${isAuction ? 'bg-amber-500/10 text-amber-500 group-hover:bg-amber-500 group-hover:text-white shadow-amber-500/10 group-hover:shadow-amber-500/20' : (isPositive ? 'bg-emerald-500/10 text-emerald-500 group-hover:bg-emerald-500 group-hover:text-white  group-hover:shadow-emerald-500/20' : 'bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white ')} shadow-lg`}>
                        <Icon className="w-7 h-7" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="font-black text-lg group-hover:text-primary transition-colors">{transaction.description}</p>
                          <Badge variant="outline" className={`rounded-full px-2 py-0 text-[8px] font-black uppercase tracking-tighter border-none ${statusColor}`}>
                            {transaction.status}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-3">
                          <p className="text-[10px] text-muted-foreground uppercase font-black tracking-widest">
                            {new Date(transaction.created_at).toLocaleDateString(undefined, {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </p>
                          <span className="w-1 h-1 rounded-full bg-border" />
                          <div className="flex items-center gap-1.5">
                            <p className="text-[10px] text-muted-foreground uppercase font-black tracking-widest">{transaction.type.replace('_', ' ')}</p>
                            {transaction.metadata?.target_wallet && (
                              <>
                                <span className="w-1 h-1 rounded-full bg-border" />
                                <Badge variant="secondary" className="text-[8px] h-4 px-1.5 font-black uppercase tracking-tighter bg-primary/5 text-primary border-none">
                                  {transaction.metadata.target_wallet}
                                </Badge>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between w-full md:w-auto md:text-right">
                      <div className="md:hidden text-[10px] text-muted-foreground uppercase font-black tracking-widest">Amount</div>
                      <div className="flex flex-col items-end">
                        <p className={`text-2xl font-black tabular-nums ${isPositive ? 'text-emerald-500' : 'text-foreground'}`}>
                          {isPositive ? "+" : "-"} AED {transaction.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>
        </section>

        {/* Wallet Note */}
        {wallet?.note && (
          <div className="mt-12 p-6 bg-primary/5 rounded-[2rem] border border-primary/10 flex items-start gap-4">
            <AlertCircle className="w-5 h-5 text-primary mt-1 flex-shrink-0" />
            <div>
              <h4 className="text-xs font-black uppercase tracking-widest text-primary mb-1">Important Note</h4>
              <p className="text-sm text-muted-foreground leading-relaxed">{wallet.note}</p>
            </div>
          </div>
        )}


      </div>
    </div>
  );
}