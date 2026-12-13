"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Gavel,
  Clock,
  ArrowLeft,
  Users,
  TrendingUp,
  History,
  MessageSquare,
  Trophy,
  Loader2,
  Send,
  Wallet as WalletIcon,
  ChevronRight,
  Zap,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Image as ImageIcon,
  Lock,
  User,
  Package,
  Check,
  CheckCircle,
  Play,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { supabase } from "@/app/[locale]/supabase-client";
import { formatAed } from "@/lib/pricing";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { format, formatDistanceToNow } from "date-fns";
import Image from "next/image";
import { Translate } from "@/components/Translate";

// ==================== TYPES ====================
interface AuctionRoom {
  id: string;
  name: string;
  image: string;
  entry_fee: number;
  status: string;
  start_time: string;
  end_time: string;
  auction_id: string;
}

interface RoomProduct {
  id: string;
  product_id: string;
  room_id: string;
  quantity: number;
  price: number;
  is_active: boolean;
  start_date: string;
  end_date: string;
  extract_time: number;
  close_after?: string;
  products?: {
    id: string;
    name: string;
    main_image: string;
    price: number;
    description: string;
  };
}

interface AuctionBid {
  id: string;
  amount: number;
  created_at: string;
  user_id: string;
  room_id: string;
  product_id: string;
  users?: {
    id: string;
    username: string;
    full_name: string;
    user_image_url: string;
  };
  rooms_products?: {
    id: string;
    products: {
      id: string;
      name: string;
      main_image: string;
    };
  };
}

interface AuctionMessage {
  id: string;
  message: string;
  created_at: string;
  user_id: string;
  room_id: string;
  users?: {
    id: string;
    username: string;
    full_name: string;
    user_image_url: string;
  };
}

interface Wallet {
  id: string;
  balance_cash: number;
  balance_auction: number;
}

// ==================== PAYMENT SUCCESS DIALOG ====================
const PaymentSuccessDialog = ({ open, onClose, amount, productName }: { open: boolean; onClose: () => void; amount: number; productName: string }) => {
  const locale = useLocale();
  const t = useTranslations("auctionRoom");
  const router = useRouter();
  const params = useParams();
  const auctionId = params.id as string;
  const roomId = params.roomId as string;

  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => {
        onClose();
        router.push(`/auctions/${auctionId}/rooms/${roomId}`);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [open, onClose, router, auctionId, roomId]);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md rounded-2xl bg-white p-8 text-center">
        <div className="flex flex-col items-center space-y-6">
          <div className="w-20 h-20 rounded-full bg-emerald-100 flex items-center justify-center">
            <CheckCircle className="w-10 h-10 text-emerald-500" />
          </div>
          <div className="space-y-2">
            <DialogTitle className="text-2xl font-black">{t("paymentSuccessful")}</DialogTitle>
            <DialogDescription className="text-sm">
              {t("yourBidPlaced", { amount: formatAed(amount, locale), product: productName })}
            </DialogDescription>
          </div>
          <p className="text-[10px] text-muted-foreground">{t("redirecting")}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
};

// ==================== PAYMENT REQUIRED COMPONENT ====================
const PaymentRequired = ({ room, onPaymentSuccess }: { room: AuctionRoom; onPaymentSuccess: () => void }) => {
  const [isPaying, setIsPaying] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"wallet" | "stripe">("wallet");
  const locale = useLocale();
  const t = useTranslations("auctionRoom");

  const handlePayment = async () => {
    setIsPaying(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error(t("pleaseLogin"));
        return;
      }

      if (paymentMethod === "wallet") {
        const { data: wallet } = await supabase
          .from("wallets")
          .select("balance_auction")
          .eq("user_id", user.id)
          .single();

        if (!wallet || wallet.balance_auction < room.entry_fee) {
          toast.error(t("insufficientWallet"));
          return;
        }

        const { error: walletError } = await supabase
          .from("wallets")
          .update({ balance_auction: wallet.balance_auction - room.entry_fee })
          .eq("user_id", user.id);

        if (walletError) throw walletError;

        await supabase.from("wallet_transactions").insert({
          user_id: user.id,
          amount: room.entry_fee,
          type: "debit",
          description: "auction_join",
          reference_type: "auctions_rooms",
          reference_id: room.id,
        });
      } else {
        const response = await fetch("/api/create-checkout-session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount: room.entry_fee,
            currency: "aed",
            successUrl: `${window.location.origin}/auctions/${room.auction_id}/rooms/${room.id}?payment_success=true&type=entry`,
            cancelUrl: window.location.href,
            metadata: {
              type: "auction_join",
              room_id: room.id,
              user_id: user.id,
              auction_id: room.auction_id,
            },
          }),
        });
        const { url } = await response.json();
        if (url) {
          window.location.href = url;
          return;
        }
      }

      await supabase.from("auction_room_participants").insert({
        user_id: user.id,
        room_id: room.id,
        is_paid: true,
        amount: room.entry_fee,
      });

      toast.success(t("paymentSuccess"));
      onPaymentSuccess();
    } catch (error) {
      console.error("Payment error:", error);
      toast.error(t("paymentFailed"));
    } finally {
      setIsPaying(false);
    }
  };

  return (
    <Card className="rounded-[3rem] overflow-hidden shadow-2xl sticky top-32">
      <CardContent className="p-10 text-center space-y-8">
        <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
          <Lock className="w-12 h-12 text-primary" />
        </div>
        <div className="space-y-3">
          <h2 className="text-2xl font-black tracking-tighter">{t("accessRequired")}</h2>
          <p className="text-muted-foreground text-sm">{t("payEntryFee")}</p>
        </div>
        <div className="p-6 rounded-2xl bg-primary/5 border border-primary/20">
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{t("entryFee")}</p>
          <p className="text-5xl font-black text-primary mt-2">{formatAed(room.entry_fee, locale)}</p>
        </div>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setPaymentMethod("wallet")}
              className={cn(
                "flex items-center justify-center gap-2 p-4 rounded-xl border-2 transition-all",
                paymentMethod === "wallet" ? "border-primary bg-primary/10" : "border-border hover:border-primary/30"
              )}
            >
              <WalletIcon className="w-4 h-4" />
              <span className="text-sm font-medium">{t("wallet")}</span>
            </button>
            <button
              onClick={() => setPaymentMethod("stripe")}
              className={cn(
                "flex items-center justify-center gap-2 p-4 rounded-xl border-2 transition-all",
                paymentMethod === "stripe" ? "border-primary bg-primary/10" : "border-border hover:border-primary/30"
              )}
            >
              <CreditCard className="w-4 h-4" />
              <span className="text-sm font-medium">{t("creditCard")}</span>
            </button>
          </div>
          <Button onClick={handlePayment} disabled={isPaying} className="w-full h-16 rounded-2xl bg-primary text-white font-black text-lg">
            {isPaying ? <Loader2 className="w-5 h-5 animate-spin" /> : t("payAndJoin", { amount: formatAed(room.entry_fee, locale) })}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

// ==================== PRODUCT SELECTION DIALOG ====================
interface ProductSelectionDialogProps {
  open: boolean;
  onClose: () => void;
  products: RoomProduct[];
  onSelectProduct: (productId: string) => void;
  locale: string;
}

