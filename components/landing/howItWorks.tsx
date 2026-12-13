"use client";

import { Search, Gavel, CreditCard, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

export function HowItWorks() {
  const t = useTranslations("howItWorks");
  const steps = [
    {
      icon: Search,
      title: t("steps.choose.title"),
      description: t("steps.choose.description"),
      color: "bg-blue-500/10 text-blue-600 border-blue-200/50",
      glow: "group-hover:bg-blue-500/20",
    },
    {
      icon: Gavel,
      title: t("steps.bid.title"),
      description: t("steps.bid.description"),
      color: "bg-primary/10 text-primary border-primary/20",
      glow: "group-hover:bg-primary/20",
    },
    {
      icon: CreditCard,
      title: t("steps.pay.title"),
      description: t("steps.pay.description"),
      color: "bg-emerald-500/10 text-emerald-600 border-emerald-200/50",
      glow: "group-hover:bg-emerald-500/20",
    },
  ];

  const containerVariants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: 0.2,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 40, scale: 0.9 },
    visible: { 
      opacity: 1, 
      y: 0, 
      scale: 1,
      transition: { duration: 0.6 }
    },
  };

  return (
    <section className="py-32 relative overflow-hidden bg-background">
      {/* Background Decorative Elements */}
      <div className="absolute top-1/2 left-0 w-[600px] h-[600px] bg-primary/5 rounded-full blur-[120px] -translate-y-1/2 -translate-x-1/2" />
      <div className="absolute top-1/2 right-0 w-[600px] h-[600px] bg-blue-500/5 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/2" />

      <div className="container mx-auto px-4 relative ">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="text-center max-w-3xl mx-auto mb-32"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-[10px] font-black uppercase tracking-[0.2em] mb-6">
            <ArrowRight className="h-3 w-3" />
            Simple Process
          </div>
          <h2 className="text-4xl md:text-7xl font-black tracking-tighter mb-8 leading-[0.9]">
            {t("title")}
          </h2>
          <p className="text-xl text-muted-foreground font-medium leading-relaxed max-w-2xl mx-auto">
            {t("description")}
          </p>
        </motion.div>

        {/* Steps */}
        <motion.div 
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="grid grid-cols-1 md:grid-cols-3 gap-12 lg:gap-24 relative"
        >
          {/* Connecting Lines (Desktop) */}
          <div className="hidden md:block absolute top-14 left-[20%] right-[20%] h-[2px] bg-gradient-to-r from-transparent via-border/50 to-transparent" />

          {steps.map((step, index) => (
            <motion.div
              key={index}
              variants={itemVariants}
              whileHover={{ y: -10 }}
              className="group flex flex-col items-center text-center relative"
            >
              {/* Step Number Badge */}
              <div className="absolute -top-4 -right-4 w-10 h-10 rounded-full bg-background border border-border shadow-xl flex items-center justify-center font-black text-xs z-20 group-hover:bg-primary group-hover:text-white group-hover:border-primary transition-all duration-300">
                0{index + 1}
              </div>

              {/* Icon Container */}
              <div
                className={cn(
                  "w-32 h-32 rounded-[2.5rem] flex items-center justify-center mb-10 relative border transition-all duration-500 shadow-2xl backdrop-blur-xl group-hover:rotate-6 group-hover:scale-110",
                  step.color
                )}
              >
                {/* Inner Glow */}
                <div className={cn(
                  "absolute inset-0 rounded-[2.5rem] opacity-0 group-hover:opacity-100 transition-opacity duration-500 blur-xl",
                  step.glow
                )} />
                <step.icon className="h-12 w-12 relative z-10 transition-transform duration-500 group-hover:scale-110" />
              </div>

              {/* Title */}
              <h4 className="text-3xl font-black mb-4 tracking-tight group-hover:text-primary transition-colors duration-300">
                {step.title}
              </h4>

              {/* Description */}
              <p className="text-lg text-muted-foreground leading-relaxed font-medium max-w-[280px]">
                {step.description}
              </p>

              {/* Mobile Arrow */}
              {index < steps.length - 1 && (
                <div className="md:hidden mt-12 text-primary/20">
                  <motion.div
                    animate={{ y: [0, 10, 0] }}
                    transition={{ repeat: Infinity, duration: 2 }}
                  >
                    <ArrowRight className="h-10 w-10 rotate-90" />
                  </motion.div>
                </div>
              )}
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}