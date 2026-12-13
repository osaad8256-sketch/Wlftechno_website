// app/[locale]/components/PromotionalBanners.tsx
"use client";
import Image from "next/image";

import { ArrowRight, Gift, Sparkles, Clock, CreditCard, Star, Loader2 } from "lucide-react";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { auctions } from "@/app/[locale]/types";
import { supabase } from "@/app/[locale]/supabase-client";
import { useTranslations, useLocale } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { useTranslate } from "@/hooks/useTranslate";

export function PromotionalBanners() {
  const locale = useLocale();
  const tc = useTranslations("common")
  const t = useTranslations("promotional")
  const [auctionsData, setAuctionsData] = useState<auctions[]>([]);
  const [auctionsloading, setAuctionsLoading] = useState(true);

  // Dynamic Translations for First Auction
  const { translatedText: auctionName } = useTranslate(auctionsData[0]?.name || "", locale);
  const { translatedText: auctionDesc } = useTranslate(auctionsData[0]?.description || "", locale);
  const fetchAuctions = async () => {
    try {
      setAuctionsLoading(true);
      const { data, error } = await supabase
        .from("auctions")
        .select("*")
        .eq("status", "active")
      if (error) {
        toast.error(tc("error"));
      };
      setAuctionsData(data as auctions[]);
    } catch (error) {
      toast.error(tc("error"));
    } finally {
      setAuctionsLoading(false);
    };
  };
  useEffect(() => {
    fetchAuctions();
  }, []);
  if (auctionsloading) {
    return (
      <div className="w-full h-screen flex items-center justify-center">
        <Loader2 className="w-15 h-15 animate-spin text-primary" />
      </div>
    );
  };
  return (
    <section className="py-24 container mx-auto px-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:h-[650px]">
        {/* Main Banner */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          whileInView={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6 }}
          viewport={{ once: true }}
          className="lg:col-span-8 relative rounded-[3rem] overflow-hidden group cursor-pointer shadow-2xl"
        >
          <Image
            className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110"
            src={auctionsData[0].image_url}
            alt={auctionsData[0].name}
            fill
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent p-8 md:p-16 flex flex-col justify-end">
            <div className="flex items-center gap-3 mb-6">
              {auctionsData[0].is_featured && (
                <Badge className="bg-primary text-white border-none px-4 py-1 uppercase text-[10px] font-black tracking-[0.2em]">
                  {t("featuredAuction")}
                </Badge>
              )}
              <div className="flex items-center gap-2 text-white/80 text-xs font-bold bg-white/10 backdrop-blur-md px-3 py-1 rounded-full border border-white/10">
                <Clock className="h-3 w-3" />
                {t("endsIn")}{" "}
                {Math.floor(
                  (new Date(auctionsData[0].end_time).getTime() - Date.now()) /
                  (1000 * 60 * 60)
                )}h{" "}
                {Math.floor(
                  ((new Date(auctionsData[0].end_time).getTime() - Date.now()) %
                    (1000 * 60 * 60)) /
                  (1000 * 60)
                )}m              </div>
            </div>

            <h3 className="text-white text-4xl md:text-6xl font-black mb-6 leading-tight max-w-2xl group-hover:text-primary transition-colors">
              {auctionName}
            </h3>

            <p className="text-white/70 text-lg md:text-xl max-w-lg mb-10 font-medium leading-relaxed">
              {auctionDesc}
            </p>
            <Button size="lg" className="w-fit h-14 px-10 rounded-2xl font-black text-sm uppercase tracking-widest shadow-xl shadow-primary/20 group-hover:shadow-primary/40 transition-all">
              {t("exploreAuction")}
              <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
            </Button>
          </div>
        </motion.div>

        {/* Side Banners */}
        <div className="lg:col-span-4 flex flex-col gap-8">
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            viewport={{ once: true }}
            className="flex-1 relative rounded-[2.5rem] overflow-hidden group cursor-pointer shadow-xl min-h-[250px]"
          >
            <Image
              className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110"
              src="https://qxzusbrlfmvxbcwxesqe.supabase.co/storage/v1/object/public/product_images_urls/1e17a6e9-abf5-4ac1-a689-968d1355f9cd.webp"
              alt={t("newArrivals")}
              fill
            />
            <div className="absolute inset-0 bg-gradient-to-tr from-primary/80 via-primary/20 to-transparent flex flex-col p-10 justify-end group-hover:from-primary transition-all duration-500">
              <div className="flex items-center gap-2 text-white/90 mb-2">
                <Sparkles className="h-4 w-4" />
                <span className="text-[10px] font-black uppercase tracking-[0.2em]">{t("justIn")}</span>
              </div>
              <h4 className="text-white text-3xl font-black mb-2">{t("newArrivals")}</h4>
              <p className="text-white/80 font-bold text-sm">{t("instantPurchase")}</p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            viewport={{ once: true }}
            className="relative rounded-[2rem]  overflow-hidden group cursor-pointer h-[280px]"
          >
            {/* Premium gradient background using your design system */}
            <div className="absolute inset-0 bg-gradient-to-br from-surface via-surface-container to-surface-container-high" />

            {/* Animated shine effect */}
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />

            {/* Decorative elements using your primary color */}
            <div className="absolute top-0 right-0 w-40 h-40 bg-primary/20 rounded-full blur-3xl" />
            <div className="absolute bottom-0 left-0 w-32 h-32 bg-primary/10 rounded-full blur-2xl" />

            {/* Pattern overlay */}
            <div className="absolute inset-0 opacity-[0.03]" style={{
              backgroundImage: `radial-gradient(circle at 2px 2px, white 1px, transparent 1px)`,
              backgroundSize: '20px 20px'
            }} />

            <Link href={'/gift-cards'} className="relative h-full flex flex-col rounded-2xl justify-between p-6">
              {/* Top section with icon */}
              <div className="flex justify-between items-start">
                <div className="relative">
                  <div className="absolute inset-0 bg-primary/20 blur-xl rounded-full" />
                  <div className="relative w-14 h-14 rounded-xl bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:-rotate-6 transition-all duration-300">
                    <Gift className="h-7 w-7 text-on-primary" />
                  </div>
                </div>
              </div>
              {/* Middle section - content */}
              <div className="space-y-3">
                <div>
                  <h4 className="text-on-surface text-3xl font-black tracking-tight">
                    {t("giftTitle.normal")}{" "}
                    <span className="text-primary">
                      {t("giftTitle.highlight")}
                    </span>
                  </h4>

                  <div className="h-0.5 w-12 bg-primary mt-2 group-hover:w-30 transition-all duration-300" />
                </div>

                <p className="text-on-surface-variant/60 text-sm font-medium leading-relaxed">
                  {t.rich("giftDescription", {
                    highlight: (chunks) => (
                      <span className="text-on-surface/80">{chunks}</span>
                    )
                  })}
                </p>
              </div>
              {/* Bottom section - CTA */}
              <div className="flex items-center justify-between pt-2">
                <div className="flex items-center gap-1.5 text-on-surface-variant/40 text-[10px] font-medium">
                </div>
                <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wide group-hover:gap-3 transition-all">
                  <span>{t("buyNow")}</span>
                  <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </Link>
          </motion.div>
        </div>
      </div>
    </section>
  );
}