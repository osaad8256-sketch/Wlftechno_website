"use client";

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import {
  Gavel,
  Users,
  Clock,
  ArrowRight,
  Search,
  Bookmark,
  Loader2,
  X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { supabase } from "@/app/[locale]/supabase-client";
import { AuctionRoom } from "@/app/[locale]/types";
import { Link } from "@/i18n/navigation";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import Timer from "@/components/timer";
import { Separator } from "@/components/ui/separator";
import Image from "next/image";

const ITEMS_PER_PAGE = 9;

export default function AuctionRoomsPage() {
  const [rooms, setRooms] = useState<AuctionRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [activeCount, setActiveCount] = useState(0);
  const [totalBidders, setTotalBidders] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [isFiltering, setIsFiltering] = useState(false);

  // Fetch rooms with pagination and search from Supabase
  const fetchRooms = useCallback(async () => {
    try {
      setIsFiltering(true);
      setLoading(true);

      let query = supabase
        .from("auctions")
        .select("*", { count: "exact" })
        .eq("status", "active")
        .eq("is_active", true)
        .gt("end_time", new Date().toISOString())
      if (searchQuery) {
        query = query.or(`name.ilike.%${searchQuery}%,description.ilike.%${searchQuery}%`);
      }
      // Apply pagination
      const from = (currentPage - 1) * ITEMS_PER_PAGE;
      const to = from + ITEMS_PER_PAGE - 1;
      query = query.range(from, to).order("created_at", { ascending: false });

      const { data, error, count } = await query;

      if (error) throw error;

      const roomsData = data || [];
      setRooms(roomsData);
      setTotalCount(count || 0);

      // Calculate stats
      const activeRooms = roomsData.filter(r => r.status === 'active' && new Date(r.end_time) > new Date());
      setActiveCount(activeRooms.length);

      const totalBids = roomsData.reduce((sum, r) => sum + (r.total_bids || 0), 0);
      setTotalBidders(totalBids);

    } catch (err) {
      console.error("Error fetching auction rooms:", err);
      toast.error("Failed to load auction rooms");
    } finally {
      setLoading(false);
      setIsFiltering(false);
    }
  }, [searchQuery, currentPage]);

  useEffect(() => {
    setTimeout(() => {
      fetchRooms();
    }, 1000)
  }, []);
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const totalPages = Math.ceil(totalCount / ITEMS_PER_PAGE);
  const clearSearch = () => {
    setSearchQuery("");
    setCurrentPage(1);
  };


  const isEndingSoon = (endTime: string) => {
    const end = new Date(endTime);
    const now = new Date();
    const diffInHours = (end.getTime() - now.getTime()) / (1000 * 60 * 60);
    return diffInHours <= 24 && diffInHours > 0;
  };

  if (loading && rooms.length === 0) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="w-12 h-12 animate-spin text-primary mx-auto" />
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground animate-pulse">
            Loading auction rooms...
          </p>
        </div>
      </div>
    );
  };
  return (
    <div className="min-h-screen bg-background pt-32 pb-16">
      <div className="container mx-auto px-6 md:px-8 max-w-7xl">
        {/* Header Section */}
        <section className="mb-16 flex flex-col md:flex-row md:items-end justify-between gap-8">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 mb-4">
              <div className="h-px w-8 bg-primary/30" />
              <span className="text-[10px] md:text-xs uppercase tracking-[0.3em] text-primary font-black">
                Current Collections
              </span>
              <div className="h-px w-8 bg-primary/30" />
            </div>
            <h1 className="text-5xl md:text-6xl font-headline font-extrabold tracking-tight text-primary mb-6">
              Live <span className="bg-gradient-to-r from-primary to-amber-500 bg-clip-text ">Curations</span>
            </h1>
            <p className="text-lg text-muted-foreground leading-relaxed">
              A definitive auction of architectural remnants, structural components, and bespoke furniture pieces curated for the modern minimalist estate.
            </p>
          </div>
          <div className="flex gap-4">
            <div className="bg-surface-container-low px-6 py-4 rounded-xl flex flex-col items-center justify-center min-w-[120px] border border-border/30">
              <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1">Active</span>
              <span className="text-2xl font-black text-secondary">{activeCount}</span>
            </div>
            <div className="bg-surface-container-low px-6 py-4 rounded-xl flex flex-col items-center justify-center min-w-[120px] border border-border/30">
              <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1">Bidders</span>
              <span className="text-2xl font-black text-primary">{totalBidders}</span>
            </div>
          </div>
        </section>
        {/* Search Bar */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-6 mb-12">
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors z-10" />
            <Input
              placeholder="Search architectural masterworks..."
              className="w-full pl-10 pr-4 h-11 bg-secondary/20 focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:bg-background transition-all rounded-xl text-sm border-border/50"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                onClick={clearSearch}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Results count */}
          <div className="flex items-center gap-2">
            <div className="h-px w-8 bg-border" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              {isFiltering ? "Loading..." : `${totalCount} Auction Rooms`}
            </span>
            {isFiltering && <Loader2 className="h-3 w-3 animate-spin text-primary" />}
            <div className="h-px w-8 bg-border" />
          </div>
        </div>
        {loading ? (
          <div className="flex flex-col gap-3 items-center justify-center p-5">
            <Loader2 className="animate-spin w-10 h-10 text-primary" />
            <h2>Loading ...</h2>
          </div>
        ) : (
          rooms.length === 0 && !isFiltering ? (
            <div className="py-32 text-center rounded-3xl border border-dashed border-border/60 bg-muted/5">
              <Gavel className="w-16 h-16 text-muted-foreground/30 mx-auto mb-6" />
              <h3 className="text-2xl font-black mb-2">No Rooms Found</h3>
              <p className="text-muted-foreground">Try adjusting your search or check back later.</p>
              {searchQuery && (
                <Button onClick={clearSearch} variant="outline" className="mt-6">
                  Clear Search
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {rooms.map((room, index) => {
                  const endingSoon = isEndingSoon(room.end_time);
                  const isActive = room.status === 'active' && new Date(room.end_time) > new Date();
                  return (
                    <motion.article
                      key={room.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, delay: index * 0.05 }}
                      className="group rounded-2xl overflow-hidden flex flex-col relative border border-secondary hover:border-primary/30 transition-all duration-500 hover:shadow-xl"
                    >
                      <div className="relative aspect-[4/5]  overflow-hidden bg-muted/20">
                        {room.image_url ? (
                          <Image
                            fill
                            src={room.image_url}
                            alt={room.name}
                            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Gavel className="w-12 h-12 text-muted-foreground/30" />
                          </div>
                        )}

                        {/* Timer Overlay */}
                        <div className="absolute top-3 left-3">
                          <div className={cn(
                            "backdrop-blur-md px-2.5 py-1 rounded-lg flex items-center gap-1.5 shadow-sm",
                            endingSoon && isActive ? "bg-red-500" : "bg-black/60"
                          )}>
                            <span className={cn(
                              "w-1.5 h-1.5 rounded-full animate-pulse",
                              isActive ? "bg-white" : "bg-muted-foreground"
                            )} />
                            <span className={cn(
                              "text-[10px] font-bold tracking-tight",
                              endingSoon && isActive ? "text-white" : "text-white"
                            )}>
                              {isActive ? <Timer endTime={room.end_time} /> : "Ended"}
                            </span>
                          </div>
                        </div>

                        {/* Featured Badge */}
                        {room.is_featured && (
                          <div className="absolute top-3 right-3">
                            <Badge className=" text-white border-none text-[9px] font-bold uppercase tracking-wider px-2 py-0.5">
                              Featured
                            </Badge>
                          </div>
                        )}
                      </div>
                      {/* Content Section */}
                      <div className="p-6 flex flex-col flex-grow gap-2">
                        <div className="w-full flex justify-between items-center">
                          <h3 className="text-2xl font-headline font-bold text-foreground mb-2 group-hover:text-primary transition-colors line-clamp-1">
                            {room.name}
                          </h3>
                          <span className="text-xl font-extrabold text-primary">
                            AED {(room.start_price).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-sm  text-foreground mb-2 group-hover:text-primary transition-colors ">
                          {room?.description?.slice(0, 90) ?? ""}
                        </p>
                        <Separator />
                        {/* Bid Info Grid */}
                        <div className="grid grid-cols-2 gap-4 mb-8">
                          <div className="flex flex-col">
                            <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1">
                              Last bid
                            </span>
                            <span className="  text-black font-thin text-sm ">
                              {new Date(room.last_bid).toLocaleString()}
                            </span>
                          </div>
                          <div className="flex flex-col text-right">
                            <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1">
                              Bidders Count
                            </span>
                            <span className="text-xl font-bold text-foreground">
                              {room.total_bids || 0}
                            </span>
                          </div>
                        </div>
                        {/* Join Button */}
                        <Link href={`/auctions/${room.id}`}>
                          <Button
                            disabled={!isActive}
                            className={cn(
                              "w-full  rounded-xl font-headline font-bold text-sm tracking-wide shadow-lg transition-all p-6",
                              isActive
                                ? "bg-gradient-to-br from-primary to-primary/80 text-white hover:brightness-110"
                                : "bg-muted text-muted-foreground cursor-not-allowed"
                            )}
                          >
                            {isActive ? "Join Auction" : "Auction Ended"}
                            {isActive && <ArrowRight className="ml-2 h-4 w-4" />}
                          </Button>
                        </Link>
                      </div>
                    </motion.article>
                  );
                })}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="mt-12 flex justify-center">
                  <Pagination>
                    <PaginationContent>
                      <PaginationItem>
                        <PaginationPrevious
                          href="#"
                          onClick={(e) => {
                            e.preventDefault();
                            if (currentPage > 1) setCurrentPage(currentPage - 1);
                          }}
                          className={currentPage === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                        />
                      </PaginationItem>

                      {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                        let pageNum;
                        if (totalPages <= 5) {
                          pageNum = i + 1;
                        } else if (currentPage <= 3) {
                          pageNum = i + 1;
                        } else if (currentPage >= totalPages - 2) {
                          pageNum = totalPages - 4 + i;
                        } else {
                          pageNum = currentPage - 2 + i;
                        }

                        return (
                          <PaginationItem key={pageNum}>
                            <PaginationLink
                              href="#"
                              onClick={(e) => {
                                e.preventDefault();
                                setCurrentPage(pageNum);
                              }}
                              isActive={currentPage === pageNum}
                            >
                              {pageNum}
                            </PaginationLink>
                          </PaginationItem>
                        );
                      })}

                      {totalPages > 5 && currentPage < totalPages - 2 && (
                        <PaginationItem>
                          <PaginationEllipsis />
                        </PaginationItem>
                      )}

                      <PaginationItem>
                        <PaginationNext
                          href="#"
                          onClick={(e) => {
                            e.preventDefault();
                            if (currentPage < totalPages) setCurrentPage(currentPage + 1);
                          }}
                          className={currentPage === totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                        />
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                </div>
              )}
            </>
          )

        )}
        {/* Rooms Grid */}

      </div>
    </div>
  );
}