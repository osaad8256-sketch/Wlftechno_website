// app/[locale]/components/LiveAuctions.tsx
"use client";

import {
  Timer,
  Gavel,
  TrendingUp,
  Users,
  Loader2,
  AlertCircle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { motion } from "framer-motion";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { useTranslations, useLocale } from "next-intl";
import { useEffect, useState } from "react";
import { auctions } from "@/app/[locale]/types";
import { supabase } from "@/app/[locale]/supabase-client";
import { toast } from "sonner";
import { useTranslate } from "@/hooks/useTranslate";

import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";

function CountdownTimer({
  endTime,
  t,
}: {
  endTime: string;
  t: any;
}) {
  const [timeLeft, setTimeLeft] = useState<{
    hours: number;
    minutes: number;
    seconds: number;
    isEnded: boolean;
    isUrgent: boolean;
  }>({
    hours: 0,
    minutes: 0,
    seconds: 0,
    isEnded: false,
    isUrgent: false,
  });

  useEffect(() => {
    const calculateTime = () => {
      const end = new Date(endTime).getTime();
      const now = Date.now();
      const difference = end - now;

      if (difference <= 0) {
        return {
          hours: 0,
          minutes: 0,
          seconds: 0,
          isEnded: true,
          isUrgent: false,
        };
      }

      const hours = Math.floor(difference / (1000 * 60 * 60));

      const minutes = Math.floor(
        (difference % (1000 * 60 * 60)) / (1000 * 60)
      );

      const seconds = Math.floor(
        (difference % (1000 * 60)) / 1000
      );

      const isUrgent = difference < 1000 * 60 * 60;

      return {
        hours,
        minutes,
        seconds,
        isEnded: false,
        isUrgent,
      };
    };

    const timer = setInterval(() => {
      setTimeLeft(calculateTime());
    }, 1000);

    setTimeLeft(calculateTime());

    return () => clearInterval(timer);
  }, [endTime]);

  if (timeLeft.isEnded) {
    return (
      <Badge
        variant="destructive"
        className="flex items-center gap-1 px-2 py-1 text-[10px]"
      >
        <AlertCircle className="w-3 h-3" />
        {t("auctionEnded")}
      </Badge>
    );
  }

  return (
    <div
      className={cn(
        "flex items-center gap-1.5 px-2 py-1 rounded-xl border backdrop-blur-md transition-all duration-300",
        timeLeft.isUrgent
          ? "bg-red-500 text-white border-red-400"
          : "bg-black/70 text-white border-white/10"
      )}
    >
      <Timer className="w-3 h-3" />

      <div className="flex items-center font-mono text-xs font-bold">
        <span>{String(timeLeft.hours).padStart(2, "0")}</span>
        <span className="mx-0.5">:</span>
        <span>{String(timeLeft.minutes).padStart(2, "0")}</span>
        <span className="mx-0.5">:</span>
        <span>{String(timeLeft.seconds).padStart(2, "0")}</span>
      </div>
    </div>
  );
}

function AuctionCard({
  auction,
  index,
  t,
}: {
  auction: auctions;
  index: number;
  t: any;
}) {
  const locale = useLocale();

  const { translatedText: auctionName } = useTranslate(
    auction.name,
    locale
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1, duration: 0.5, ease: "easeOut" }}
      viewport={{ once: true }}
      whileHover={{ y: -8 }}
      className="
      group
      overflow-hidden
      rounded-[2rem]
      border
      border-border/50
      shadow-sm
      transition-all
      duration-500
      hover:shadow-[0_20px_40px_rgba(0,0,0,0.1)]
      hover:border-primary/30
      max-w-[280px] sm:max-w-full mx-auto
      relative
    "
    >
      {/* IMAGE SECTION */}
      <div className="relative h-40 sm:h-52 overflow-hidden">
        <Image
          src={auction.image_url}
          alt={auction.name}
          fill
          className="object-cover transition-transform duration-700 group-hover:scale-110"
        />

        {/* Overlay Gradient */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-60 group-hover:opacity-80 transition-opacity duration-500" />

        {/* Badges */}
        <div className="absolute top-3 right-3 z-10">
          <CountdownTimer endTime={auction.end_time} t={t} />
        </div>

        <div className="absolute top-3 left-3 z-10">
          <Badge className="bg-primary text-white border-none text-[10px] px-3 py-1 rounded-full backdrop-blur-md shadow-lg flex items-center gap-1.5 font-black uppercase tracking-wider animate-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
            {t("liveNow")}
          </Badge>
        </div>
      </div>

      {/* CONTENT SECTION */}
      <div className="p-5 sm:p-6 relative">
        <h3 className="text-base sm:text-xl font-black line-clamp-1 mb-4 text-foreground group-hover:text-primary transition-colors duration-300">
          {auctionName}
        </h3>

        {/* STATS GRID */}
        <div className="grid grid-cols-2 gap-3 mb-5">
          <div className="rounded-2xl border border-border/50 bg-background/50 p-3 sm:p-4 transition-colors group-hover:bg-primary/5">
            <div className="flex items-center gap-1.5 mb-1 text-muted-foreground">
              <TrendingUp className="w-3 h-3 text-primary" />
              <span className="text-[10px] uppercase tracking-widest font-black">
                {t("startPrice")}
              </span>
            </div>

            <div className="flex items-baseline gap-1">
              <span className="text-[10px] font-black text-primary">AED</span>
              <span className="font-black text-lg sm:text-xl tracking-tight">
                {auction.start_price.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-border/50 bg-background/50 p-3 sm:p-4 transition-colors group-hover:bg-primary/5">
            <div className="flex items-center gap-1.5 mb-1 text-muted-foreground">
              <Users className="w-3 h-3 text-primary" />
              <span className="text-[10px] uppercase tracking-widest font-black">
                {t("totalBids")}
              </span>
            </div>

            <div className="flex items-baseline gap-1">
              <span className="font-black text-lg sm:text-xl tracking-tight">
                {auction.total_bids || 0}
              </span>
              <span className="text-[10px] text-muted-foreground font-black uppercase">
                {t("bids")}
              </span>
            </div>
          </div>
        </div>

        {/* ACTION BUTTON */}
        <Button className="w-full rounded-2xl h-11 sm:h-14 text-xs sm:text-sm font-black uppercase tracking-widest shadow-lg shadow-primary/20 transition-all hover:scale-[1.02] active:scale-[0.98] group/btn">
          <Gavel className="w-4 h-4 mr-2 group-hover/btn:rotate-12 transition-transform" />
          {t("placeBid")}
        </Button>
      </div>
    </motion.div>
  );
}

export function LiveAuctions() {
  const tc = useTranslations("common");
  const t = useTranslations("liveAuctions");

  const [auctionsData, setAuctionsData] = useState<auctions[]>([]);
  const [auctionsloading, setAuctionsLoading] = useState(true);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  // EMBLA
  const [emblaRef, emblaApi] = useEmblaCarousel(
    {
      loop: false,
      align: "start",
      dragFree: false,
      skipSnaps: false,
      containScroll: "trimSnaps",
    },
    [
      Autoplay({
        delay: 5000,
        stopOnInteraction: true,
        stopOnMouseEnter: true,
      }),
    ]
  );

  // UPDATE BUTTONS
  useEffect(() => {
    if (!emblaApi) return;

    const updateButtons = () => {
      setCanScrollPrev(emblaApi.canScrollPrev());
      setCanScrollNext(emblaApi.canScrollNext());
    };

    updateButtons();

    emblaApi.on("select", updateButtons);
    emblaApi.on("reInit", updateButtons);

    return () => {
      emblaApi.off("select", updateButtons);
    };
  }, [emblaApi]);

  // FETCH
  const fetchAuctions = async () => {
    try {
      setAuctionsLoading(true);

      const { data, error } = await supabase
        .from("auctions")
        .select("*")
        .eq("status", "active")
        .limit(10);

      if (error) {
        toast.error(tc("error"));
      }

      setAuctionsData(data as auctions[]);
    } catch (error) {
      toast.error(tc("error"));
    } finally {
      setAuctionsLoading(false);
    }
  };

  useEffect(() => {
    fetchAuctions();
  }, []);

  if (auctionsloading) {
    return (
      <div className="w-full h-[500px] flex items-center justify-center">
        <Loader2 className="w-12 h-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <section className="relative py-24 overflow-hidden">
      {/* Background Decorative Elements */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary/5 rounded-full blur-[120px] -z-10 -translate-y-1/2 translate-x-1/2" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-blue-500/5 rounded-full blur-[120px] -z-10 translate-y-1/2 -translate-x-1/2" />

      <div className="container mx-auto px-4">
        {/* HEADER */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          viewport={{ once: true }}
          className="flex flex-col md:flex-row items-center md:items-end justify-between mb-16 gap-8 text-center md:text-left"
        >
          <div className="max-w-2xl">
            <h2 className="text-4xl md:text-7xl font-black mb-6 tracking-tight leading-[0.9]">
              {t("title.normal")}{" "}
              <span className="text-primary">
                {t("title.highlight")}
              </span>
            </h2>

            <p className="text-lg text-muted-foreground font-medium">
              {t("description")}
            </p>
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => emblaApi?.scrollPrev()}
              disabled={!canScrollPrev}
              className={cn(
                "h-14 w-14 rounded-2xl border bg-background/50 backdrop-blur-xl",
                "flex items-center justify-center transition-all duration-300 shadow-xl",
                canScrollPrev
                  ? "opacity-100 hover:bg-primary hover:text-white hover:border-primary active:scale-90"
                  : "opacity-30 cursor-not-allowed grayscale pointer-events-none"
              )}
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button
              onClick={() => emblaApi?.scrollNext()}
              disabled={!canScrollNext}
              className={cn(
                "h-14 w-14 rounded-2xl border bg-background/50 backdrop-blur-xl",
                "flex items-center justify-center transition-all duration-300 shadow-xl",
                canScrollNext
                  ? "opacity-100 hover:bg-primary hover:text-white hover:border-primary active:scale-90"
                  : "opacity-30 cursor-not-allowed grayscale pointer-events-none"
              )}
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>
        </motion.div>

        {/* CAROUSEL */}
        <div className="relative">
          <div
            ref={emblaRef}
            className="overflow-hidden cursor-grab active:cursor-grabbing"
          >
            <div className="flex gap-6 py-4">
              {auctionsData.map((auction, index) => (
                <div
                  key={auction.id}
                  className="
                    min-w-0
                    flex-[0_0_85%]
                    sm:flex-[0_0_45%]
                    lg:flex-[0_0_30%]
                    xl:flex-[0_0_24%]
                  "
                >
                  <AuctionCard
                    auction={auction}
                    index={index}
                    t={t}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* FOOTER */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          viewport={{ once: true }}
          className="flex justify-center mt-16"
        >
          <Button
            variant="outline"
            className="group rounded-2xl h-14 px-10 font-black uppercase tracking-widest border-2 hover:bg-foreground hover:text-background transition-all"
          >
            {t("viewAll")}
            <ArrowRight className="ml-2 w-5 h-5 transition-transform group-hover:translate-x-1" />
          </Button>
        </motion.div>
      </div>
    </section>
  );
}