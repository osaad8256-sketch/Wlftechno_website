// app/[locale]/components/TrustBadges.tsx
"use client";
import { ShieldCheck, Gavel, CalendarDays, BadgeCheck, Zap } from "lucide-react";
import { motion } from "framer-motion";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

export function TrustBadges() {
  const t = useTranslations("trust")
  const badges = [
    { icon: ShieldCheck, label: t("payment"), color: "text-blue-500" },
    { icon: Gavel, label: t("auctions"), color: "text-primary" },
    { icon: CalendarDays, label: t("installment"), color: "text-emerald-500" },
    { icon: BadgeCheck, label: t("products"), color: "text-orange-500" },
    { icon: Zap, label: t("checkout"), color: "text-purple-500" },
  ];

  return (
    <section className="py-10 border-y border-border/40 bg-background/50 backdrop-blur-sm relative overflow-hidden">
      {/* Subtle background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-gradient-to-r from-transparent via-primary/5 to-transparent pointer-events-none" />
      
      <div className="container mx-auto px-4 relative">
        <div className="flex flex-wrap justify-center items-center gap-8 md:gap-16">
          {badges.map((badge, index) => (
            <motion.div
              key={badge.label}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1, duration: 0.5, ease: "easeOut" }}
              viewport={{ once: true }}
              whileHover={{ scale: 1.05, y: -2 }}
              className="flex items-center gap-3 group cursor-default"
            >
              <div className={cn(
                "p-2.5 rounded-2xl bg-muted/50 border border-border/50 transition-all duration-300 group-hover:bg-white group-hover:shadow-lg group-hover:border-primary/20 shadow-inner",
                badge.color
              )}>
                <badge.icon className="h-5 w-5 transition-transform duration-300 group-hover:rotate-12" />
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-black uppercase tracking-[0.2em] text-foreground/80 group-hover:text-primary transition-colors duration-300 whitespace-nowrap">
                  {badge.label}
                </span>
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest opacity-60">Verified Service</span>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}