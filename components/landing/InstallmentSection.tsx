// app/[locale]/components/InstallmentsSection.tsx
"use client"
import { Wallet, ShieldCheck, CheckCircle2, Zap, ArrowRight, Sparkles } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Badge } from "../ui/badge";
import { useTranslations } from "next-intl";
import { useState } from "react";

export function InstallmentsSection() {
  const t = useTranslations("installments");
  const [activePlan, setActivePlan] = useState(12);

  const plans = [
    { months: 12, amount: 100 },
    { months: 6, amount: 200 },
    { months: 3, amount: 400 },
  ];

  return (
    <section className="py-16 md:py-32 relative overflow-hidden">
      {/* Enhanced decorative background */}
      <div className="absolute top-0 left-0 w-full h-full opacity-[0.05] pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] border-[20px] border-primary rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] border-[30px] border-primary rounded-full blur-2xl" />
      </div>

      <div className="container mx-auto px-4 relative">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 md:gap-20 lg:gap-32 items-center">
          <motion.div
            initial={{ opacity: 0, x: -40 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            viewport={{ once: true }}
          >
            <div className="inline-flex items-center gap-2 px-4 md:px-5 py-2 rounded-full bg-primary/10 text-primary text-[10px] md:text-xs font-black uppercase tracking-widest mb-6 md:mb-8 shadow-sm">
              <Wallet className="h-3 w-3 md:h-4 md:w-4" />
              {t("title")}
            </div>
            <h2 className="text-3xl md:text-5xl lg:text-7xl font-black tracking-tighter mb-6 md:mb-10 leading-[1.1] md:leading-[0.9] text-foreground">
              {t("subtitle")}
            </h2>
            <p className="text-base md:text-xl text-muted-foreground mb-8 md:mb-12 leading-relaxed max-w-xl font-medium">
              {t("description")}
            </p>
            
            <div className="grid sm:grid-cols-2 gap-4 md:gap-6">
              {[
                { icon: Zap, title: t("instantApproval"), desc: t("instantApprovalDesc") },
                { icon: ShieldCheck, title: t("securePrivate"), desc: t("securePrivateDesc") }
              ].map((feature, i) => (
                <motion.div 
                  key={i}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 + i * 0.1 }}
                  viewport={{ once: true }}
                  className="flex items-start gap-4 p-5 md:p-7 rounded-2xl border border-border/50 shadow-sm transition-all hover:shadow-xl hover:border-primary/20 group"
                >
                  <div className="bg-primary/10 p-3 md:p-4 rounded-2xl text-primary group-hover:bg-primary group-hover:text-white transition-all duration-500 shadow-inner">
                    <feature.icon className="h-5 w-5 md:h-7 md:w-7" />
                  </div>
                  <div>
                    <h4 className="font-black text-base md:text-lg mb-1 md:mb-2 tracking-tight">{feature.title}</h4>
                    <p className="text-xs md:text-sm text-muted-foreground font-medium leading-snug">
                      {feature.desc}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, ease: "easeOut", delay: 0.2 }}
            viewport={{ once: true }}
            className="relative"
          >
            {/* Payment Calculator Card - Smaller and optimized */}
            <div className="rounded-2xl md:rounded-[2rem] p-6 md:p-10 lg:p-14 shadow-[0_20px_40px_rgba(0,0,0,0.08)] md:shadow-[0_30px_60px_rgba(0,0,0,0.1)] border border-border/50 relative overflow-hidden group">
              {/* Background gradient effect */}
              <div className="absolute top-0 right-0 w-40 h-40 md:w-64 md:h-64 bg-primary/5 rounded-full blur-3xl -z-10 group-hover:bg-primary/10 transition-colors duration-700" />
              
              <div className="flex justify-between items-center mb-6 md:mb-12">
                <div className="flex items-center gap-2 md:gap-3">
                  <Sparkles className="h-4 w-4 md:h-5 md:w-5 text-primary" />
                  <h3 className="text-xl md:text-2xl font-black tracking-tight">{t("paymentExample")}</h3>
                </div>
                <Badge variant="outline" className="px-3 md:px-4 py-1 font-black text-[8px] md:text-[10px] uppercase tracking-[0.15em] md:tracking-[0.2em] bg-primary/5 text-primary border-primary/20 rounded-full">
                  {t("downPayment")}
                </Badge>
              </div>
              
              <div className="space-y-6 md:space-y-12">
                <div className="relative group/total">
                  <div className="flex justify-between flex-col sm:flex-row gap-4 items-center p-5 md:p-8 rounded-xl md:rounded-[1.5rem] shadow-lg md:shadow-2xl transition-transform duration-500 group-hover/total:scale-[1.01] md:group-hover/total:scale-[1.02] bg-gradient-to-r from-primary/5 to-transparent">
                    <div className="flex flex-col items-center sm:items-center md:items-start gap-1 text-center sm:text-left">
                      <span className="text-primary font-black uppercase tracking-[0.2em] md:tracking-[0.3em] text-[8px] md:text-[10px] mb-1">
                        {t("totalPurchase")}
                      </span>
                      <span className="text-2xl md:text-4xl lg:text-5xl text-black font-black tracking-tighter">
                        AED 1,200
                      </span>
                    </div>
                    <div className="h-8 w-8 md:h-12 md:w-12 rounded-xl md:rounded-2xl bg-primary/10 flex items-center justify-center backdrop-blur-md">
                      <ArrowRight className="h-4 w-4 md:h-6 md:w-6 text-primary rotate-[-45deg]" />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 md:gap-5">
                  {plans.map((plan) => (
                    <button 
                      key={plan.months}
                      onClick={() => setActivePlan(plan.months)}
                      className={cn(
                        "p-4 md:p-6 lg:p-8 rounded-xl md:rounded-2xl lg:rounded-[2rem] flex flex-col items-center gap-2 md:gap-3 transition-all duration-500 relative overflow-hidden border",
                        activePlan === plan.months 
                          ? "bg-primary text-white border-primary shadow-[0_10px_20px_rgba(var(--primary),0.25)] md:shadow-[0_15px_30px_rgba(var(--primary),0.3)] scale-[1.02] md:scale-105 z-10" 
                          : "border-border/50 hover:border-primary/30 hover:bg-primary/5 text-foreground"
                      )}
                    >
                      <span className={cn(
                        "text-[9px] md:text-[11px] font-black uppercase tracking-[0.15em] md:tracking-[0.2em]",
                        activePlan === plan.months ? "text-white/70" : "text-muted-foreground"
                      )}>
                        {plan.months} {t("months")}
                      </span>
                      <div className="flex flex-col items-center">
                        <span className="text-[10px] md:text-xs font-bold opacity-60">AED</span>
                        <span className="text-lg md:text-xl lg:text-2xl font-black tracking-tight">{plan.amount}</span>
                      </div>
                      {activePlan === plan.months && (
                        <motion.div 
                          layoutId="active-bg"
                          className="absolute inset-0 bg-primary -z-10"
                        />
                      )}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 md:gap-3 justify-center opacity-50 text-[8px] md:text-xs font-black uppercase tracking-widest py-3 md:py-4 rounded-xl md:rounded-2xl border border-secondary">
                  <CheckCircle2 className="h-3 w-3 md:h-4 md:w-4 text-primary animate-bounce" />
                  {t("automatedDeductions")}
                </div>
              </div>
            </div>

            {/* Background blur decorative circles - smaller on mobile */}
            <div className="absolute -top-10 -right-10 w-40 h-40 md:w-64 md:h-64 bg-primary/20 rounded-full blur-[60px] md:blur-[100px] -z-10 animate-pulse" />
            <div className="absolute -bottom-10 -left-10 w-40 h-40 md:w-64 md:h-64 bg-blue-500/20 rounded-full blur-[60px] md:blur-[100px] -z-10 animate-pulse delay-700" />
          </motion.div>
        </div>
      </div>
    </section>
  );
}