"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Translate } from "@/components/Translate";
import { Collection } from "@/app/[locale]/types";
import { formatAed } from "@/lib/pricing";
import { useLocale, useTranslations } from "next-intl";
import { motion } from "framer-motion";

interface CollectionCardProps {
    collection: Collection;
}

export function CollectionCard({ collection }: CollectionCardProps) {
    const locale = useLocale();
    const t = useTranslations("collections");

    const mainImage = collection.banner_images?.find(img => img.isMain)?.url 
        || collection.banner_images?.[0]?.url 
        || "";

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="group relative bg-card rounded-[2rem] overflow-hidden border border-border/40 hover:border-primary/20 transition-all duration-500 hover:shadow-2xl"
        >
            <Link href={`/${locale}/collections/${collection.id}`} className="block">
                <div className="relative aspect-[4/5] overflow-hidden">
                    <Image
                        src={mainImage}
                        alt={collection.name}
                        fill
                        className="object-cover transition-transform duration-700 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-60 group-hover:opacity-80 transition-opacity" />
                    
                    <div className="absolute bottom-6 left-6 right-6 text-white">
                        <h3 className="text-2xl font-black tracking-tight mb-2">
                            <Translate text={collection.name} />
                        </h3>
                        <div className="flex items-center justify-between">
                            <span className="text-xl font-black text-primary">
                                {formatAed(collection.price, locale)}
                            </span>
                            <div className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-all">
                                <ArrowRight className="w-5 h-5" />
                            </div>
                        </div>
                    </div>
                </div>
            </Link>
        </motion.div>
    );
}
