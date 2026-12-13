"use client";

import {
  Gavel,
  ArrowRight,
  Sparkles,
  User2,
} from "lucide-react";

import { Button } from "../ui/button";

import { motion } from "framer-motion";

import { Link } from "@/i18n/navigation";

import { useTranslations } from "next-intl";

export function CTASection() {
  const t = useTranslations("cta");

  return (
    <section className="py-14 container mx-auto px-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        whileInView={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        viewport={{ once: true }}
        className="
          relative
          overflow-hidden
          rounded-3xl
          bg-primary
          px-6
          py-10
          md:px-12
          md:py-14
          text-center
          text-white
          shadow-xl
          shadow-primary/10
        "
      >
        {/* BG */}
        <div className="absolute inset-0 bg-black/10" />

        <div className="absolute top-0 right-0 opacity-5 pointer-events-none">
          <Gavel className="w-44 h-44 md:w-60 md:h-60 rotate-12" />
        </div>

        <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-white/10 rounded-full blur-3xl" />

        <div className="absolute top-1/2 left-4 -translate-y-1/2 opacity-10 hidden lg:block">
          <Sparkles className="h-10 w-10 animate-pulse" />
        </div>

        {/* CONTENT */}
        <div className="relative z-10 max-w-2xl mx-auto">
          {/* BADGE */}
          <motion.span
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="
              inline-flex
              items-center
              gap-2
              rounded-full
              bg-white/10
              px-3
              py-1.5
              text-[10px]
              font-black
              uppercase
              tracking-[0.25em]
              backdrop-blur-sm
              mb-5
            "
          >
            {t("limited")}
          </motion.span>

          {/* TITLE */}
          <motion.h2
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="
              text-2xl
              sm:text-3xl
              md:text-5xl
              font-black
              leading-tight
              mb-5
            "
          >
            {t("title")}
          </motion.h2>

          {/* DESC */}
          <motion.p
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
            className="
              text-sm
              sm:text-base
              text-white/80
              mb-8
              max-w-xl
              mx-auto
            "
          >
            {t("description")}
          </motion.p>

          {/* BUTTONS */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45 }}
            className="
              flex
              flex-col
              sm:flex-row
              items-center
              justify-center
              gap-3
            "
          >
            <Link
              href={"/auctions"}
              className="w-full sm:w-auto"
            >
              <Button
                size="lg"
                className="
                  w-full
                  sm:w-auto
                  h-12
                  px-6
                  rounded-2xl
                  bg-white
                  text-primary
                  hover:bg-white/90
                  font-bold
                  text-sm
                "
              >
                {t("exploreAuctions")}

                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>

            <Link
              href={"/log-in"}
              className="w-full sm:w-auto"
            >
              <Button
                size="lg"
                variant="outline"
                className="
                  w-full
                  sm:w-auto
                  h-12
                  px-6
                  rounded-2xl
                  border-white/30
                  bg-transparent
                  hover:bg-white/10
                  text-white
                  font-bold
                  text-sm
                "
              >
                {t("createAccount")}

                <User2 className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </motion.div>
        </div>
      </motion.div>
      
    </section>
  );
}