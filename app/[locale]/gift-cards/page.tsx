"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { format } from "date-fns";
import { ar, enUS } from "date-fns/locale";
import { DateRange } from "react-day-picker";
import {
  Gift,
  Plus,
  Search,
  X,
  Loader2,
  History,
  Copy,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Send,
  Calendar as CalendarIcon,
  Filter,
  ArrowDownLeft,
  ArrowUpRight,
  TrendingUp,
  CreditCard,
  Wallet
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { supabase } from "@/app/[locale]/supabase-client";
import { GiftCard, GiftCardTransaction, Wallet as WalletType } from "@/app/[locale]/types";
import { toast } from "sonner";
import { formatAed } from "@/lib/pricing";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";

export default function GiftCardsPage() {
  const locale = useLocale();
  const t = useTranslations('giftCards');
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState("");
  const [giftCards, setGiftCards] = useState<GiftCard[]>([]);
  const [transactions, setTransactions] = useState<GiftCardTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingTransactions, setLoadingTransactions] = useState(false);
  const [redeemCode, setRedeemCode] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [wallet, setWallet] = useState<WalletType | null>(null);
  // Buy Gift Card states
  const [isBuyDialogOpen, setIsBuyDialogOpen] = useState(false);
  const [buyAmount, setBuyAmount] = useState<string>("");
  const [isCreating, setIsCreating] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<"wallet" | "card">("wallet");

  // Filter states
  const [date, setDate] = useState<DateRange | undefined>({
    from: undefined,
    to: undefined,
  });

  // Get date-fns locale
  const getDateLocale = () => {
    return locale === 'ar' ? ar : enUS;
  };

  const fetchGiftCards = useCallback(async (uid: string) => {
    try {
      // Fetch cards owned OR used by the user
      const { data, error } = await supabase
        .from("gift_cards")
        .select("*")
        .or(`user_id.eq.${uid},used_by.eq.${uid}`)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setGiftCards(data || []);
    } catch (err) {
      console.error(err);
      toast.error(t('errors.loadFailed'));
    }
  }, [t]);

  const fetchWallet = useCallback(async (uid: string) => {
    try {
      const { data, error } = await supabase
        .from("wallets")
        .select("*")
        .eq("user_id", uid)
        .maybeSingle();
      if (data) setWallet(data);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const fetchTransactions = useCallback(async (uid: string) => {
    setLoadingTransactions(true);
    try {
      let query = supabase
        .from("gift_card_transactions")
        .select("*")
        .eq("user_id", uid)
        .order("created_at", { ascending: false });

      if (date?.from) {
        query = query.gte("created_at", date.from.toISOString());
      }
      if (date?.to) {
        const toDate = new Date(date.to);
        toDate.setHours(23, 59, 59, 999);
        query = query.lte("created_at", toDate.toISOString());
      }

      const { data, error } = await query;
      if (error) throw error;
      setTransactions(data || []);
    } catch (err) {
      console.error(err);
      toast.error(t('errors.loadTransactionsFailed'));
    } finally {
      setLoadingTransactions(false);
    }
  }, [date, t]);

  const initData = useCallback(async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setUserId(user.id);
      await Promise.all([
        fetchGiftCards(user.id),
        fetchTransactions(user.id),
        fetchWallet(user.id)
      ]);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [fetchGiftCards, fetchTransactions, fetchWallet]);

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
      setError(t('alerts.loginRequired'));
      return null;
    }
  }, [router, t]);

  useEffect(() => {
    initData();
  }, [initData]);

  useEffect(() => {
    const status = searchParams.get("status");
    const orderId = searchParams.get("order_id");

    if (status === "success") {
      // Clear URL params immediately
      const newUrl = window.location.pathname;
      window.history.replaceState({}, "", newUrl);

      const showSuccess = async () => {
        // Initial success toast
        const toastId = toast.loading(t('alerts.paymentConfirming'), {
          icon: <Loader2 className="h-5 w-5 animate-spin" />
        });

        // Try to fetch the latest gift card for this user multiple times (polling for webhook)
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
            // Try to find the gift card associated with this order
            const { data: giftCard } = await supabase
              .from("gift_cards")
              .select("code")
              .eq("order_id", orderId)
              .maybeSingle();

            toast.dismiss(toastId);
            toast.success(t('alerts.paymentSuccess', {
              code: giftCard ? `(${giftCard.code}) ` : "",
              amount: formatAed(order.total, locale)
            }), {
              duration: 10000,
              icon: <CheckCircle2 className="h-5 w-5 text-green-500" />,
              action: {
                label: t('activeCards.title'),
                onClick: () => {
                  const el = document.getElementById("gift-cards-list");
                  if (el) el.scrollIntoView({ behavior: "smooth" });
                }
              }
            });
            found = true;
            initData();
            return;
          }

          attempts++;
          if (attempts < maxAttempts && !found) {
            setTimeout(checkFulfillment, 2000);
          } else if (!found) {
            toast.dismiss(toastId);
            toast.info(t('alerts.paymentConfirmingInfo'), {
              duration: 7000,
            });
            initData();
          }
        };

        if (orderId) {
          checkFulfillment();
        } else {
          toast.dismiss(toastId);
          toast.success(t('alerts.paymentProcessingInfo'));
          initData();
        }
      };

      showSuccess();
    } else if (status === "cancelled") {
      toast.error(t('alerts.paymentCancelled'));
      const newUrl = window.location.pathname;
      window.history.replaceState({}, "", newUrl);
    }
  }, [searchParams, initData, userId, t, locale]);

  useEffect(() => {
    if (userId) {
      fetchTransactions(userId);
    }
  }, [date, userId, fetchTransactions, getCurrentUser]);
  
  const generateCode = () => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let code = "WOLF-";
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };
  
  const handleBuyGiftCard = async () => {
    if (!userId) return;
    const amount = parseFloat(buyAmount);
    if (isNaN(amount) || amount <= 0) {
      toast.error(t('alerts.invalidAmount'));
      return;
    }

    if (selectedPaymentMethod === "wallet") {
      if (!wallet || wallet.balance_cash < amount) {
        toast.error(t('alerts.insufficientBalance'));
        return;
      }
    }

    setIsCreating(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;

      if (selectedPaymentMethod === "card") {
        // Use Order API for Credit Card
        const response = await fetch("/api/orders", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            type: "gift_card",
            amount: amount,
            paymentMethod: "card",
          }),
        });

        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Failed to initiate purchase");

        if (payload.checkoutUrl) {
          window.location.href = payload.checkoutUrl;
        } else if (payload.redirectUrl) {
          toast.success(t('alerts.purchaseSuccess'));
          setIsBuyDialogOpen(false);
          setBuyAmount("");
          // Use localized redirect if it's a relative path
          const targetUrl = payload.redirectUrl.startsWith("/") 
            ? `/${locale}${payload.redirectUrl}` 
            : payload.redirectUrl;
          router.push(targetUrl);
          await initData();
        } else {
          toast.success(t('alerts.purchaseSuccess'));
          setIsBuyDialogOpen(false);
          setBuyAmount("");
          await initData();
        }
        return;
      }

      // Wallet Payment Logic
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          type: "gift_card",
          amount: amount,
          paymentMethod: "wallet",
          walletAmount: amount,
        }),
      });

      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || t('errors.purchaseFailed'));

      toast.success(t('alerts.purchaseSuccess'));
      setIsBuyDialogOpen(false);
      setBuyAmount("");
      
      if (payload.redirectUrl) {
        const targetUrl = payload.redirectUrl.startsWith("/") 
          ? `/${locale}${payload.redirectUrl}` 
          : payload.redirectUrl;
        router.push(targetUrl);
      }
      
      await initData();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || t('errors.purchaseFailed'));
    } finally {
      setIsCreating(false);
    }
  };

  const handleRedeem = async () => {
    if (!redeemCode || !userId) return;
    try {
      setRedeeming(true);

      // 1. Check gift card
      const { data: giftCard, error: fetchError } = await supabase
        .from("gift_cards")
        .select("*")
        .eq("code", redeemCode)
        .maybeSingle();

      if (fetchError || !giftCard) {
        toast.error(t('alerts.invalidCode'));
        return;
      }

      if (giftCard.is_used) {
        toast.error(t('alerts.alreadyUsed'));
        return;
      }

      // 2. Start redemption transaction
      // First, mark gift card as used
      const { error: updateError } = await supabase
        .from("gift_cards")
        .update({
          is_used: true,
          used_at: new Date().toISOString(),
          used_by: userId
        })
        .eq("id", giftCard.id);

      if (updateError) throw updateError;

      // 3. Create gift card transaction
      const { error: transError } = await supabase
        .from("gift_card_transactions")
        .insert({
          gift_card_id: giftCard.id,
          user_id: userId,
          amount: giftCard.amount,
          type: "redemption",
          description: `Redeemed gift card: ${giftCard.code}`,
          status: "completed",
          created_at: new Date().toISOString()
        });

      if (transError) throw transError;

      // 4. Update wallet balance
      const { data: currentWallet } = await supabase
        .from("wallets")
        .select("balance_cash")
        .eq("user_id", userId)
        .single();

      if (currentWallet) {
        await supabase
          .from("wallets")
          .update({
            balance_cash: currentWallet.balance_cash + giftCard.amount,
            updated_at: new Date().toISOString()
          })
          .eq("user_id", userId);

        // Also log a wallet transaction
        await supabase
          .from("wallet_transactions")
          .insert({
            user_id: userId,
            wallet_id: userId,
            amount: giftCard.amount,
            type: "deposit",
            description: `Gift Card Redemption (${giftCard.code})`,
            status: "completed",
            created_at: new Date().toISOString(),
          });
      }

      toast.success(t('alerts.redemptionSuccess', { amount: formatAed(giftCard.amount, locale) }));
      setRedeemCode("");
      await initData();
    } catch (err) {
      console.error(err);
      toast.error(t('alerts.redemptionFailed'));
    } finally {
      setRedeeming(false);
    }
  };

  const copyToClipboard = (code: string) => {
    navigator.clipboard.writeText(code);
    toast.success(t('alerts.copySuccess'));
  };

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

  return (
    <div className="min-h-screen bg-background pt-32 pb-16" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
      <div className="container mx-auto px-4 max-w-6xl">
        <div className="flex flex-col lg:flex-row justify-between items-start gap-12 mb-20">
          <header className="max-w-2xl">
            <h1 className="text-4xl md:text-6xl font-black tracking-tight text-primary mb-4">
              {t('title')}
            </h1>
            <p className="text-lg text-muted-foreground leading-relaxed font-medium">
              {t('subtitle')}
            </p>
          </header>

          <Card className="w-full lg:w-[400px] rounded-[2.5rem] overflow-hidden border-border/40 shadow-2xl bg-foreground text-white relative">
            <div className="absolute -right-20 -top-20 w-64 h-64 bg-primary/20 rounded-full blur-3xl" />
            <CardContent className="p-8 relative z-10">
              <h3 className="text-xl font-black mb-6 flex items-center gap-2">
                <Gift className="w-5 h-5 text-primary" />
                {t('redeem.title')}
              </h3>
              <div className="space-y-4">
                <div className="relative">
                  <Input
                    placeholder={t('redeem.placeholder')}
                    className="h-14 bg-white/5 border-white/10 text-white rounded-2xl placeholder:text-white/20 font-mono text-center tracking-widest uppercase"
                    value={redeemCode}
                    onChange={(e) => setRedeemCode(e.target.value.toUpperCase())}
                  />
                </div>
                <Button
                  onClick={handleRedeem}
                  disabled={redeeming || !redeemCode}
                  className="w-full h-14 bg-primary text-white hover:bg-primary/90 rounded-2xl font-black uppercase tracking-widest transition-all"
                >
                  {redeeming ? <Loader2 className="w-5 h-5 animate-spin" /> : t('redeem.button')}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Gift Card History Section */}
        <section className="mb-20" id="gift-cards-list">
          <div className="flex items-center justify-between mb-8 pb-4 border-b border-border/50">
            <h2 className="text-3xl font-black flex items-center gap-3">
              <Plus className="w-8 h-8 text-primary" />
              {t('activeCards.title')}
            </h2>
            <Dialog open={isBuyDialogOpen} onOpenChange={setIsBuyDialogOpen}>
              <Button
                variant="outline"
                className="rounded-full gap-2 border-primary/20 hover:bg-primary/5"
                onClick={() => setIsBuyDialogOpen(true)}
              >
                <Plus className="w-4 h-4" />
                {t('activeCards.buyNew')}
              </Button>
              <DialogContent className="sm:max-w-[425px] rounded-[2.5rem] border-border/50 bg-card p-8">
                <DialogHeader className="space-y-3">
                  <DialogTitle className="text-3xl font-black tracking-tight text-primary">{t('buyDialog.title')}</DialogTitle>
                  <DialogDescription className="text-muted-foreground uppercase tracking-widest text-[10px] font-bold">
                    {t('buyDialog.description')}
                  </DialogDescription>
                </DialogHeader>

                <div className="py-6 space-y-6">
                  <div className="space-y-3">
                    <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('buyDialog.paymentMethod')}</Label>
                    <div className="grid grid-cols-2 gap-4">
                      <button
                        onClick={() => setSelectedPaymentMethod("wallet")}
                        className={cn(
                          "flex flex-col items-center justify-center gap-3 p-4 rounded-2xl border-2 transition-all duration-300",
                          selectedPaymentMethod === "wallet" 
                            ? "border-primary bg-primary/5 text-primary" 
                            : "border-border/50 hover:border-primary/20 text-muted-foreground"
                        )}
                      >
                        <Wallet className="h-6 w-6" />
                        <span className="text-[10px] font-black uppercase tracking-widest">{t('buyDialog.wallet')}</span>
                      </button>
                      <button
                        onClick={() => setSelectedPaymentMethod("card")}
                        className={cn(
                          "flex flex-col items-center justify-center gap-3 p-4 rounded-2xl border-2 transition-all duration-300",
                          selectedPaymentMethod === "card" 
                            ? "border-primary bg-primary/5 text-primary" 
                            : "border-border/50 hover:border-primary/20 text-muted-foreground"
                        )}
                      >
                        <CreditCard className="h-6 w-6" />
                        <span className="text-[10px] font-black uppercase tracking-widest">{t('buyDialog.creditCard')}</span>
                      </button>
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-2 px-1">
                      {selectedPaymentMethod === "wallet" 
                        ? t('buyDialog.walletDesc')
                        : t('buyDialog.cardDesc')}
                    </p>
                  </div>

                  {selectedPaymentMethod === "wallet" && (
                    <div className="flex items-center justify-between p-4 rounded-2xl bg-primary/5 border border-primary/10">
                      <div className="flex items-center gap-3">
                        <Wallet className="w-5 h-5 text-primary" />
                        <span className="text-xs font-bold uppercase tracking-widest">{t('buyDialog.availableBalance')}</span>
                      </div>
                      <span className="font-black text-primary">
                        {formatAed(wallet?.balance_cash || 0, locale)}
                      </span>
                    </div>
                  )}

                  <div className="space-y-3">
                    <Label htmlFor="buy-amount" className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">{t('buyDialog.enterAmount')}</Label>
                    <div className="relative">
                      <Input
                        id="buy-amount"
                        type="number"
                        placeholder="0.00"
                        className="h-14 pl-14 rounded-2xl bg-muted/30 text-white border-border/50 focus:border-primary/50 text-lg font-black"
                        value={buyAmount}
                        onChange={(e) => setBuyAmount(e.target.value)}
                      />
                    </div>
                    {selectedPaymentMethod === "wallet" && (
                      <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-widest ml-1">
                        {t('buyDialog.walletPaymentNote')}
                      </p>
                    )}
                    {selectedPaymentMethod === "card" && (
                      <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-widest ml-1">
                        {t('buyDialog.cardPaymentNote')}
                      </p>
                    )}
                  </div>
                </div>

                <DialogFooter>
                  <Button
                    onClick={handleBuyGiftCard}
                    disabled={
                      isCreating || 
                      !buyAmount || 
                      parseFloat(buyAmount) <= 0 || 
                      (selectedPaymentMethod === "wallet" && (wallet?.balance_cash || 0) < parseFloat(buyAmount))
                    }
                    className="w-full h-14 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-primary/20"
                  >
                    {isCreating ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        {t('buyDialog.processing')}
                      </>
                    ) : (
                      t('buyDialog.confirmPurchase')
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          {loading ? (
            <div className="py-20 flex justify-center">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : giftCards.length === 0 ? (
            <div className="py-24 text-center rounded-[3rem] border border-dashed border-border/60 bg-muted/5">
              <div className="w-16 h-16 rounded-full bg-primary/5 flex items-center justify-center mx-auto mb-6">
                <Gift className="w-8 h-8 text-primary/40" />
              </div>
              <h3 className="text-xl font-bold mb-2">{t('activeCards.noCards')}</h3>
              <p className="text-sm text-muted-foreground max-w-xs mx-auto mb-8">
                {t('activeCards.noCardsDesc')}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {giftCards.filter(card => !card.is_used).map((card) => (
                <motion.div
                  key={card.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="group relative overflow-hidden rounded-[2rem] bg-card border border-border/50 p-6 shadow-xl hover:shadow-2xl hover:border-primary/20 transition-all duration-500"
                >
                  <div className="absolute -right-10 -top-10 w-32 h-32 bg-primary/5 rounded-full blur-2xl group-hover:bg-primary/10 transition-all" />

                  <div className="relative z-10">
                    <div className="flex justify-between items-start mb-6">
                      <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                        <Gift className="w-6 h-6 text-primary" />
                      </div>
                      <Badge variant={card.is_active ? "default" : "destructive"} className={`${card.is_active ? "bg-emerald-500/10 text-emerald-500" : ""} border-emerald-500/20 text-[10px] uppercase font-bold tracking-widest px-3`}>
                        {card.is_active ? t('activeCards.active') : t('activeCards.inactive')}
                      </Badge>
                    </div>

                    <div className="space-y-1 mb-6">
                      <p className="text-[10px] text-muted-foreground uppercase font-black tracking-widest">{t('activeCards.balance')}</p>
                      <h3 className="text-3xl font-black text-primary tracking-tighter">
                        {formatAed(card.amount, locale)}
                      </h3>
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-xl bg-muted/30 border border-border/50 mb-6">
                      <code className="text-sm font-bold tracking-widest text-white">{card.code}</code>
                      <button
                        onClick={() => copyToClipboard(card.code)}
                        className="p-2 hover:bg-primary/10 rounded-lg transition-all text-primary"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    </div>
                    {card.is_active === false && (
                      <div className="p-3 bg-destructive mb-5 text-red-500 border-primary border rounded-2xl">
                        <h3>{t('activeCards.note')}</h3>
                        {card.note}
                      </div>
                    )}
                    <Button
                      className="w-full rounded-xl font-black uppercase tracking-widest text-[10px] h-11"
                      disabled={!card.is_active}
                      onClick={() => {
                        setRedeemCode(card.code);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      {t('activeCards.redeem')}
                    </Button>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </section>

        {/* Gift Card Transactions Section */}
        <section className="mb-20">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-10 pb-6 border-b border-border/50">
            <h2 className="text-3xl font-black flex items-center gap-3">
              <History className="h-8 w-8 text-primary" />
              {t('transactions.title')}
            </h2>

            <div className="flex flex-wrap items-center gap-4">
              <div className="grid gap-2">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      id="date"
                      variant={"outline"}
                      className={cn(
                        "w-[280px] h-14 justify-start text-left font-black text-[11px] uppercase tracking-widest rounded-3xl bg-muted/30 border-border/50 hover:border-primary/50 transition-all duration-300",
                        !date && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-3 h-5 w-5 text-primary" />
                      {date?.from ? (
                        date.to ? (
                          <span className="truncate">
                            {format(date.from, "LLL dd", { locale: getDateLocale() })} - {format(date.to, "LLL dd, y", { locale: getDateLocale() })}
                          </span>
                        ) : (
                          format(date.from, "LLL dd, y", { locale: getDateLocale() })
                        )
                      ) : (
                        <span>{t('transactions.dateRange')}</span>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 border-none bg-transparent shadow-none" align="start">
                    <Calendar
                      initialFocus
                      mode="range"
                      defaultMonth={date?.from}
                      selected={date}
                      onSelect={setDate}
                      numberOfMonths={2}
                      locale={getDateLocale()}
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
                  {t('transactions.clearFilters')}
                </Button>
              )}
            </div>
          </div>

          <div className="space-y-4">
            {loadingTransactions ? (
              <div className="py-20 text-center">
                <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto mb-4" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{t('transactions.loading')}</p>
              </div>
            ) : transactions.length === 0 ? (
              <div className="py-24 text-center rounded-[2.5rem] border border-dashed border-border/50 bg-muted/5">
                <div className="w-16 h-16 rounded-full bg-muted/10 flex items-center justify-center mx-auto mb-6">
                  <Search className="h-8 w-8 text-muted-foreground/30" />
                </div>
                <h3 className="text-xl font-bold mb-2">{t('transactions.noTransactions')}</h3>
                <p className="text-sm text-muted-foreground max-w-xs mx-auto">{t('transactions.noTransactionsDesc')}</p>
              </div>
            ) : (
              transactions.map((transaction) => {
                const isPositive = transaction.type === "redemption";
                const Icon = isPositive ? ArrowDownLeft : ArrowUpRight;
                const getStatusText = () => {
                  switch(transaction.status) {
                    case "completed": return t('transactions.status.completed');
                    case "failed": return t('transactions.status.failed');
                    default: return t('transactions.status.pending');
                  }
                };
                const statusColor = transaction.status === "completed" ? "bg-emerald-500/10 text-emerald-500" : transaction.status === "failed" ? "bg-red-500/10 text-red-500" : "bg-amber-500/10 text-amber-500";

                return (
                  <motion.div
                    key={transaction.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="group rounded-3xl border border-border/40 p-6 flex flex-col md:flex-row items-center justify-between gap-4 hover:border-primary/20 transition-all duration-300 hover:shadow-lg hover:shadow-primary/5"
                  >
                    <div className="flex items-center gap-5 w-full md:w-auto">
                      <div className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all duration-500 ${isPositive ? 'bg-emerald-500/10 text-emerald-500 group-hover:bg-emerald-500 group-hover:text-white shadow-emerald-500/10 group-hover:shadow-emerald-500/20' : 'bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white shadow-primary/10 group-hover:shadow-primary/20'} shadow-lg`}>
                        <Icon className="w-7 h-7" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="font-black text-lg group-hover:text-primary transition-colors">{transaction.description}</p>
                          <Badge variant="outline" className={`rounded-full px-2 py-0 text-[8px] font-black uppercase tracking-tighter border-none ${statusColor}`}>
                            {getStatusText()}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-3">
                          <p className="text-[10px] text-muted-foreground uppercase font-black tracking-widest">
                            {new Date(transaction.created_at).toLocaleDateString(locale, {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </p>
                          <span className="w-1 h-1 rounded-full bg-border" />
                          <p className="text-[10px] text-muted-foreground uppercase font-black tracking-widest">{transaction.type}</p>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between w-full md:w-auto md:text-right">
                      <div className="md:hidden text-[10px] text-muted-foreground uppercase font-black tracking-widest">{t('transactions.amount')}</div>
                      <div className="flex flex-col items-end">
                        <p className={`text-2xl font-black tabular-nums ${isPositive ? 'text-emerald-500' : 'text-foreground'}`}>
                          {isPositive ? "+" : "-"} AED {transaction.amount.toLocaleString(locale, { minimumFractionDigits: 2 })}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}