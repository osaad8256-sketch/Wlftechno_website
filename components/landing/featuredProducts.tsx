"use client";

import {
  Loader2,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { Button } from "../ui/button";

import { useEffect, useState } from "react";

import { supabase } from "@/app/[locale]/supabase-client";

import { toast } from "sonner";

import { Product } from "@/app/[locale]/types";

import { motion } from "framer-motion";

import { ProductCard } from "../product-card";

import { Link } from "@/i18n/navigation";

import { useTranslations } from "next-intl";

import useEmblaCarousel from "embla-carousel-react";

import Autoplay from "embla-carousel-autoplay";

import { cn } from "@/lib/utils";

export function FeaturedProducts() {
  const t = useTranslations("featuredProducts");

  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  // CAROUSEL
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
        delay: 4000,
        stopOnInteraction: true,
        stopOnMouseEnter: true,
      }),
    ]
  );

  // BUTTON STATES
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
  const fetchProducts = async () => {
    try {
      setLoadingProducts(true);

      const { data, error } = await supabase
        .from("products")
        .select(`
          *,
          product_colors(
            code,
            url_images
          ),
          categories(
            name
          ),
          subcategories(
            name
          )
        `)
        .eq("status", "active")
        .is("is_featured", true)


      if (error) {
        toast.error(t("error"));
      }

      setProducts(data as Product[]);
    } catch (error) {
      toast.error(t("error"));
    } finally {
      setLoadingProducts(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  if (loadingProducts) {
    return (
      <div className="w-full h-[500px] flex items-center justify-center">
        <Loader2 className="w-12 h-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <section className="py-24 overflow-hidden bg-background">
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
            <h2 className="text-4xl md:text-7xl font-black tracking-tighter mb-6 leading-[0.9]">
              {t("title")}
            </h2>

            <p className="text-xl text-muted-foreground font-medium">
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
              {products.map((product) => (
                <div
                  key={product.id}
                  className="
                    min-w-0
                    flex-[0_0_80%]
                    sm:flex-[0_0_45%]
                    md:flex-[0_0_30%]
                    lg:flex-[0_0_22%]
                  "
                >
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9 }}
                    whileInView={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.5 }}
                    viewport={{ once: true }}
                    className="h-full"
                  >
                    <ProductCard product={product} />
                  </motion.div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* FOOTER */}
        <motion.div
          className="flex justify-center mt-20"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          viewport={{ once: true }}
        >
          <Link
            href="/featured"
            className="w-full sm:w-auto"
          >
            <Button
              variant="outline"
              className="
                w-full
                sm:w-auto
                h-16
                px-10
                rounded-2xl
                border-2
                font-black
                text-xs
                uppercase
                tracking-[0.2em]
                transition-all
                duration-300
                hover:bg-foreground
                hover:text-background
                shadow-xl
              "
            >
              {t("viewAll")}
              <ArrowRight className="ml-3 h-5 w-5 transition-transform group-hover:translate-x-1" />
            </Button>
          </Link>
        </motion.div>
      </div>
    </section>
  );
}