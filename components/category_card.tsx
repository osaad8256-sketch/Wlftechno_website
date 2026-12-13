// CategoryCard.tsx - enhanced version that handles both
import { Link } from "@/i18n/navigation";
import Image from "next/image";
import { motion } from "framer-motion";
import { category, SubCategory } from "@/app/[locale]/types";
import { ArrowRight, Store, Tag, FolderTree } from "lucide-react";
import { useTranslations } from "next-intl";
import { Translate } from "./Translate";

interface CategoryCardProps {
    category: category | null;
    index: number;
    subcategory?: SubCategory | null;
    type?: 'category' | 'subcategory';
}

export default function CategoryCard({ category, subcategory, index, type = 'category' }: CategoryCardProps) {
    const t = useTranslations("shop");
    const href =
        type === "category"
            ? `/shop/${category?.id}`
            : subcategory
                ? `/shop/${category?.id}/${subcategory.id}`
                : "#";
    const data = type === "category" ? category : subcategory ?? category;
    const isSubcategory = type === 'subcategory';
    const exploreText = isSubcategory ? t("exploreSubcategory") || 'Explore Subcategory' : t("exploreCategory") || 'Explore Category';
    const icon = isSubcategory ? <FolderTree className="w-3 h-3" /> : <Tag className="w-3 h-3" />;
    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: index * 0.05 }}
            whileHover={{ y: -8 }}
            className="group relative "
        >
            <Link href={href} className="block ">
                <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-muted/20 ">
                    {data?.image_url ? (
                        <Image
                            src={data?.image_url}
                            alt={data?.name}
                            fill
                            className="object-cover transition-transform duration-700 group-hover:scale-110"
                        />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5">
                            <Store className="w-16 h-16 text-primary/20" />
                        </div>
                    )}

                    {/* Overlay gradient */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-60 group-hover:opacity-80 transition-opacity" />

                    {/* data/Subdata name overlay */}
                    <div className="absolute bottom-0 left-0 right-0 p-6">
                        <h3 className="text-white text-2xl font-headline font-bold tracking-tight mb-2 group-hover:translate-x-1 transition-transform">
                            <Translate text={data?.name || ""} />
                        </h3>
                        <div className="flex items-center gap-2 text-white/80 text-xs">
                            {icon}
                            <span>{exploreText}</span>
                            <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
                        </div>
                    </div>
                </div>
            </Link>
        </motion.div>
    );
}