const ProductSelectionDialog = ({ open, onClose, products, onSelectProduct, locale }: ProductSelectionDialogProps) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const t = useTranslations("auctionRoom");

  const handleConfirm = () => {
    if (selectedId) {
      onSelectProduct(selectedId);
      onClose();
    } else {
      toast.error(t("selectProductToContinue"));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px] rounded-[3rem] bg-white p-0 overflow-hidden border-none shadow-2xl">
        <div className="bg-primary p-10 text-white relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -mr-32 -mt-32 blur-3xl" />
          <div className="relative z-10 space-y-2">
            <Badge className="bg-white/20 text-white border-none rounded-lg px-3 py-1 text-[10px] font-black uppercase tracking-widest">
              Lot Selection
            </Badge>
            <DialogTitle className="text-4xl font-black tracking-tighter">
              {t("chooseYourProduct")}
            </DialogTitle>
            <p className="text-white/60 text-xs font-medium max-w-[300px]">
              {t("selectProductToBid")}
            </p>
          </div>
        </div>

        <div className="p-10 space-y-6">
          <div className="grid grid-cols-1 gap-4 max-h-[450px] overflow-y-auto pr-4 custom-scrollbar">
            {products.map((product: RoomProduct) => (
              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                key={product.id}
                onClick={() => setSelectedId(product.id)}
                className={cn(
                  "w-full flex items-center gap-6 p-5 rounded-[2rem] border-2 transition-all text-left group",
                  selectedId === product.id
                    ? "border-primary bg-primary/[0.03] shadow-xl shadow-primary/5"
                    : "border-border/40 hover:border-primary/20 "
                )}
              >
                <div className="w-24 h-24 rounded-2xl overflow-hidden bg-muted/30 flex-shrink-0 relative border border-border/50">
                  {product.products?.main_image ? (
                    <Image
                      src={product.products.main_image}
                      alt={product.products.name}
                      fill
                      className="object-cover group-hover:scale-110 transition-transform duration-700"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Package className="w-8 h-8 text-muted-foreground/30" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-black text-black text-lg tracking-tight truncate group-hover:text-primary transition-colors">
                    <Translate text={product.products?.name || "Premium Lot"} />
                  </p>
                  <div className="flex items-center gap-3 mt-2">
                    <div className="px-3 py-1 rounded-full bg-primary/10 border border-primary/5">
                      <p className="text-[10px] font-black text-primary uppercase">
                        {formatAed(product.price || product.products?.price || 0, locale)}
                      </p>
                    </div>
                    {product.is_active && (
                      <div className="flex items-center gap-1.5">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        <p className="text-[9px] font-black uppercase text-emerald-600 tracking-widest">Active</p>
                      </div>
                    )}
                  </div>
                </div>
                <div className={cn(
                  "w-10 h-10 rounded-full flex items-center justify-center transition-all border-2",
                  selectedId === product.id
                    ? "bg-primary border-primary text-white scale-110 shadow-lg"
                    : "border-border text-transparent"
                )}>
                  <Check className="w-5 h-5" />
                </div>
              </motion.button>
            ))}
          </div>

          <Button
            onClick={handleConfirm}
            disabled={!selectedId}
            className="w-full h-20 rounded-[2rem] bg-primary text-white font-black text-lg uppercase tracking-widest shadow-2xl shadow-primary/20 hover:shadow-primary/40 transition-all active:scale-[0.98]"
          >
            {t("confirmSelection")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

// ==================== BID HISTORY COMPONENT ====================
const BidHistory = ({ bids, locale }: { bids: AuctionBid[]; locale: string }) => {
  const t = useTranslations("auctionRoom");

  if (bids.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center opacity-30">
        <History className="w-16 h-16 mb-4" />
        <p className="text-sm font-black uppercase tracking-widest">{t("noBidsYet")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 h-full overflow-y-auto pr-2 custom-scrollbar">
      {bids.map((bid, idx) => (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: idx * 0.05 }}
          key={bid.id}
          className={cn(
            "relative overflow-hidden rounded-[2rem] border transition-all hover:shadow-lg",
            idx === 0
              ? "border-primary/30 bg-primary/[0.03] shadow-md"
              : "border-border/40 bg-background"
          )}
        >
          {idx === 0 && (
            <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-primary via-emerald-500 to-primary" />
          )}

          <div className="flex items-center gap-4 p-4 sm:p-5">
            {/* User Avatar & Info */}
            <div className="relative shrink-0">
              {bid.users?.user_image_url ? (
                <div className="relative w-14 h-14 rounded-full overflow-hidden border-2 border-primary/10">
                  <Image
                    src={bid.users.user_image_url}
                    alt={bid.users.username || "User"}
                    fill
                    className="object-cover"
                  />
                </div>
              ) : (
                <div className="w-14 h-14 rounded-full flex items-center justify-center border-2 border-borde">
                  <User className="w-6 h-6 text-muted-foreground/50" />
                </div>
              )}
              {idx === 0 && (
                <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center border-2 border-background shadow-lg">
                  <Trophy className="w-3 h-3 text-white" />
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-black text-sm tracking-tight truncate max-w-[120px] sm:max-w-[180px]">
                    {bid.users?.username || "Anonymous"}
                  </p>
                  {idx === 0 && (
                    <Badge className="h-5 px-2 rounded-full bg-emerald-500 text-white border-none text-[9px] font-black uppercase tracking-tighter">
                      {t("highest")}
                    </Badge>
                  )}
                </div>

                {/* Product Reference if available */}
                {bid.rooms_products?.products && (
                  <div className="flex items-center gap-2 mt-0.5">
                    <div className="w-5 h-5 rounded-md overflow-hidden relative border border-border/40 shrink-0">
                      <Image
                        src={bid.rooms_products.products.main_image}
                        alt=""
                        fill
                        className="object-cover"
                      />
                    </div>
                    <p className="text-[9px] font-bold text-muted-foreground truncate max-w-[100px]">
                      {bid.rooms_products.products.name}
                    </p>
                  </div>
                )}

                <p className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-widest mt-1">
                  {formatDistanceToNow(new Date(bid.created_at), { addSuffix: true })}
                </p>
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="flex flex-col items-end">
                <p className="text-xl sm:text-2xl font-black text-primary leading-none tracking-tighter tabular-nums">
                  {formatAed(bid.amount, locale)}
                </p>
                <div className="flex items-center gap-1.5 mt-2 px-2 py-0.5 rounded-full bg-primary/5 border border-primary/10">
                  <TrendingUp className="w-2.5 h-2.5 text-emerald-500" />
                  <p className="text-[8px] font-black uppercase tracking-widest text-primary/70">
                    {t("bidAmount")}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      ))}
    </div>
  );
};

// ==================== CHAT COMPONENT ====================
const ChatRoom = ({ messages, userId, onSendMessage }: { messages: AuctionMessage[]; userId: string | null; onSendMessage: (message: string) => void }) => {
  const [newMessage, setNewMessage] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);
  const t = useTranslations("auctionRoom");

  const handleSend = () => {
    if (newMessage.trim()) {
      onSendMessage(newMessage);
      setNewMessage("");
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto space-y-6 mb-8 pr-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center opacity-30">
            <MessageSquare className="w-16 h-16 mb-4" />
            <p className="text-sm font-black uppercase tracking-widest">{t("noMessagesYet")}</p>
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className={cn("flex flex-col max-w-[80%]", msg.user_id === userId ? "ml-auto items-end" : "items-start")}>
              <div className="flex items-center gap-2 mb-2 px-2">
                <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">{msg.users?.username || "Anonymous"}</p>
                <p className="text-[8px] font-bold text-muted-foreground/40">{format(new Date(msg.created_at), "HH:mm")}</p>
              </div>
              <div className={cn("p-5 rounded-[2rem] text-sm font-medium shadow-sm", msg.user_id === userId ? "bg-primary text-white rounded-tr-none" : "border border-border/40 rounded-tl-none")}>
                {msg.message}
              </div>
            </div>
          ))
        )}
        <div ref={chatEndRef} />
      </div>
      <div className="flex gap-3 p-4 rounded-[2rem] border border-border/40 group focus-within:border-primary/50 transition-all">
        <Input placeholder={t("chatPlaceholder")} className="border-none shadow-none focus-visible:ring-0 text-sm font-bold" value={newMessage} onChange={(e) => setNewMessage(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSend()} />
        <Button onClick={handleSend} size="icon" className="rounded-2xl bg-primary w-12 h-12 shadow-lg shrink-0">
          <Send className="w-5 h-5" />
        </Button>
      </div>
    </div>
  );
};

// ==================== BIDDING DIALOG COMPONENT ====================
interface BiddingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  requiredAmount: number;
  wallet: Wallet | null;
  isBidding: boolean;
  onConfirmBid: (method: "auction" | "cash") => void;
  locale: string;
  onStripePayment: () => void;
}

const BiddingDialog = ({ open, onOpenChange, requiredAmount, wallet, isBidding, onConfirmBid, locale, onStripePayment }: BiddingDialogProps) => {
  const [paymentMethod, setPaymentMethod] = useState<"auction" | "cash" | "stripe">("auction");
  const t = useTranslations("auctionRoom");

  const auctionBalance = wallet?.balance_auction || 0;
  const cashBalance = wallet?.balance_cash || 0;

  const getCurrentBalance = () => {
    if (paymentMethod === "auction") return auctionBalance;
    if (paymentMethod === "cash") return cashBalance;
    return Infinity;
  };

  const bidAmount = Number(requiredAmount) || 0;
  const currentBalance = getCurrentBalance();
  const isInsufficient = (paymentMethod !== "stripe") && (currentBalance < bidAmount);

  const handleConfirm = () => {
    if (paymentMethod === "stripe") {
      onStripePayment();
    } else {
      onConfirmBid(paymentMethod);
    }
  };

  const getDisabledReason = () => {
    if (isBidding) return "Bidding in progress";
    if (bidAmount <= 0) return "Invalid bid amount";
    if (paymentMethod !== "stripe" && currentBalance < bidAmount) return `Insufficient balance`;
    return null;
  };

  const disabledReason = getDisabledReason();
  const isDisabled = disabledReason !== null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] rounded-[3rem] bg-white p-0 overflow-hidden border-none shadow-2xl">
        <div className="bg-primary p-10 text-white relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -mr-32 -mt-32 blur-3xl" />
          <div className="relative z-10 space-y-2">
            <Badge className="bg-white/20 text-white border-none rounded-lg px-3 py-1 text-[10px] font-black uppercase tracking-widest">
              Secure Transaction
            </Badge>
            <DialogTitle className="text-4xl font-black tracking-tighter">
              {t("secureBidding")}
            </DialogTitle>
            <p className="text-white/60 text-xs font-medium">
              {t("selectPaymentMethod")}
            </p>
          </div>
        </div>

        <div className="p-10 space-y-8">
          <div className="grid grid-cols-2 gap-4">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setPaymentMethod("auction")}
              className={cn(
                "relative flex flex-col items-center gap-4 p-6 rounded-[2rem] border-2 transition-all group",
                paymentMethod === "auction"
                  ? "border-primary bg-primary/[0.03] shadow-xl shadow-primary/5"
                  : "border-border/40 hover:border-primary/20 hover:bg-muted/30"
              )}
            >
              <div className={cn(
                "w-12 h-12 rounded-2xl flex items-center justify-center transition-all",
                paymentMethod === "auction" ? "bg-primary text-white shadow-lg" : "bg-muted text-muted-foreground"
              )}>
                <Zap className="w-6 h-6" />
              </div>
              <div className="text-center">
                <p className={cn("text-xs font-black uppercase tracking-widest", paymentMethod === "auction" ? "text-primary" : "text-muted-foreground")}>
                  {t("electronic")}
                </p>
                <p className="text-[9px] font-bold text-muted-foreground/60 mt-1">
                  {formatAed(auctionBalance, locale)}
                </p>
              </div>
              {paymentMethod === "auction" && (
                <CheckCircle2 className="absolute top-4 right-4 w-5 h-5 text-primary" />
              )}
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setPaymentMethod("stripe")}
              className={cn(
                "relative flex flex-col items-center gap-4 p-6 rounded-[2rem] border-2 transition-all group",
                paymentMethod === "stripe"
                  ? "border-primary bg-primary/[0.03] shadow-xl shadow-primary/5"
                  : "border-border/40 hover:border-primary/20 hover:bg-muted/30"
              )}
            >
              <div className={cn(
                "w-12 h-12 rounded-2xl flex items-center justify-center transition-all",
                paymentMethod === "stripe" ? "bg-primary text-white shadow-lg" : "bg-muted text-muted-foreground"
              )}>
                <CreditCard className="w-6 h-6" />
              </div>
              <div className="text-center">
                <p className={cn("text-xs font-black uppercase tracking-widest", paymentMethod === "stripe" ? "text-primary" : "text-muted-foreground")}>
                  {t("creditCard")}
                </p>
                <p className="text-[9px] font-bold text-muted-foreground/60 mt-1">
                  Secure Pay
                </p>
              </div>
              {paymentMethod === "stripe" && (
                <CheckCircle2 className="absolute top-4 right-4 w-5 h-5 text-primary" />
              )}
            </motion.button>
          </div>

          <div className="p-8 rounded-[2.5rem] border-2 border-border border-border/60 space-y-4">
            <div className="flex justify-between items-center">
              <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                {paymentMethod === "auction" ? t("auctionBalance") : t("creditCard")}
              </p>
              <p className={cn("text-lg font-black tabular-nums", paymentMethod === "stripe" ? "text-primary" : "text-foreground")}>
                {paymentMethod === "auction" ? formatAed(auctionBalance, locale) : "Instant Checkout"}
              </p>
            </div>
            <div className="h-px bg-border/40" />
            <div className="flex justify-between items-center">
              <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                {t("requiredBid")}
              </p>
              <p className="text-3xl font-black text-primary tabular-nums tracking-tighter">
                {formatAed(bidAmount, locale)}
              </p>
            </div>

            {isInsufficient && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 p-4 rounded-2xl bg-red-50 border border-red-100 flex items-center gap-3"
              >
                <X className="w-4 h-4 text-red-500" />
                <p className="text-[10px] font-black text-red-600 uppercase tracking-widest">
                  {t("insufficientBalance", { need: formatAed(bidAmount, locale), have: formatAed(currentBalance, locale) })}
                </p>
              </motion.div>
            )}
          </div>

          <Button
            onClick={handleConfirm}
            disabled={isDisabled}
            className="w-full h-20 rounded-[2rem] bg-primary text-white font-black text-lg uppercase tracking-widest shadow-2xl shadow-primary/20 hover:shadow-primary/40 transition-all active:scale-[0.98]"
          >
            {isBidding ? (
              <Loader2 className="w-8 h-8 animate-spin" />
            ) : (
              `${t("placeBid")} - ${formatAed(bidAmount, locale)}`
            )}
          </Button>

          {disabledReason && (
            <p className="text-[10px] text-red-500 font-bold text-center uppercase tracking-widest">
              {disabledReason}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

// ==================== MAIN PAGE ====================
export default function RoomPage() {
  const params = useParams();
  const roomId = params.roomId as string;
  const auctionId = params.id as string;
  const locale = useLocale();
  const router = useRouter();
  const t = useTranslations("auctionRoom");
  const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const paymentSuccess = searchParams?.get('payment_success') === 'true';
  const paymentType = searchParams?.get('type');
  const [showVideoDialog, setShowVideoDialog] = useState(false);
  const [room, setRoom] = useState<AuctionRoom | null>(null);
  const [products, setProducts] = useState<RoomProduct[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<RoomProduct | null>(null);
  const [bids, setBids] = useState<AuctionBid[]>([]);
  const [messages, setMessages] = useState<AuctionMessage[]>([]);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>("");
  const [isParticipant, setIsParticipant] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isBidding, setIsBidding] = useState(false);
  const [activeTab, setActiveTab] = useState<"history" | "chat">("history");
  const [isBidDialogOpen, setIsBidDialogOpen] = useState(false);
  const [showProductDialog, setShowProductDialog] = useState(false);
  const [hasSelectedProduct, setHasSelectedProduct] = useState(false);
  const [showPaymentSuccessDialog, setShowPaymentSuccessDialog] = useState(false);
  const [successfulBidAmount, setSuccessfulBidAmount] = useState(0);
  const [successfulProductName, setSuccessfulProductName] = useState("");
  const [timeLeft, setTimeLeft] = useState({ hours: 0, minutes: 0, seconds: 0 });
  const [isProductEnded, setIsProductEnded] = useState(false);

  useEffect(() => {
    if (paymentSuccess && paymentType === 'entry') {
      toast.success(t("paymentSuccess"));
      setIsParticipant(true);
      fetchInitialData();
      router.replace(`/auctions/${auctionId}/rooms/${roomId}`);
    }
  }, [paymentSuccess, paymentType]);

  const currentProductBids = useMemo(() => {
    if (!selectedProductId) return bids;
    return bids.filter(bid => bid.product_id === selectedProductId);
  }, [bids, selectedProductId]);

  const currentPrice = useMemo(() => {
    if (selectedProductId && currentProductBids.length > 0) {
      return currentProductBids[0].amount;
    }
    return selectedProduct?.price || selectedProduct?.products?.price || 0;
  }, [currentProductBids, selectedProduct, selectedProductId]);

  const nextBidAmount = currentPrice;

  useEffect(() => {
    // If no product is selected, we might show room time or nothing
    const targetDate = selectedProduct?.end_date || room?.end_time;
    if (!targetDate) return;

    const timer = setInterval(() => {
      const end = new Date(targetDate);
      const now = new Date();
      const diff = end.getTime() - now.getTime();

      if (diff <= 0) {
        clearInterval(timer);
        setTimeLeft({ hours: 0, minutes: 0, seconds: 0 });
        setIsProductEnded(true);
      } else {
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const minutes = Math.floor((diff % 3600000) / 60000);
        const seconds = Math.floor((diff % 60000) / 1000);
        setTimeLeft({ hours, minutes, seconds });
        setIsProductEnded(false);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [selectedProduct?.end_date, room?.end_time]);

  const fetchBids = useCallback(async () => {
    const { data, error } = await supabase
      .from("auction_bids")
      .select(`
        *,
        users(id, username, user_image_url),
        rooms_products!product_id(
          id,
          products(
            id,
            name,
            main_image
          )
        )
      `)
      .eq("room_id", roomId)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      console.error("Error fetching bids:", error);
      return;
    }

    if (data) {
      setBids(data as AuctionBid[]);
    }
  }, [roomId]);

  const checkParticipation = useCallback(async (uid: string) => {
    const { data } = await supabase
      .from("auction_room_participants")
      .select("*")
      .eq("user_id", uid)
      .eq("room_id", roomId)
      // .eq("is_paid", true)
      .maybeSingle();
    setIsParticipant(!!data);
    return !!data;
  }, [roomId]);

  const fetchInitialData = useCallback(async () => {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        setUserName(user.user_metadata?.username || user.email?.split('@')[0] || "User");
        const { data: walletData } = await supabase.from("wallets").select("*").eq("user_id", user.id).single();
        setWallet(walletData as Wallet);
        await checkParticipation(user.id);
      }

      const { data: roomData } = await supabase.from("auctions_rooms").select("*").eq("id", roomId).single();
      setRoom(roomData as AuctionRoom);

      const { data: productsData } = await supabase
        .from("rooms_products")
        .select(`*, products(*)`)
        .eq("room_id", roomId);

      if (productsData && productsData.length > 0) {
        setProducts(productsData as RoomProduct[]);
      }

      await fetchBids();

      const { data: messagesData } = await supabase
        .from("room_chat_messages")
        .select(`*, users(*)`)
        .eq("room_id", roomId)
        .order("created_at", { ascending: true });
      if (messagesData) setMessages(messagesData as AuctionMessage[]);

      const savedProductId = localStorage.getItem(`selected_product_${roomId}`);
      if (savedProductId && productsData?.some(p => p.id === savedProductId)) {
        setSelectedProductId(savedProductId);
        setSelectedProduct(productsData.find(p => p.id === savedProductId) || null);
        setHasSelectedProduct(true);
      } else if (productsData && productsData.length > 0 && !savedProductId) {
        setShowProductDialog(true);
      }
    } catch (err) {
      console.error("Error:", err);
      toast.error(t("failedToLoadRoom"));
    } finally {
      setLoading(false);
    }
  }, [roomId, fetchBids, checkParticipation]);

  useEffect(() => {
    fetchInitialData();

    const channel = supabase
      .channel(`room-${roomId}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'auctions_rooms', filter: `id=eq.${roomId}` }, (payload: any) => {
        setRoom(payload.new as AuctionRoom);
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms_products', filter: `room_id=eq.${roomId}` }, (payload: any) => {
        setProducts((current: RoomProduct[]) => current.map(p => p.id === payload.new.id ? { ...p, ...payload.new } : p));
        if (selectedProductId === payload.new.id) {
          setSelectedProduct((current: RoomProduct | null) => current ? { ...current, ...payload.new } : null);
        }
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'auction_bids', filter: `room_id=eq.${roomId}` }, async (payload: any) => {
        const { data: newBidData } = await supabase
          .from("auction_bids")
          .select(`
            *,
            users(id, username, user_image_url),
            rooms_products!product_id(
              id,
              products(
                id,
                name,
                main_image
              )
            )
          `)
          .eq("id", payload.new.id)
          .single();

        if (newBidData) {
          const typedBid = newBidData as AuctionBid;
          setBids((current: AuctionBid[]) => {
            if (current.some(b => b.id === typedBid.id)) return current;
            return [typedBid, ...current].slice(0, 50);
          });

          // Professional Notification
          toast.custom((t_toast) => (
            <motion.div
              initial={{ opacity: 0, x: 50 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-white border-2 border-primary/20 p-4 rounded-3xl shadow-2xl flex items-center gap-4 max-w-sm"
            >
              <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                <Gavel className="w-6 h-6 text-emerald-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-black uppercase tracking-widest text-primary mb-1">
                  New High Bid!
                </p>
                <p className="text-sm font-bold truncate">
                  <span className="text-primary">{typedBid.users?.username}</span> bid {formatAed(typedBid.amount, locale)}
                </p>
                {typedBid.rooms_products?.products && (
                  <p className="text-[10px] text-muted-foreground truncate">
                    Lot: {typedBid.rooms_products.products.name}
                  </p>
                )}
              </div>
            </motion.div>
          ), { duration: 4000, position: 'top-right' });
        }
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'room_chat_messages', filter: `room_id=eq.${roomId}` }, async (payload: any) => {
        const { data: profile } = await supabase.from("users").select("*").eq("id", payload.new.user_id).single();
        setMessages((current: AuctionMessage[]) => [...current, { ...payload.new, users: profile } as AuctionMessage]);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [roomId, fetchBids, fetchInitialData]);

  const handleSelectProduct = (productId: string) => {
    const product = products.find(p => p.id === productId);
    setSelectedProductId(productId);
    setSelectedProduct(product || null);
    setHasSelectedProduct(true);
    localStorage.setItem(`selected_product_${roomId}`, productId);
    if (product?.products?.name) {
      toast.success(`${t("view")}: ${product.products.name}`);
    }
  };

  const sendSystemMessage = async (message: string) => {
    await supabase.from("room_chat_messages").insert({
      room_id: roomId,
      user_id: userId,
      message: message,
    });
  };

const handlePlaceBid = async (method: "auction" | "cash") => {
  if (!userId || !selectedProductId || !room) return;

  // التحقق من الرصيد
  const balance = method === "cash" ? wallet?.balance_cash : wallet?.balance_auction;
  if ((balance || 0) < nextBidAmount) {
    toast.error(method === "cash" ? t("insufficientCashBalance") : t("insufficientAuctionBalance"));
    return;
  }

  setIsBidding(true);
  setIsBidDialogOpen(false);

  try {
    // ✅ 1. جلب المزايدات السابقة للمنتج (اللي لسة مرجعتش)
    const { data: previousBids, error: fetchBidsError } = await supabase
      .from("auction_bids")
      .select("*")
      .eq("product_id", selectedProductId)
      .eq("is_return", false)
      .neq("user_id", userId)
      .order("created_at", { ascending: false });

    if (fetchBidsError) {
      console.error("Error fetching previous bids:", fetchBidsError);
    }

    // ✅ 2. جلب بيانات المنتج الحالية
    const { data: currentProduct, error: currentProductError } = await supabase
      .from("rooms_products")
      .select("*") // جلب كل البيانات عشان نشوف كل الحقول
      .eq("id", selectedProductId)
      .single();

    if (currentProductError) {
      console.error("Error fetching current product:", currentProductError);
    }

    console.log("Current product data:", {
      end_date: currentProduct?.end_date,
      extract_time: currentProduct?.extract_time,
      close_after: currentProduct?.close_after,
      current_price: currentProduct?.price,
    });

    // ✅ 3. ترجيع الفلوس لكل المزايدين السابقين
    for (const bid of previousBids || []) {
      try {
        const { data: bidderWallet, error: walletError } = await supabase
          .from("wallets")
          .select("id, balance_auction")
          .eq("user_id", bid.user_id)
          .single();

        if (walletError || !bidderWallet) {
          console.error(`Wallet not found for user ${bid.user_id}`);
          continue;
        }

        const currentBalance = bidderWallet.balance_auction || 0;
        const refundAmount = Number(bid.amount);
        const newBalance = currentBalance + refundAmount;

        const { error: refundError } = await supabase
          .from("wallets")
          .update({
            balance_auction: newBalance,
            updated_at: new Date().toISOString(),
          })
          .eq("id", bidderWallet.id);

        if (refundError) {
          console.error(`Failed to refund user ${bid.user_id}:`, refundError);
          continue;
        }

        await supabase
          .from("auction_bids")
          .update({
            is_return: true,
            updated_at: new Date().toISOString(),
          })
          .eq("id", bid.id);

        await supabase.from("wallet_transactions").insert({
          user_id: bid.user_id,
          wallet_id: bidderWallet.id,
          amount: refundAmount,
          type: "refund",
          description: `Refund - You were outbid on product ${selectedProduct?.products?.name || "product"}`,
          reference_type: "auction_bid",
          reference_id: bid.id,
          status: "completed",
          created_at: new Date().toISOString(),
        });

        console.log(`✅ Refunded ${refundAmount} to user ${bid.user_id}`);
      } catch (err) {
        console.error(`Error processing refund for bid ${bid.id}:`, err);
      }
    }

    // ✅ 4. التحقق من وقت انتهاء المنتج وتوسيعه إذا لزم الأمر
    let timeExtended = false;
    let newEndDate = null;
    let extensionMessage = "";

    // نيجي نجيب آخر مزايد في المنتج (أعلى مزايد حالياً)
    const latestBid = previousBids && previousBids.length > 0 ? previousBids[0] : null;
    
    // الوقت اللي بنحسب عليه هو end_date بتاع المنتج
    const productEndDate = currentProduct?.end_date ? new Date(currentProduct.end_date) : null;
    
    if (productEndDate) {
      const now = new Date();
      const timeUntilEnd = productEndDate.getTime() - now.getTime();
      const timeUntilEndMinutes = timeUntilEnd / (1000 * 60);
      
      console.log("Time check:", {
        now: now.toISOString(),
        productEndDate: productEndDate.toISOString(),
        timeUntilEndMinutes: timeUntilEndMinutes,
        extract_time: currentProduct?.extract_time,
        close_after: currentProduct?.close_after,
      });

      // ✅ شوف إذا كان extract_time موجود واكتر من صفر
      const extractTimeMinutes = Number(currentProduct?.extract_time) || 0;
      
      // ✅ الشرط: لو الوقت المتبقي أقل من extract_time بالدقائق (أو أقل من 30 دقيقة كحد افتراضي)
      const extensionThreshold = extractTimeMinutes > 0 ? extractTimeMinutes : 30;
      
      if (timeUntilEndMinutes < extensionThreshold && timeUntilEndMinutes > 0) {
        // المدة اللي هنضيفها = extract_time بالدقائق (أو 5 دقائق افتراضياً)
        const addMinutes = extractTimeMinutes > 0 ? extractTimeMinutes : 5;
        
        newEndDate = new Date(productEndDate.getTime() + (addMinutes * 60 * 1000));
        
        console.log(`⏰ Extending time by ${addMinutes} minutes. Old end: ${productEndDate.toISOString()}, New end: ${newEndDate.toISOString()}`);
        
        const { error: extendTimeError } = await supabase
          .from("rooms_products")
          .update({
            end_date: newEndDate.toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", selectedProductId);

        if (extendTimeError) {
          console.error("Error extending product time:", extendTimeError);
        } else {
          timeExtended = true;
          extensionMessage = ` ⏰ Time extended by ${addMinutes} minutes! New end time: ${newEndDate.toLocaleTimeString()}`;
          
          // تحديث الـ selectedProduct في الـ state
          setSelectedProduct(prev => prev ? { ...prev, end_date: newEndDate!.toISOString() } : prev);
          
          // تحديث الـ products في الـ state
          setProducts(prev => prev.map(p => 
            p.id === selectedProductId ? { ...p, end_date: newEndDate!.toISOString() } : p
          ));
        }
      } else {
        console.log(`No time extension needed. Time remaining: ${timeUntilEndMinutes} minutes, Threshold: ${extensionThreshold} minutes`);
      }
    } else {
      console.log("No end_date found for product");
    }

    // ✅ 5. إضافة المزايدة الجديدة
    const { data: newBid, error: bidError } = await supabase
      .from("auction_bids")
      .insert({
        room_id: roomId,
        auction_id: auctionId,
        user_id: userId,
        product_id: selectedProductId,
        amount: nextBidAmount,
        is_return: false,
        created_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (bidError) throw bidError;

    // ✅ 6. تحديث المنتج بالسعر الجديد والفائز
    const updateData: any = {
      price: nextBidAmount,
      winner_user_id: userId,
      updated_at: new Date().toISOString(),
    };

    // إذا تم توسيع الوقت ولم يتم تحديثه من قبل، نضيفه
    if (timeExtended && newEndDate && !updateData.end_date) {
      updateData.end_date = newEndDate.toISOString();
    }

    const { error: updateProductError } = await supabase
      .from("rooms_products")
      .update(updateData)
      .eq("id", selectedProductId);

    if (updateProductError) {
      console.error("Error updating product:", updateProductError);
    }

    // ✅ 7. خصم المبلغ من محفظة المستخدم الحالي
    const walletUpdate = method === "cash"
      ? { balance_cash: (wallet?.balance_cash || 0) - nextBidAmount }
      : { balance_auction: (wallet?.balance_auction || 0) - nextBidAmount };

    const { error: updateWalletError } = await supabase
      .from("wallets")
      .update({
        ...walletUpdate,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", userId);

    if (updateWalletError) throw updateWalletError;

    // ✅ 8. تسجيل معاملة الخصم
    await supabase.from("wallet_transactions").insert({
      user_id: userId,
      wallet_id: wallet?.id,
      amount: nextBidAmount,
      type: "debit",
      description: `Bid placed on ${selectedProduct?.products?.name || "product"}`,
      reference_type: "auction_bid",
      reference_id: newBid.id,
      status: "completed",
      created_at: new Date().toISOString(),
    });

    // ✅ 9. تحديث الـ wallet في الـ state
    setWallet(prev => prev ? { ...prev, ...walletUpdate } : null);

    // ✅ 10. رسالة النظام في الشات
    const productName = selectedProduct?.products?.name || "this product";
    await sendSystemMessage(`🟢 ${userName} placed a bid of ${formatAed(nextBidAmount, locale)} on ${productName}${extensionMessage}`);

    // ✅ 11. إعادة جلب المزايدات والمنتجات
    await fetchBids();
    
    // ✅ 12. إعادة جلب المنتجات عشان تحديث الوقت
    const { data: freshProducts } = await supabase
      .from("rooms_products")
      .select(`*, products(*)`)
      .eq("room_id", roomId);
    if (freshProducts) {
      setProducts(freshProducts as RoomProduct[]);
      if (selectedProductId) {
        const updatedProduct = freshProducts.find(p => p.id === selectedProductId);
        if (updatedProduct) {
          setSelectedProduct(updatedProduct as RoomProduct);
        }
      }
    }

    toast.success(timeExtended ? t("bidPlacedAndTimeExtended") : t("bidPlacedSuccess"));

  } catch (err) {
    console.error("Place bid error:", err);
    toast.error(t("failedToPlaceBid"));

    try {
      const rollbackUpdate = method === "cash"
        ? { balance_cash: (wallet?.balance_cash || 0) }
        : { balance_auction: (wallet?.balance_auction || 0) };

      await supabase
        .from("wallets")
        .update({
          ...rollbackUpdate,
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", userId);
    } catch (rollbackErr) {
      console.error("Rollback failed:", rollbackErr);
    }
  } finally {
    setIsBidding(false);
  }
};
  const handleStripePayment = async () => {
    if (!selectedProductId || !room || !userId) return;

    const productName = selectedProduct?.products?.name || "this product";

    const response = await fetch("/api/create-checkout-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: nextBidAmount,
        currency: "aed",
        successUrl: `${window.location.origin}/auctions/${auctionId}/rooms/${roomId}?payment_success=true&type=bid&amount=${nextBidAmount}&product=${encodeURIComponent(productName)}`,
        cancelUrl: window.location.href,
        metadata: {
          type: "auction_bid",
          user_id: userId,
          user_name: userName,
          room_id: roomId,
          auction_id: auctionId,
          room_product_id: selectedProductId,
          product_name: productName,
          amount: nextBidAmount.toString(),
        },
      }),
    });

    const { url } = await response.json();
    if (url) window.location.href = url;
  };

  const handleSendMessage = async (message: string) => {
    if (!userId) return;
    const { error } = await supabase.from("room_chat_messages").insert({ room_id: roomId, user_id: userId, message });
    if (error) toast.error(t("failedToSendMessage"));
  };

  const handlePaymentSuccess = () => {
    setIsParticipant(true);
    fetchInitialData();
  };

  useEffect(() => {
    if (paymentSuccess && paymentType === 'bid') {
      const amount = searchParams?.get('amount');
      const product = searchParams?.get('product');
      setSuccessfulBidAmount(Number(amount) || 0);
      setSuccessfulProductName(decodeURIComponent(product || ""));
      setShowPaymentSuccessDialog(true);
      router.replace(`/auctions/${auctionId}/rooms/${roomId}`);
    }
  }, [paymentSuccess, paymentType, searchParams]);

  const isHighestBidder = useMemo(() => {
    if (!userId || !currentProductBids.length) return false;
    return currentProductBids[0].user_id === userId;
  }, [currentProductBids, userId]);

  if (!loading && !userId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center space-y-8 max-w-md p-10 rounded-[3rem] border-2 border-dashed border-border/60 bg-muted/20"
        >
          <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
            <Lock className="w-12 h-12 text-primary" />
          </div>
          <div className="space-y-3">
            <h2 className="text-3xl font-black tracking-tighter">{t("loginRequired")}</h2>
            <p className="text-muted-foreground text-sm">You must be logged in to access the auction room and place bids.</p>
          </div>
          <Button
            onClick={() => router.push('/auth')}
            className="w-full h-16 rounded-2xl bg-primary text-white font-black uppercase tracking-widest shadow-xl shadow-primary/20"
          >
            Go to Login
          </Button>
        </motion.div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-6">
          <Gavel className="w-16 h-16 animate-bounce text-primary mx-auto" />
          <p className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground animate-pulse">{t("loadingRoom")}</p>
        </div>
      </div>
    );
  }

  if (!room) return null;

  const needsPayment = room.entry_fee > 0 && !isParticipant;
  const isActive = room.status === 'active' && new Date(room.end_time) > new Date();

  const getTimeDisplay = () => {
    if (timeLeft.hours > 0) return `${String(timeLeft.hours).padStart(2, '0')}:${String(timeLeft.minutes).padStart(2, '0')}:${String(timeLeft.seconds).padStart(2, '0')}`;
    return `${String(timeLeft.minutes).padStart(2, '0')}:${String(timeLeft.seconds).padStart(2, '0')}`;
  };
  const isEndingSoon =
    timeLeft.hours === 0 && timeLeft.minutes < 20;
  const ended = timeLeft.hours === 0 && timeLeft.minutes === 0;
  if (ended) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="bg-red-50 border border-red-200 text-red-700 p-6 rounded-2xl shadow-sm text-center max-w-md flex items-center justify-center flex-col">

          <div className="text-4xl mb-3"><Clock /></div>

          <h2 className="text-xl font-bold mb-2">
            {t("roomEnded")}
          </h2>

          <p className="text-sm text-red-600">
            {t("roomEndedDesc")}
          </p>

          <button
            className="mt-4 bg-red-600 text-white px-4 py-2 rounded-xl hover:bg-red-700 transition"
            onClick={() => window.location.reload()}
          >
            {t("refreshPage")}
          </button>
        </div>
      </div>
    )
  }
  return (
    <div className="min-h-screen bg-background pt-32 pb-16">
      <div className="container mx-auto px-6 md:px-8">
        <PaymentSuccessDialog
          open={showPaymentSuccessDialog}
          onClose={() => setShowPaymentSuccessDialog(false)}
          amount={successfulBidAmount}
          productName={successfulProductName}
        />

        <ProductSelectionDialog
          open={showProductDialog && !hasSelectedProduct && products.length > 0}
          onClose={() => {
            if (!hasSelectedProduct && products.length > 0) {
              setShowProductDialog(false);
            }
          }}
          products={products}
          onSelectProduct={handleSelectProduct}
          locale={locale}
        />
        <div>
          {/* {room.clost_after} */}
        </div>
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-8 mb-12">
          <div className="space-y-4">
            <Link href={`/auctions/${auctionId}`} className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors">
              <ArrowLeft className="w-4 h-4" />
              {t("backToCollection")}
            </Link>
            <div className="flex items-center gap-4">
              <Badge className="bg-primary/10 text-primary border-none rounded-lg px-4 py-1.5 text-[10px] font-black uppercase tracking-widest">
                <Translate text={room.name} />
              </Badge>
              {isActive && (
                <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-emerald-500">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{t("liveAuction")}</span>
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-6 p-6 rounded-3xl border border-secondary">
            <div className="flex items-center gap-3">
              <Users className="w-5 h-5 text-primary" />
              <div>
                <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">{t("bids")}</p>
                <p className="text-xl font-black">{currentProductBids.length}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Clock className="w-5 h-5 text-primary" />
              <div>
                <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">{t("timeLeft")}</p>
                <p className={`text-xl font-black tabular-nums ${isEndingSoon ? "text-red-500 animate-pulse drop-shadow-[0_0_14px_rgba(239,68,68,0.8)]" : ""}`}>{getTimeDisplay()}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-8">
            <div className="relative aspect-[4/3] rounded-[4rem] overflow-hidden group">
              {room.image ? (
                <img src={room.image} alt={room.name} className="absolute inset-0 w-full h-full object-cover transition-transform group-hover:scale-110" />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center bg-muted/30">
                  <ImageIcon className="w-20 h-20 text-muted-foreground/30" />
                </div>
              )}
            </div>

            {selectedProduct ? (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-6 p-6 rounded-[2.5rem] bg-primary/[0.03] border-2 border-primary/10 shadow-xl shadow-primary/5"
              >
                <div className="w-20 h-20 rounded-2xl overflow-hidden bg-muted/30 flex-shrink-0 relative border border-border/50">
                  {selectedProduct.products?.main_image ? (
                    <Image src={selectedProduct.products.main_image} alt="" fill className="object-cover" />
                  ) : (
                    <Package className="w-8 h-8 text-muted-foreground/50 m-6" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-primary/60 mb-1">{t("biddingOn")}</p>
                  <p className="font-black text-xl tracking-tight truncate">
                    <Translate text={selectedProduct.products?.name ?? "Premium Piece"} />
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    <Badge variant="outline" className="text-[9px] font-black border-primary/20 text-primary">
                      Lot #{selectedProduct.id.slice(0, 8)}
                    </Badge>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowProductDialog(true)}
                  className="rounded-full hover:bg-primary/10 text-primary"
                >
                  <ChevronRight className="w-6 h-6" />
                </Button>
              </motion.div>
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-10 rounded-[3rem] border-2 border-dashed border-border/60 bg-muted/20 text-center space-y-6"
              >
                <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
                  <Package className="w-10 h-10 text-primary" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-2xl font-black tracking-tighter">{t("chooseYourProduct")}</h3>
                  <p className="text-muted-foreground text-sm max-w-[300px] mx-auto">Select a lot from the collection to view details and place your bids.</p>
                </div>
                <Button
                  onClick={() => setShowProductDialog(true)}
                  className="rounded-2xl px-8 h-14 bg-primary text-white font-black uppercase tracking-widest shadow-xl shadow-primary/20"
                >
                  Browse Lots
                </Button>
              </motion.div>
            )}

            <div className="rounded-[3rem] border border-border/40 overflow-hidden">
              <div className="flex items-center border-b border-border/50">
                {[
                  { id: 'history', icon: History, label: t("bidHistory") },
                  { id: 'chat', icon: MessageSquare, label: t("liveChat") },
                ].map((tab) => (
                  <button key={tab.id} onClick={() => setActiveTab(tab.id as any)} className={cn("flex-1 py-8 text-[10px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-3 border-b-2", activeTab === tab.id ? "text-primary border-primary bg-primary/5" : "border-transparent hover:bg-muted/30")}>
                    <tab.icon className="w-4 h-4" /> {tab.label}
                  </button>
                ))}
              </div>
              <div className="p-8 h-[500px]">
                <AnimatePresence mode="wait">
                  {activeTab === 'history' && (
                    <motion.div key="history" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="h-full">
                      <BidHistory bids={currentProductBids} locale={locale} />
                    </motion.div>
                  )}
                  {activeTab === 'chat' && isParticipant && (
                    <motion.div key="chat" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="h-full">
                      <ChatRoom messages={messages} userId={userId} onSendMessage={handleSendMessage} />
                    </motion.div>
                  )}
                  {activeTab === 'chat' && !isParticipant && (
                    <div className="h-full flex items-center justify-center">
                      <div className="text-center">
                        <Lock className="w-12 h-12 mx-auto mb-4 text-muted-foreground/30" />
                        <p className="text-sm font-black uppercase tracking-widest text-muted-foreground">{t("accessRequired")}</p>
                      </div>
                    </div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-8">
            {needsPayment ? (
              <PaymentRequired room={room} onPaymentSuccess={handlePaymentSuccess} />
            ) : (
              <Card className="rounded-[3rem] border-border/40 shadow-2xl overflow-hidden sticky top-32">
                <CardContent className="p-8 space-y-6">
                  {selectedProduct ? (
                    <>
                      {/* Closing Soon Warning */}
                      {selectedProduct.close_after && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="p-6 rounded-[2rem] bg-red-50 border-2 border-red-100 flex items-center gap-4 mb-4"
                        >
                          <div className="w-12 h-12 rounded-2xl bg-red-500 text-white flex items-center justify-center shrink-0 animate-pulse">
                            <Zap className="w-6 h-6 fill-current" />
                          </div>
                          <div>
                            <p className="text-[10px] font-black uppercase tracking-widest text-red-600 mb-0.5">Final Call!</p>
                            <p className="text-sm font-bold text-red-700">Auction closes {selectedProduct.close_after} after last bid</p>
                          </div>
                        </motion.div>
                      )}

                      <div className="flex items-baseline gap-4">
                        <span className="text-4xl font-black text-primary/30 tracking-tight">AED</span>
                        <span className="text-7xl lg:text-8xl font-black text-primary tracking-tighter leading-none tabular-nums">{currentPrice.toLocaleString()}</span>
                      </div>

                      <div className="p-5 rounded-2xl bg-primary/5 border border-primary/10">
                        <div className="flex justify-between items-center">
                          <p className="text-[9px] font-black uppercase text-primary/60">{t("latestBid")}</p>
                          <Trophy className="w-4 h-4 text-primary" />
                        </div>
                        <p className="text-lg font-black text-primary mt-2">
                          {currentProductBids.length > 0 && currentProductBids[0].created_at ? (
                            (() => {
                              const date = new Date(currentProductBids[0].created_at);
                              const diffMins = Math.floor((new Date().getTime() - date.getTime()) / 60000);
                              if (diffMins < 1) return t("justNow");
                              if (diffMins < 60) return t("minutesAgo", { count: diffMins });
                              return formatDistanceToNow(date, { addSuffix: true });
                            })()
                          ) : t("waiting")}
                        </p>
                        <div className="flex items-center gap-2 mt-3">
                          <div className="h-8 w-8">
                            {currentProductBids.length > 0 && currentProductBids[0].users?.user_image_url ? (
                              <Image src={currentProductBids[0].users.user_image_url} alt="" className="rounded-full" width={32} height={32} />
                            ) : (
                              <div className="w-8 h-8 rounded-full border border-secondary flex items-center justify-center">
                                <User className="w-4 h-4 text-muted-foreground/50" />
                              </div>
                            )}
                          </div>
                          <p className="text-[9px] font-black uppercase text-muted-foreground truncate">
                            {currentProductBids.length > 0 ? currentProductBids[0].users?.username : t("waiting")}
                          </p>
                        </div>
                      </div>

                      <div className="flex justify-between items-center">
                        <div className="flex items-center gap-2">
                          <WalletIcon className="w-5 h-5 text-primary" />
                          <div>
                            <p className="text-[9px] font-black uppercase text-muted-foreground">{t("auctionBalance")}</p>
                            <p className="text-sm font-black text-primary">{formatAed(wallet?.balance_auction || 0, locale)}</p>
                          </div>
                        </div>
                        <Link href="/wallet">
                          <Button variant="ghost" size="sm" className="h-10 rounded-xl font-black text-[9px] uppercase gap-2">{t("topUp")} <ChevronRight className="w-3 h-3" /></Button>
                        </Link>
                      </div>

                      <Button
                        onClick={() => setIsBidDialogOpen(true)}
                        disabled={isBidding || !selectedProduct || isHighestBidder}
                        className={cn(
                          "w-full h-20 rounded-2xl font-black uppercase text-lg shadow-2xl transition-all group",
                          isHighestBidder
                            ? "bg-emerald-50 border-2 border-emerald-200 text-emerald-600 shadow-none cursor-default hover:bg-emerald-50"
                            : "bg-primary text-white hover:bg-primary/90"
                        )}
                      >
                        {isBidding ? <Loader2 className="w-6 h-6 animate-spin" /> : (
                          <div className="flex flex-col items-center gap-1">
                            {isHighestBidder ? (
                              <div className="flex items-center gap-2">
                                <span>You are the Highest Bidder</span>
                                <CheckCircle2 className="w-5 h-5" />
                              </div>
                            ) : (
                              <>
                                <span className="flex items-center gap-2">{t("placeBid")} <Gavel className="w-5 h-5 group-hover:rotate-[-45deg] transition-transform" /></span>
                                <span className="text-[9px] opacity-60 font-normal tracking-normal">{t("amount")}: {formatAed(nextBidAmount, locale)}</span>
                              </>
                            )}
                          </div>
                        )}
                      </Button>
                    </>
                  ) : (
                    <div className="text-center py-12">
                      <Package className="w-16 h-16 mx-auto mb-4 text-muted-foreground/30" />
                      <p className="text-sm font-black uppercase tracking-widest text-muted-foreground">{t("selectProductToStart")}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>

        <div className="w-full flex flex-col items-center justify-center mt-5 gap-4">
          <h3 className="font-bold text-2xl text-center">{t("confusedWatchTutorial")}</h3>
          <Button onClick={() => setShowVideoDialog(true)} className="gap-2 bg-primary hover:bg-primary/90 rounded-xl px-6 py-5">
            <Play className="w-5 h-5" />
            {t("watchTutorial")}
          </Button>
        </div>

        <Dialog open={showVideoDialog} onOpenChange={setShowVideoDialog}>
          <DialogContent className="sm:max-w-[800px] p-0 rounded-2xl overflow-hidden bg-white">
            <DialogHeader className="p-4 pb-0">
              <div className="flex items-center justify-between">
                <DialogTitle className="text-black text-lg font-bold">{t("tutorialVideo")}</DialogTitle>

              </div>
              <DialogDescription className="text-black/50 text-xs">{t("learnHowToBid")}</DialogDescription>
            </DialogHeader>
            <div className="aspect-video w-full">
              <iframe
                className="w-full h-full"
                src="https://www.youtube.com/embed/YOUR_VIDEO_ID"
                title="Tutorial Video"
                frameBorder="0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
          </DialogContent>
        </Dialog>

        <BiddingDialog
          open={isBidDialogOpen}
          onOpenChange={setIsBidDialogOpen}
          requiredAmount={nextBidAmount}
          wallet={wallet}
          isBidding={isBidding}
          onConfirmBid={handlePlaceBid}
          onStripePayment={handleStripePayment}
          locale={locale}
        />
      </div>
    </div>
  );
}