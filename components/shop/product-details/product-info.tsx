"use client";

import { Check, ChevronLeft, ChevronRight, Info, Package, RefreshCcw, Truck, CalendarDays, Sparkles } from "lucide-react";
import Image from "next/image";
import { Translate } from "@/components/Translate";
import { cn } from "@/lib/utils";
import { Product, ProductColor, Variant } from "@/app/[locale]/types";
import { formatAed } from "@/lib/pricing";
import { useRef, useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";

interface ProductInfoProps {
    product: Product;
    currentSelection: { name: string; supTitle: string | null };
    lineTotal: number;
    lineOriginal: number | null;
    hasDiscount: boolean;
    discountType: "fixed" | "percentage";
    discount: number;
    currentStock: number;
    productColors: ProductColor[];
    variants: Variant[];
    selectedColor: ProductColor | null;
    selectedVariant: Variant | null;
    onColorToggle: (color: ProductColor) => void;
    onVariantSelect: (variant: Variant) => void;
    onHoverColor: (color: ProductColor | null) => void;
    onHoverVariant: (variant: Variant | null) => void;
    onReset: () => void;
    installmentPlans: any[];
    onSelectPlan: (planId: string) => void;
    t: any;
    locale: string;
}

export function ProductInfo({
    product,
    currentSelection,
    lineTotal,
    lineOriginal,
    hasDiscount,
    discountType,
    discount,
    currentStock,
    productColors,
    variants,
    selectedColor,
    selectedVariant,
    onColorToggle,
    onVariantSelect,
    onHoverColor,
    onHoverVariant,
    onReset,
    installmentPlans,
    onSelectPlan,
    t,
    locale
}: ProductInfoProps) {
    console.log(product)
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(false);
    const [showFullName, setShowFullName] = useState(false);
    const [isMore, setIsMore] = useState(false);
    const checkScroll = useCallback(() => {
        const container = scrollContainerRef.current;
        if (container) {
            setCanScrollLeft(container.scrollLeft > 0);
            setCanScrollRight(
                container.scrollLeft < container.scrollWidth - container.clientWidth - 5
            );
        }
    }, []);

    useEffect(() => {
        checkScroll();
        window.addEventListener("resize", checkScroll);
        return () => window.removeEventListener("resize", checkScroll);
    }, [checkScroll, variants]);

    const scroll = (direction: "left" | "right") => {
        const container = scrollContainerRef.current;
        if (container) {
            const scrollAmount = container.clientWidth * 0.8;
            container.scrollBy({
                left: direction === "left" ? -scrollAmount : scrollAmount,
                behavior: "smooth",
            });
        }
    };

    return (
        <div className="space-y-6">
            <div className="space-y-2">
                <h1
                    className={cn(
                        "text-4xl md:text-5xl font-headline font-black tracking-tighter text-primary leading-tight",
                        !showFullName && "overflow-hidden text-ellipsis",
                    )}
                    style={
                        !showFullName
                            ? {
                                display: '-webkit-box',
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: 'vertical',
                            }
                            : undefined
                    }
                >
                    <Translate text={product.name} className="text-lg lg:text-3xl tracking-wide lg:tracking-normal" />
                </h1>
                {!showFullName && product.name.length > 80 && (
                    <button
                        type="button"
                        onClick={() => setShowFullName(true)}
                        className="text-sm font-bold uppercase underline cursor-pointer tracking-[0.3em] text-primary hover:text-primary/70"
                    >
                        {t("more")}
                    </button>
                )}
                <div className="flex items-center gap-3">
                    <div className="px-3 py-1 bg-primary/10 rounded-2xl border border-primary/20">
                        <span className="text-[10px] font-black uppercase lg:w-3/4 w-2/4  tracking-widest text-primary">
                            <Translate text={currentSelection.name}></Translate>
                        </span>
                    </div>
                    {currentSelection.supTitle && (
                        <div className="px-3 py-1  rounded-2xl  w-1/4 border border-border">
                            <span className="text-[10px]  font-bold uppercase tracking-widest text-black">
                                <Translate text={currentSelection.supTitle}></Translate>
                            </span>
                        </div>
                    )}
                </div>
            </div>

            {/* Pricing Section */}
            <div className="flex items-baseline gap-4 flex-col lg:flex-row">
                <span className="text-lg lg:text-4xl font-headline font-black tracking-tighter text-primary">
                    {formatAed(lineTotal, locale)}
                </span>
                <div className="flex gap-3 items-center">
                    {hasDiscount && lineOriginal && (
                        <span className="text-lg lg:text-4xl font-headline font-bold text-muted-foreground/40 line-through tracking-tighter">
                            {formatAed(lineOriginal, locale)}
                        </span>
                    )}
                    {hasDiscount && (
                        <div className="bg-red-500 text-white text-[10px] font-black px-2 py-1 rounded uppercase tracking-widest">
                            -{discount}{discountType === 'percentage' ? '%' : ' OFF'}
                        </div>
                    )}
                </div>

            </div>

            {/* Installments Section */}
            {installmentPlans && installmentPlans.length > 0 && (
                <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-5 rounded-[2rem] border border-primary/10 bg-primary/5 space-y-4"
                >
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-primary/70">
                            <CalendarDays className="w-4 h-4" />
                            <span className="text-[10px] font-black uppercase tracking-[0.2em]">{t("installmentOptions") || "Installment Plans"}</span>
                        </div>
                        <div className="flex items-center gap-1 text-[9px] font-bold text-primary uppercase tracking-widest">
                            <Sparkles className="w-3 h-3" />
                            {t("zeroInterest") || "0% Interest"}
                        </div>
                    </div>
                    
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {installmentPlans.map((plan) => (
                            <button 
                                key={plan.id}
                                onClick={() => onSelectPlan(plan.id)}
                                className="group flex flex-col items-center justify-center p-3 rounded-2xl border border-border/50 bg-background/50 hover:border-primary/30 hover:bg-background transition-all duration-300 shadow-sm hover:shadow-md active:scale-95"
                            >
                                <span className="text-[9px] font-black text-muted-foreground uppercase tracking-widest mb-1 group-hover:text-primary transition-colors">
                                    {plan.months} {t("months") || "Months"}
                                </span>
                                <div className="flex items-baseline gap-0.5">
                                    <span className="text-[11px] font-black text-primary">
                                        {formatAed(plan.monthly_payment, locale)}
                                    </span>
                                </div>
                            </button>
                        ))}
                    </div>
                </motion.div>
            )}

            {/* Selection Options */}
            <div className="space-y-8 py-8 border-y border-border/40">
                {/* Colors - Only one color allowed, mandatory */}
                {productColors.length > 0 && (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <label className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">
                                {t("selectColor")} <span className="text-red-500">*</span>
                            </label>
                            {selectedColor && (
                                <span className="text-[10px] font-bold text-primary uppercase tracking-widest">
                                    {selectedColor.name}
                                </span>
                            )}
                        </div>
                        <div className="flex flex-wrap gap-3">
                            {productColors.map((color) => (
                                <button
                                    key={color.id}
                                    onClick={() => onColorToggle(color)}
                                    onMouseEnter={() => onHoverColor(color)}
                                    onMouseLeave={() => onHoverColor(null)}
                                    className={cn(
                                        "w-10 h-10 rounded-full border-2 transition-all relative",
                                        selectedColor?.id === color.id ? "border-primary scale-110 shadow-md" : "border-transparent hover:border-primary/50"
                                    )}
                                    style={{ backgroundColor: color.code }}
                                    title={color.name}
                                >
                                    {selectedColor?.id === color.id && (
                                        <div className="absolute inset-0 flex items-center justify-center">
                                            <Check className={cn("h-4 w-4", color.code?.toLowerCase() === '#ffffff' ? 'text-black' : 'text-white')} />
                                        </div>
                                    )}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {/* Variants Carousel - Mandatory if exist */}
                {variants.length > 0 && (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <label className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">
                                {t("selectVariant")} <span className="text-red-500">*</span>
                            </label>
                            <div className="flex items-center gap-4">
                                <button
                                    onClick={onReset}
                                    className="text-[10px] font-bold text-primary hover:underline flex items-center gap-1 uppercase tracking-widest"
                                >
                                    <RefreshCcw className="w-3 h-3" /> {t("reset")}
                                </button>
                                <div className="flex items-center gap-1">
                                    <button
                                        onClick={() => scroll("left")}
                                        disabled={!canScrollLeft}
                                        className={cn(
                                            "w-6 h-6 rounded-full flex items-center justify-center border border-border transition-all",
                                            canScrollLeft ? "hover:border-primary hover:text-primary" : "opacity-30 cursor-not-allowed"
                                        )}
                                    >
                                        <ChevronLeft className="w-4 h-4" />
                                    </button>
                                    <button
                                        onClick={() => scroll("right")}
                                        disabled={!canScrollRight}
                                        className={cn(
                                            "w-6 h-6 rounded-full flex items-center justify-center border border-border transition-all",
                                            canScrollRight ? "hover:border-primary hover:text-primary" : "opacity-30 cursor-not-allowed"
                                        )}
                                    >
                                        <ChevronRight className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div
                            ref={scrollContainerRef}
                            onScroll={checkScroll}
                            className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-4 -mx-1 px-1 no-scrollbar"
                        >
                            {variants.map((variant) => (
                                <button
                                    key={variant.id}
                                    onClick={() => onVariantSelect(variant)}
                                    onMouseEnter={() => onHoverVariant(variant)}
                                    onMouseLeave={() => onHoverVariant(null)}
                                    className={cn(
                                        "flex-shrink-0 w-[180px] snap-start rounded-2xl border border-secondary  text-left transition-all relative group overflow-hidden",
                                        selectedVariant?.id === variant.id
                                            ? "border-primary bg-primary/5 ring-1 ring-primary/20 shadow-lg shadow-primary/5"
                                            : "border-border hover:border-primary/30 hover:bg-secondary/50"
                                    )}
                                >
                                    {/* Variant Image */}
                                    <div className="relative  w-full bg-secondary/20 overflow-hidden">
                                        {selectedVariant?.id === variant.id && (
                                            <div className="absolute top-2 right-2 z-10">
                                                <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center shadow-md">
                                                    <Check className="w-3 h-3 text-white" />
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    <div className="p-3 flex flex-col">
                                        <span className={cn(
                                            "text-[10px] font-black uppercase tracking-widest mb-0.5 truncate",
                                            selectedVariant?.id === variant.id ? "text-primary" : "text-muted-foreground"
                                        )}>
                                            <Translate text={variant.name}></Translate>
                                        </span>
                                        {variant.sup_title && (
                                            <span className="text-[9px] text-muted-foreground/60 font-bold uppercase tracking-tight truncate">
                                                <Translate text={variant.sup_title}></Translate>
                                            </span>
                                        )}
                                        <div className="mt-2 flex items-center justify-between">
                                            <span className="text-xs font-bold text-primary">
                                                {variant.price > 0 ? `+${formatAed(variant.price, locale)}` : t("included")}
                                            </span>
                                            {variant.stock !== null && variant.stock <= 5 && variant.stock > 0 && (
                                                <span className="text-[8px] font-black text-orange-500 uppercase tracking-tighter">
                                                    {t("only")} {variant.stock} {t("left")}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </div>
            {/* Description Preview */}
            <div className="space-y-3 pt-4">
                <div className="flex items-center gap-2 text-primary">
                    <Info className="w-4 h-4" />
                    <span className="text-[10px] font-black uppercase tracking-[0.2em]">{t("productDescription")}</span>
                </div>
                <p className="text-sm text-muted-foreground  leading-relaxed">
                    <Translate text={isMore ? product.description : product.short_description} />
                    <p className="text-primary underline font-bold cursor-pointer" onClick={() => setIsMore(!isMore)}>
                        {isMore ? t("less") : t("more")}
                    </p>
                </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl  border border-secondary flex lg:items-center gap-4 flex-col lg:flex-row">
                    <div className="w-10 h-10 rounded-xl bg-background flex items-center justify-center text-primary shadow-sm">
                        <Package className="w-5 h-5" />
                    </div>
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-0.5">{t("stock")}</p>
                        <p className={cn(
                            "text-sm font-black uppercase tracking-widest",
                            currentStock > 0 ? "text-primary" : "text-red-500"
                        )}>
                            {currentStock > 0 ? `${currentStock} ${t("available")}` : t("outOfStock")}
                        </p>
                    </div>
                </div>
                <div className="p-4 rounded-2xl  border border-secondary flex lg:items-center gap-4 flex-col lg:flex-row">
                    <div className="w-10 h-10 rounded-xl bg-background flex items-center justify-center text-primary shadow-sm">
                        <Truck className="w-5 h-5" />
                    </div>
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-0.5">{t("shipping")}</p>
                        <p className="text-sm font-black uppercase tracking-widest text-primary">
                            {t("fastDelivery")}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
