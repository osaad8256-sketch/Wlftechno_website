// app/[locale]/components/WalletGiftCards.tsx
"use client";
import { Wallet, Gift, Send, Landmark, QrCode } from "lucide-react";
import { Button } from "../ui/button";
import { motion } from "framer-motion";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";

export function WalletGiftCards() {
  const t = useTranslations("wallet");
  return (
    <section className="py-24 relative overflow-hidden">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        viewport={{ once: true }}
        className="text-center mb-20"
      >
        <h1 className="text-5xl md:text-6xl font-black bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent mb-4">
          {t("title")}
        </h1>
        <p className="text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
          {t("description")}
        </p>
      </motion.div>
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
          {/* Digital Wallet Card */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="bg-foreground rounded-[3rem] p-10 md:p-12 text-white flex flex-col justify-between overflow-hidden relative group shadow-2xl min-h-[450px]"
          >
            {/* Background pattern */}
            <div className="absolute top-0 right-0 p-12 opacity-5 pointer-events-none">
              <Landmark className="h-64 w-64 rotate-12" />
            </div>
            <div className="absolute -right-20 -top-20 w-80 h-80 bg-primary/20 rounded-full blur-3xl group-hover:bg-primary/30 transition-all duration-700" />
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-12">
                <h3 className="text-2xl font-black flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-primary flex items-center justify-center">
                    <Wallet className="h-6 w-6 text-white" />
                  </div>
                  {t("digitalWallet")}
                </h3>
                <div className="flex gap-2">
                  <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center backdrop-blur-md border border-white/10 cursor-pointer hover:bg-white/20 transition-colors">
                    <QrCode className="h-5 w-5" />
                  </div>
                </div>
              </div>

              <div className="mb-10">
                <span className="text-[10px] opacity-60 uppercase tracking-[0.3em] font-black">
                  {t("balance")}
                </span>
                <div className="text-4xl lg:text-5xl md:text-7xl font-black mt-2 tracking-tighter flex items-start">
                  <span className="text-2xl mt-2 mr-1 opacity-50">{t("currency")}</span>
                  12,450.00
                </div>
              </div>
            </div>

            <div className="relative z-10 flex flex-col sm:flex-row gap-4 mt-auto">
              <Link href={"/wallet"} className="flex-1  p-4 h-14 bg-white text-foreground hover:bg-white/90 rounded-2xl font-black text-sm uppercase tracking-widest transition-all shadow-xl text-center flex items-center justify-center shadow-white/5">
                {t("addFunds")}
              </Link>
            </div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            viewport={{ once: true }}
            className="bg-card border border-border/50 rounded-[3rem] p-10 md:p-12 flex flex-col xl:flex-row gap-12 items-center shadow-xl relative overflow-hidden group "
          >
            <div className="absolute -bottom-20 right-20 w-64 h-64 bg-primary/5 rounded-full blur-3xl group-hover:bg-primary/10 transition-all" />
            <div className="absolute -right-20 -top-20 w-80 h-80 bg-primary/20 rounded-full blur-3xl group-hover:bg-primary/30 transition-all duration-700" />

            <div className="flex-shrink-0 relative w-56 h-72 bg-gradient-to-br from-primary to-[#584400] rounded-3xl shadow-2xl p-6 flex flex-col justify-between text-white transform -rotate-6 transition-transform group-hover:rotate-0 duration-500">
              <div className="flex items-center justify-between gap-1">
                <div className="text-xl font-black italic">WOLF TECH</div>
                <div className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center">
                  <Gift className="h-5 w-5" />
                </div>
              </div>
              <div className="text-5xl font-black tracking-tighter">{t("currency")}250</div>
              <div>
                <div className="text-[10px] tracking-[0.2em] font-black opacity-70 mb-1">
                  {t("premiumAccess")}
                </div>
                <div className="text-[8px] opacity-50 font-medium">{t("validWorldwide")}</div>
              </div>
            </div>

            <Link href={"/gift-cards"} className="flex-1 text-center xl:text-left">
              <h3 className="text-3xl text-white mb-4">{t("shareExcellence") } </h3>
              <p className="text-muted-foreground mb-10 font-medium leading-relaxed">
                {t("giftDescription")}
              </p>
              <div className="flex flex-col sm:flex-row gap-4">
                <Button className="h-14 px-8 rounded-2xl font-black text-2xs uppercase tracking-widest shadow-lg shadow-primary/20 cursor-pointer">
                  <Send className="mr-2 h-4 w-4" />
                  {t("sendGiftCard")}
                </Button>
                <Button variant="outline" className="h-14 px-8 rounded-2xl border-2 font-black bg-transparent text-primary hover:text-white text-xs uppercase tracking-widest cursor-pointer">
                  {t("redeemCode")}
                </Button>
              </div>
            </Link>
          </motion.div>
        </div>
      </div>
    </section>
  );
}