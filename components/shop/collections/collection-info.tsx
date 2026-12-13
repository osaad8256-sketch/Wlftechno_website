"use client";

import { Info, Package, Truck } from "lucide-react";
import { Translate } from "@/components/Translate";
import { cn } from "@/lib/utils";
import { Collection } from "@/app/[locale]/types";
import { formatAed } from "@/lib/pricing";
import { useState } from "react";
import { motion } from "framer-motion";

interface CollectionInfoProps {
    collection: Collection;
    t: any;
    locale: string;
}

export function CollectionInfo({
    collection,
    t,
    locale
}: CollectionInfoProps) {
    const [isMore, setIsMore] = useState(false);

    return (
        <div className="space-y-6">
            <div className="space-y-2">
                <h1 className="text-4xl md:text-5xl font-headline font-black tracking-tighter text-primary leading-tight">
                    <Translate text={collection.name} />
                </h1>
            </div>

            {/* Pricing Section */}
            <div className="flex items-baseline gap-4">
                <span className="text-3xl lg:text-5xl font-headline font-black tracking-tighter text-primary">
                    {formatAed(collection.price, locale)}
                </span>
            </div>

            {/* Description Section */}
            <div className="space-y-4 py-8 border-y border-border/40">
                <div className="flex items-center gap-2 text-primary">
                    <Info className="w-4 h-4" />
                    <span className="text-[10px] font-black uppercase tracking-[0.2em]">{t("description")}</span>
                </div>
                <div className="text-sm text-muted-foreground leading-relaxed">
                    <Translate text={isMore ? (collection.description || "") : (collection.description?.slice(0, 150) || "")} />
                    {collection.description && collection.description.length > 150 && (
                        <button 
                            className="text-primary underline font-bold cursor-pointer ml-1" 
                            onClick={() => setIsMore(!isMore)}
                        >
                            {isMore ? t("less") : t("more")}
                        </button>
                    )}
                </div>
            </div>

            {/* Delivery & Stock Info */}
            <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl border border-secondary flex lg:items-center gap-4 flex-col lg:flex-row">
                    <div className="w-10 h-10 rounded-xl bg-background flex items-center justify-center text-primary shadow-sm">
                        <Package className="w-5 h-5" />
                    </div>
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-0.5">{t("stock")}</p>
                        <p className={cn(
                            "text-sm font-black uppercase tracking-widest",
                            collection.stock > 0 ? "text-primary" : "text-red-500"
                        )}>
                            {collection.stock > 0 ? `${collection.stock} ${t("available")}` : t("outOfStock")}
                        </p>
                    </div>
                </div>
                <div className="p-4 rounded-2xl border border-secondary flex lg:items-center gap-4 flex-col lg:flex-row">
                    <div className="w-10 h-10 rounded-xl bg-background flex items-center justify-center text-primary shadow-sm">
                        <Truck className="w-5 h-5" />
                    </div>
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-0.5">{t("shipping") || "Shipping"}</p>
                        <p className="text-sm font-black uppercase tracking-widest text-primary">
                            {t("fastDelivery") || "Fast Delivery"}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};