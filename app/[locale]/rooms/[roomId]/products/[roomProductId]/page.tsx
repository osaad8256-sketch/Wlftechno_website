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
  ShieldCheck,
  Award,
  Wallet as WalletIcon
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { supabase } from "@/app/[locale]/supabase-client";
import { 
  AuctionRoomProduct, 
  AuctionBid, 
  AuctionMessage, 
  Wallet as WalletType 
} from "@/app/[locale]/types";
import { formatAed } from "@/lib/pricing";
import { useLocale } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { format, formatDistanceToNow } from "date-fns";

export default function AuctionProductPage() {
  const params = useParams();
  const roomId = params.roomId as string;
  const roomProductId = params.roomProductId as string;
  const locale = useLocale();
  const router = useRouter();

  const [product, setProduct] = useState<AuctionRoomProduct | null>(null);
  const [bids, setBids] = useState<AuctionBid[]>([]);
  const [messages, setMessages] = useState<AuctionMessage[]>([]);
  const [wallet, setWallet] = useState<WalletType | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  
  const [loading, setLoading] = useState(true);
  const [isBidding, setIsBidding] = useState(false);
  const [activeTab, setActiveTab] = useState<"history" | "chat" | "leaderboard">("history");
  const [newMessage, setNewMessage] = useState("");
  
  const chatEndRef = useRef<HTMLDivElement>(null);

  const fetchInitialData = useCallback(async () => {
    try {
      setLoading(true);
      
      // 1. Fetch Room Product
      const { data: productData, error: productError } = await supabase
        .from("auction_room_products")
        .select(`
          *,
          products (
            id,
            name,
            main_image,
            price,
            short_description
          )
        `)
        .eq("id", roomProductId)
        .single();

      if (productError) throw productError;
      setProduct(productData);

      // 2. Fetch Bids
      const { data: bidsData } = await supabase
        .from("auction_bids")
        .select(`
          *,
          profiles (
            full_name,
            avatar_url
          )
        `)
        .eq("room_product_id", roomProductId)
        .order("created_at", { ascending: false });
      setBids(bidsData || []);

      // 3. Fetch Messages
      const { data: messagesData } = await supabase
        .from("auction_messages")
        .select(`
          *,
          profiles (
            full_name,
            avatar_url
          )
        `)
        .eq("room_id", roomId)
        .order("created_at", { ascending: true });
      setMessages(messagesData || []);

      // 4. Get User and Wallet
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        const { data: walletData } = await supabase
          .from("wallets")
          .select("*")
          .eq("user_id", user.id)
          .single();
        setWallet(walletData);
      }
    } catch (err) {
      console.error("Error fetching product data:", err);
      toast.error("Failed to load auction product");
    } finally {
      setLoading(false);
    }
  }, [roomProductId, roomId]);

  useEffect(() => {
    fetchInitialData();

    // REALTIME SUBSCRIPTIONS
    const productChannel = supabase
      .channel(`product-${roomProductId}`)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'auction_room_products',
        filter: `id=eq.${roomProductId}`
      }, (payload) => {
        setProduct(current => current ? { ...current, ...payload.new } : null);
      })
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'auction_bids',
        filter: `room_product_id=eq.${roomProductId}`
      }, async (payload) => {
        // Fetch profile for the new bid
        const { data: profile } = await supabase
          .from("users")
          .select("*")
          .eq("id", payload.new.user_id)
          .single();
          
        const newBid = { ...payload.new, users: profile } as AuctionBid;
        setBids(current => [newBid, ...current]);
      })
      .subscribe();

    const chatChannel = supabase
      .channel(`chat-${roomId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'auction_messages',
        filter: `room_id=eq.${roomId}`
      }, async (payload) => {
        const { data: profile } = await supabase
          .from("users")
          .select("*")
          .eq("id", payload.new.user_id)
          .single();
          
const newMsg: AuctionMessage = {
  id: payload.new.id,
  room_id: payload.new.room_id,
  user_id: payload.new.user_id,
  message: payload.new.message,
  created_at: payload.new.created_at,
  users : profile,
};        setMessages(current => [...current, newMsg]);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(productChannel);
      supabase.removeChannel(chatChannel);
    };
  }, [roomProductId, roomId, fetchInitialData]);

  useEffect(() => {
    if (activeTab === "chat") {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, activeTab]);

  const handlePlaceBid = async () => {
    if (!userId || !product || !wallet) return;
    
    const nextPrice = product.current_price ;

    if (wallet.balance_auction < nextPrice) {
      toast.error("Insufficient auction wallet balance");
      return;
    }

    setIsBidding(true);
    try {
      // 1. Create Bid
      const { error: bidError } = await supabase
        .from("auction_bids")
        .insert({
          room_product_id: product.id,
          user_id: userId,
          amount: nextPrice,
          created_at: new Date().toISOString()
        });

      if (bidError) throw bidError;

      // 2. Update Product
      const { error: updateError } = await supabase
        .from("auction_room_products")
        .update({
          current_price: nextPrice,
          winner_user_id: userId
        })
        .eq("id", product.id);

      if (updateError) throw updateError;

      // 3. Deduct Wallet
      const { error: walletError } = await supabase
        .from("wallets")
        .update({
          balance_auction: wallet.balance_auction - nextPrice,
          updated_at: new Date().toISOString()
        })
        .eq("user_id", userId);

      if (walletError) throw walletError;

      // 4. Transaction Log
      await supabase
        .from("wallet_transactions")
        .insert({
          user_id: userId,
          wallet_id: wallet.id,
          amount: nextPrice,
          type: "debit",
          wallet_type: "auction",
          source: "auction_bid",
          reference_type: "auction_room_product",
          reference_id: product.id,
          created_at: new Date().toISOString()
        });

      toast.success("Bid placed successfully!");
      setWallet(prev => prev ? { ...prev, balance_auction: prev.balance_auction - nextPrice } : null);
    } catch (err) {
      console.error("Bid error:", err);
      toast.error("Failed to place bid");
    } finally {
      setIsBidding(false);
    }
  };

  const handleSendMessage = async () => {
    if (!userId || !newMessage.trim()) return;
    try {
      const { error } = await supabase
        .from("auction_messages")
        .insert({
          room_id: roomId,
          user_id: userId,
          message: newMessage.trim(),
          created_at: new Date().toISOString()
        });
      if (error) throw error;
      setNewMessage("");
    } catch (err) {
      console.error("Chat error:", err);
    }
  };

  const leaderboard = useMemo(() => {
    const data = Object.values(bids.reduce((acc, bid) => {
      const uid = bid.user_id;
      if (!acc[uid]) {
        acc[uid] = { 
          id: uid, 
          name: bid.users?.full_name || 'Anonymous', 
          count: 0, 
          max: 0 
        };
      }
      acc[uid].count++;
      acc[uid].max = Math.max(acc[uid].max, bid.amount);
      return acc;
    }, {} as any)).sort((a: any, b: any) => b.max - a.max);
    return data;
  }, [bids]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-12 h-12 animate-spin text-primary" />
      </div>
    );
  }

  if (!product) return null;

  return (
    <div className="min-h-screen bg-background pt-32 pb-16">
      <div className="container mx-auto px-6 md:px-8">
        <Link href={`/auctions`} className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors mb-12">
          <ArrowLeft className="w-4 h-4" />
          Return to Curations
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-16">
          {/* Left Column: Product Info */}
          <div className="lg:col-span-7 space-y-12">
            <div className="relative aspect-square rounded-[4rem] overflow-hidden border border-border/40 shadow-2xl group">
              <img 
                src={product.auction_image} 
                alt={product.products?.name} 
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-[3s] group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
              <div className="absolute bottom-12 left-12 right-12 flex justify-between items-end text-white">
                <div className="space-y-4">
                  <Badge className="bg-primary/20 backdrop-blur-xl border-none text-[10px] font-black uppercase tracking-widest px-6 py-2 rounded-xl">
                    Live Session
                  </Badge>
                  <h1 className="text-4xl md:text-6xl font-black tracking-tighter leading-none">
                    {product.products?.name}
                  </h1>
                </div>
              </div>
            </div>

            <div className="space-y-8">
              <div className="flex items-center gap-4 border-b border-border/50 pb-8">
                <div className="w-16 h-16 rounded-[1.5rem] bg-muted/30 flex items-center justify-center">
                  <Gavel className="w-8 h-8 text-primary" />
                </div>
                <div>
                  <h3 className="text-2xl font-black tracking-tight">Curator's Description</h3>
                  <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Verification Code: WOLF-PRO-2024</p>
                </div>
              </div>
              <p className="text-lg text-muted-foreground leading-relaxed font-medium">
                {product.products?.short_description}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-8 rounded-[2.5rem] bg-muted/10 border border-border/40 flex items-center gap-6">
                  <ShieldCheck className="w-10 h-10 text-primary" />
                  <div>
                    <h4 className="text-sm font-black uppercase tracking-widest">Insured Delivery</h4>
                    <p className="text-xs text-muted-foreground font-medium">Global white-glove logistics</p>
                  </div>
                </div>
                <div className="p-8 rounded-[2.5rem] bg-muted/10 border border-border/40 flex items-center gap-6">
                  <Award className="w-10 h-10 text-primary" />
                  <div>
                    <h4 className="text-sm font-black uppercase tracking-widest">Certified Origin</h4>
                    <p className="text-xs text-muted-foreground font-medium">Authenticity guaranteed</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Bidding & Interaction */}
          <div className="lg:col-span-5 space-y-12">
            <Card className="rounded-[3.5rem] border-border/40 shadow-2xl overflow-hidden bg-card">
              <CardContent className="p-10 md:p-12 space-y-10">
                <div className="space-y-8">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Current Valuation</p>
                    <div className="flex items-center gap-2 text-emerald-500">
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="text-[10px] font-black uppercase tracking-widest">Live Now</span>
                    </div>
                  </div>
                  <div className="flex items-baseline gap-4">
                    <span className="text-4xl font-black text-primary/40 tracking-tighter tabular-nums">AED</span>
                    <span className="text-7xl md:text-8xl font-black text-primary tracking-tighter tabular-nums leading-none">
                      {product.current_price.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-6 rounded-2xl bg-primary/5 border border-primary/10">
                   
                    <div className="text-right space-y-1">
                      <p className="text-[9px] font-black uppercase tracking-widest text-primary/60">Closing In</p>
                      <p className="text-xl font-black text-primary tabular-nums tracking-tighter">04:22:15</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="flex items-center justify-between px-2">
                    <div className="flex items-center gap-2">
                      <WalletIcon className="w-4 h-4 text-primary" />
                      <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Auction Balance</span>
                    </div>
                    <span className="text-[11px] font-black text-primary uppercase tracking-widest">
                      {formatAed(wallet?.balance_auction || 0, locale)}
                    </span>
                  </div>
                  
                  <Button 
                    onClick={handlePlaceBid}
                    disabled={isBidding || (wallet?.balance_auction || 0) < (product.current_price )}
                    className="w-full h-24 rounded-[2rem] bg-primary text-white hover:bg-primary/90 font-black uppercase tracking-[0.3em] text-lg shadow-2xl shadow-primary/30 transition-all hover:scale-[1.02] active:scale-[0.98] group"
                  >
                    {isBidding ? <Loader2 className="w-8 h-8 animate-spin" /> : (
                      <div className="flex flex-col items-center">
                        <span>Place Bid</span>
                        <span className="text-[10px] opacity-40 font-bold tracking-widest mt-1">
                          Next Bid: {formatAed(product.current_price , locale)}
                        </span>
                      </div>
                    )}
                  </Button>
                  
                  {(wallet?.balance_auction || 0) < (product.current_price ) && (
                    <p className="text-center text-[10px] font-bold text-destructive uppercase tracking-widest">
                      Insufficient Auction Balance. <Link href="/wallet" className="underline">Top up now</Link>
                    </p>
                  )}
                </div>

                {/* Tabs for History, Chat, Leaderboard */}
                <div className="space-y-8 pt-6">
                  <div className="flex items-center justify-between border-b border-border/50 overflow-x-auto scrollbar-hide">
                    {[
                      { id: 'history', icon: History, label: 'History' },
                      { id: 'chat', icon: MessageSquare, label: 'Chat' },
                      { id: 'leaderboard', icon: Trophy, label: 'Top' }
                    ].map((tab) => (
                      <button 
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id as any)}
                        className={cn(
                          "pb-6 px-4 text-[10px] font-black uppercase tracking-[0.2em] transition-all flex items-center gap-2 whitespace-nowrap border-b-2",
                          activeTab === tab.id ? "text-primary border-primary" : "text-muted-foreground border-transparent hover:text-primary"
                        )}
                      >
                        <tab.icon className="w-3.5 h-3.5" />
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <AnimatePresence mode="wait">
                    {activeTab === 'history' && (
                      <motion.div 
                        key="history"
                        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                        className="space-y-6 max-h-[400px] overflow-y-auto scrollbar-hide"
                      >
                        {bids.length === 0 ? (
                          <div className="py-20 text-center opacity-30">
                            <History className="w-12 h-12 mx-auto mb-4" />
                            <p className="text-[10px] font-black uppercase tracking-widest">Awaiting First Bid</p>
                          </div>
                        ) : (
                          bids.map((bid, idx) => (
                            <div key={bid.id} className="flex items-center justify-between p-5 rounded-[1.5rem] bg-muted/30 border border-border/40 hover:border-primary/20 transition-all group">
                              <div className="flex items-center gap-4">
                                <div className="w-10 h-10 rounded-xl bg-background flex items-center justify-center font-black text-primary border border-border/50 text-xs">
                                  {bid.users?.full_name?.charAt(0) || 'U'}
                                </div>
                                <div>
                                  <div className="flex items-center gap-2">
                                    <p className="font-black text-xs">{bid.users?.full_name || 'Anonymous'}</p>
                                    {idx === 0 && (
                                      <Badge className="bg-emerald-500/10 text-emerald-500 border-none text-[7px] font-black px-1.5 h-3.5">HIGHEST</Badge>
                                    )}
                                  </div>
                                  <p className="text-[8px] font-bold text-muted-foreground uppercase tracking-widest">
                                    {formatDistanceToNow(new Date(bid.created_at), { addSuffix: true })}
                                  </p>
                                </div>
                              </div>
                              <p className="font-black text-md text-primary tabular-nums tracking-tighter">
                                {formatAed(bid.amount, locale)}
                              </p>
                            </div>
                          ))
                        )}
                      </motion.div>
                    )}

                    {activeTab === 'chat' && (
                      <motion.div 
                        key="chat"
                        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                        className="flex flex-col h-[400px]"
                      >
                        <div className="flex-1 overflow-y-auto space-y-4 mb-6 scrollbar-hide p-2">
                          {messages.map((msg) => (
                            <div key={msg.id} className={cn(
                              "flex flex-col max-w-[85%]",
                              msg.user_id === userId ? "ml-auto items-end" : "items-start"
                            )}>
                              <p className="text-[8px] font-black uppercase tracking-widest text-muted-foreground mb-1 px-1">
                                {msg.users?.full_name}
                              </p>
                              <div className={cn(
                                "p-4 rounded-2xl text-sm font-medium",
                                msg.user_id === userId ? "bg-primary text-white rounded-tr-none shadow-lg shadow-primary/20" : "bg-muted/50 text-foreground rounded-tl-none border border-border/50"
                              )}>
                                {msg.message}
                              </div>
                            </div>
                          ))}
                          <div ref={chatEndRef} />
                        </div>
                        <div className="flex gap-2 p-3 bg-muted/20 rounded-[1.5rem] border border-border/50 group focus-within:border-primary/50 transition-all">
                          <Input 
                            placeholder="Type a message..."
                            className="border-none bg-transparent shadow-none focus-visible:ring-0 text-sm font-bold"
                            value={newMessage}
                            onChange={(e) => setNewMessage(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                          />
                          <Button onClick={handleSendMessage} size="icon" className="rounded-xl bg-primary w-10 h-10 shadow-lg shadow-primary/20 shrink-0">
                            <Send className="w-4 h-4" />
                          </Button>
                        </div>
                      </motion.div>
                    )}

                    {activeTab === 'leaderboard' && (
                      <motion.div 
                        key="leaderboard"
                        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                        className="space-y-4 max-h-[400px] overflow-y-auto scrollbar-hide"
                      >
                        {leaderboard.map((entry: any, idx: number) => (
                          <div key={entry.id} className="flex items-center justify-between p-6 rounded-[2rem] bg-muted/10 border border-border/40">
                            <div className="flex items-center gap-6">
                              <span className={cn(
                                "text-2xl font-black tabular-nums tracking-tighter",
                                idx === 0 ? "text-primary" : "text-muted-foreground/30"
                              )}>
                                {(idx + 1).toString().padStart(2, '0')}
                              </span>
                              <div>
                                <p className="font-black text-sm">{entry.name}</p>
                                <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">
                                  {entry.count} Bids Total
                                </p>
                              </div>
                            </div>
                            <p className="font-black text-lg text-primary tabular-nums tracking-tighter">
                              {formatAed(entry.max, locale)}
                            </p>
                          </div>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
