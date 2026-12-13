"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  Gavel,
  ShieldCheck,
  Award,
  History,
  ArrowRight,
  Clock,
  Users,
  Box
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { supabase } from "@/app/[locale]/supabase-client";
import { auctions } from "@/app/[locale]/types";
import { Link } from "@/i18n/navigation";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import Image from "next/image";
import { Separator } from "@/components/ui/separator";

export default function AuctionDetailsPage() {
  const params = useParams();
  const auctionId = params.id as string;

  const [auction, setAuction] = useState<auctions | null>(null);
  const [rooms, setRooms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRoom, setSelectedRoom] = useState<any | null>(null);
  const [bidAmount, setBidAmount] = useState<number>(0);
  const [bids, setBids] = useState<any[]>([]);
  const [isReadMore, setIsReadMore] = useState(false)
  const [userId, setUserId] = useState<string | null>(null);
  const [isBidding, setIsBidding] = useState(false);
  const [timeLeft, setTimeLeft] = useState({ hours: 0, minutes: 0, seconds: 0 });
  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUserId(user?.id || null);
    };
    getUser();
  }, []);

  // Fetch auction details and rooms
  useEffect(() => {
    fetchAuctionDetails();
  }, [auctionId]);

  // Fetch bids for selected room
  useEffect(() => {
    if (selectedRoom) {
      fetchBids();
    }
  }, [selectedRoom]);

  // Update timer every second
  useEffect(() => {
    if (!selectedRoom) return;

    const timer = setInterval(() => {
      const end = new Date(auction?.end_time ?? 0);
      const now = new Date();
      const diff = end.getTime() - now.getTime();
      if (diff <= 0) {
        clearInterval(timer);
        setTimeLeft({ hours: 0, minutes: 0, seconds: 0 });
      } else {
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (3600000)) / 60000);
        const seconds = Math.floor((diff % 60000) / 1000);
        setTimeLeft({ hours, minutes, seconds });
      };
    }, 1000);
    return () => clearInterval(timer);
  }, [selectedRoom]);
  const fetchAuctionDetails = async () => {
    try {
      setLoading(true);
      const { data: auctionData, error: auctionError } = await supabase
        .from("auctions")
        .select("*")
        .eq("id", auctionId)
        .single();
      if (auctionError) throw auctionError;
      setAuction(auctionData);

      const { data: roomsData, error: roomsError } = await supabase
        .from("auctions_rooms")
        .select("*")
        .eq("auction_id", auctionId);
      if (roomsError) throw roomsError;

      setRooms(roomsData || []);
      if (roomsData && roomsData.length > 0) {
        setSelectedRoom(roomsData[0]);
        setBidAmount(roomsData[0].current_price + roomsData[0].min_increment);
      }
    } catch (err) {
      console.error("Error fetching auction details:", err);
      toast.error("Failed to load auction details");
    } finally {
      setLoading(false);
    }
  };
  const fetchBids = async () => {
    const { data } = await supabase
      .from("auction_bids")
      .select(`
        *,
        auctions_rooms (*),
        users (
          *
        )
      `)
      .eq("auction_id", auctionId)
      .order("created_at", { ascending: false })
      .limit(10);

    setBids(data || []);
  };
  useEffect(() => {
    if (!auctionId) return;

    const channel = supabase
      .channel(`auction-${auctionId}-bids`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "auction_bids",
          filter: `auction_id=eq.${auctionId}`,
        },
        async (payload) => {
          const newBid = payload.new;

          // نجيب بيانات المستخدم كاملة
          const { data } = await supabase
            .from("auction_bids")
            .select(`
            *,
            auctions_rooms (*),
            users (*)
          `)
            .eq("id", newBid.id)
            .single();

          if (!data) return;

          setBids((prev) => {
            const exists = prev.some((b) => b.id === data.id);

            if (exists) return prev;

            return [data, ...prev].slice(0, 20);
          });

          setRooms((prev) =>
            prev.map((room) =>
              room.id === data.room_id
                ? {
                  ...room,
                  current_price: data.amount,
                }
                : room
            )
          );

          setSelectedRoom((prev: any) => {
            if (!prev) return prev;

            if (prev.id === data.room_id) {
              return {
                ...prev,
                current_price: data.amount,
              };
            }

            return prev;
          });

          // Toast
          toast.success(
            `${data.users?.username || "Someone"} placed AED ${data.amount.toLocaleString()}`
          );
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
      supabase.removeChannel(channel);
    };
  }, [auctionId]);

  const handleRoomSelect = (room: any) => {
    setSelectedRoom(room);
    setBidAmount(room.current_price + room.min_increment);
    setBids([]);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-6">
          <Gavel className="w-16 h-16 animate-bounce text-primary mx-auto" />
          <p className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground animate-pulse">Loading Collection...</p>
        </div>
      </div>
    );
  }

  if (!auction || !selectedRoom) return null;

  const isActive = selectedRoom.status === 'active' && new Date(selectedRoom.end_time) > new Date();

  return (
    <div className="min-h-screen bg-background pt-32 pb-16">
      <div className="container mx-auto px-4 md:px-8 max-w-7xl">
        {/* Top Countdown and Live Status */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-8 mb-12">
          <div className="flex items-center gap-12">
            <div className="space-y-2">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Auction Closes In</p>
              <div className="flex items-baseline gap-4">
                <div className="text-center">
                  <span className="text-4xl font-black tabular-nums tracking-tighter">{String(timeLeft.hours).padStart(2, '0')}</span>
                  <p className="text-[8px] uppercase font-bold opacity-40">Hours</p>
                </div>
                <span className="text-2xl font-black opacity-20">:</span>
                <div className="text-center">
                  <span className="text-4xl font-black tabular-nums tracking-tighter">{String(timeLeft.minutes).padStart(2, '0')}</span>
                  <p className="text-[8px] uppercase font-bold opacity-40">Minutes</p>
                </div>
                <span className="text-2xl font-black opacity-20">:</span>
                <div className="text-center">
                  <span className="text-4xl font-black tabular-nums tracking-tighter">{String(timeLeft.seconds).padStart(2, '0')}</span>
                  <p className="text-[8px] uppercase font-bold opacity-40">Seconds</p>
                </div>
              </div>
            </div>
          </div>

          {bids.length > 0 && (
            <div className="flex items-center gap-3 px-6 py-3 rounded-2xl bg-emerald-500/5 border border-emerald-500/10">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600">
                <strong className="text-primary">{bids[1]?.users?.username || "Someone"}</strong> is placing a bid recently...
              </p>
            </div>
          )}
        </div>
        {/* Room Selection Tabs */}


        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Left Column: Image and Description */}
          <div className="lg:col-span-7 space-y-15 flex flex-col gap-10">
            <div className="relative aspect-[4/3] rounded-[3rem] overflow-hidden border border-border/40 shadow-2xl group">
              <Image
                fill
                src={auction.image_url}
                alt={auction.name}
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-[3s] group-hover:scale-110"
              />
            </div>

            <div className="space-y-8">
              <div>
                <h1 className="text-4xl md:text-6xl font-black tracking-tighter text-primary mb-6">
                  {auction.name}
                </h1>
              </div>
              <div className="space-y-">
                <p className="text-lg text-muted-foreground leading-relaxed font-medium">
                  {isReadMore ? (
                    auction.description
                  ) : (
                    <>
                      {auction.description
                        ? auction.description.slice(0, 150)
                        : "A masterpiece of architectural design, carefully curated for discerning collectors."}
                      {auction.description?.length > 150 && "..."}
                    </>
                  )}
                </p>
                <Button
                  variant="link"
                  className="p-0 h-auto text-primary hover:underline"
                  onClick={() => setIsReadMore(!isReadMore)}
                >
                  Read more
                </Button>
              </div>
              <Separator className="border border-secondary" />
              {/* Live Bid History Tab Style */}
              <div className="pt-12  space-y-8 mt-">
                <div className="flex items-center gap-3">
                  <History className="w-5 h-5 text-primary" />
                  <h3 className="text-xl font-black tracking-tight">Live Bid History</h3>
                </div>
                <div className="space-y-6">
                  {bids.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <p className="text-sm">No bids placed yet</p>
                      <p className="text-[10px]">Be the first to bid!</p>
                    </div>
                  ) : (
                    bids.map((bid, idx) => (
                      <div key={bid.id} className="flex items-center justify-between group">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-full bg-muted/30 flex items-center justify-center font-black text-primary border border-secondary text-sm overflow-hidden relative">
                            {bid.users?.user_image_url ? (
                              <Image
                                fill
                                src={bid.users.user_image_url}
                                alt="user"
                                className="object-cover"
                              />
                            ) : (
                              bid.users?.username
                                ?.split(" ")
                                .map((n: string) => n[0])
                                .join("") || "U"
                            )}
                          </div>
                          <div>
                            <p className="font-bold text-sm">{bid.users?.username || 'Anonymous User'}</p>
                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                              time: {format(new Date(bid.created_at), 'HH:mm:ss')}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-thin text-sm">
                            Room {bid.auctions_rooms.name}
                          </p>
                          <p className={cn("font-black text-lg", idx === 0 ? "text-primary" : "text-foreground")}>
                            AED {bid.amount.toLocaleString()}
                          </p>
                          <p className={cn("text-[8px] font-black uppercase tracking-widest", idx === 0 ? "text-emerald-500" : "text-muted-foreground/40")}>
                            {idx === 0 ? "LEADING" : "OUTBID"}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
          {/* Right Column: Bidding Panel */}
          <div className="lg:col-span-5 space-y-6">
            <Card className="rounded-[2.5rem] sticky top-20 border-border/40 shadow-2xl bg-[#f0f1f8] overflow-hidden">
              <CardContent className="p-8 md:p-10 space-y-6">
                <CardTitle>Choose your room</CardTitle>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
                  {rooms.map((room) => (
                    <motion.div
                      key={room.id}
                      layoutId={room.id}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ duration: 0.25 }}
                      onClick={() => handleRoomSelect(room)}
                      className={cn(
                        "flex flex-col gap-3  rounded-2xl border-2 cursor-pointer transition-all",
                        "border-primary bg-primary/5 shadow-md"
                      )}
                    >
                      {/* Image with skeleton placeholder for instant paint */}
                      <div className="relative w-full rounded-xl overflow-hidden border border-border/40  transition-all duration-300 group">
                        {/* Image */}
                        <div className="relative w-full h-40">
                          <Image
                            src={room.image}
                            alt={room.name}
                            fill
                            className="object-cover group-hover:scale-105 transition-transform duration-500"
                            sizes="(max-width: 768px) 100vw, 33vw"
                          />
                          {/* Status */}
                          <div className="absolute top-2 left-2">
                            <Badge
                              className={cn(
                                "text-[10px] font-bold uppercase flex items-center gap-1 bg-white text-black border-border/30"
                              )}
                            >
                              <>
                                <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                                {String(timeLeft.hours).padStart(2, '0')}:
                                {String(timeLeft.minutes).padStart(2, '0')}:
                                {String(timeLeft.seconds).padStart(2, '0')}
                              </>
                            </Badge>
                          </div>
                        </div>
                        {/* Content */}
                        <div className="p-3 space-y-2 flex flex-col justify-center">
                          {/* Name */}
                          <p className="font-bold text-black text-sm truncate">{room.name}</p>
                          {/* Price */}
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-muted-foreground">Price</span>
                            <span className="text-lg font-black text-primary">
                              AED {room.current_price.toLocaleString()}
                            </span>
                          </div>
                          <Link className="w-full" href={`/auctions/${auction.id}/rooms/${room.id}`}>
                            <Button className="rounded-2xl w-full p-4">Join the room</Button>
                          </Link>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}