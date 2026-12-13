"use client";
import { Heart, Eye, Zap } from "lucide-react";
import { Button } from "./ui/button";
import Image from "next/image";
import { useState, useEffect } from "react";
import { Product } from "@/app/[locale]/types";
import { motion, AnimatePresence } from "framer-motion";
import { Badge } from "./ui/badge";
import { Link, useRouter } from "@/i18n/navigation";
import { useShopCart } from "@/context/shop-cart-context";
import { toast } from "sonner";
import { useTranslate } from "@/hooks/useTranslate";
import { useLocale, useTranslations } from "next-intl";
import { Translate } from "./Translate";

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const locale = useLocale();
  const router = useRouter()
  const t = useTranslations("shop");
  const [selectedImage, setSelectedImage] = useState<string>(product.main_image);
  const [showInstallments, setShowInstallments] = useState(false);
  const { toggleFavorite, isFavorite } = useShopCart();

  useEffect(() => {
    setSelectedImage(product.main_image);
  }, [product.main_image]);

  const { translatedText: productName } = useTranslate(product.name, locale);

  const discountedPrice =
    product.discount_type === "fixed"
      ? product.price - product.discount
      : product.price - (product.price * product.discount) / 100;

  // دالة تغيير الصورة عند التفاعل مع اللون
  const handleColorInteraction = (color: any) => {
    const img = color.url_images?.src?.[0];
    if (img) setSelectedImage(img);
  };

  return (
    <div onClick={() => router.push(`/shop/${product.category_id}/${product.subcategory_id}/${product.id}`)} className="group relative flex flex-col rounded-2xl overflow-hidden border border-secondary bg-white transition-all duration-300 hover:shadow-lg max-w-[260px] mx-auto">
      
      {/* IMAGE SECTION - Aspect Square for a tighter look */}
      <div className="relative aspect-square overflow-hidden bg-white p-2">
        <Image
          className="w-full h-full object-contain transition-transform duration-500 group-hover:scale-105"
          src={selectedImage}
          alt={product.name}
          fill
          sizes="260px"
          priority={false}
        />

        {/* TOP ICONS - Tighter spacing */}
        <div className="absolute top-2 left-2 right-2 flex justify-end items-end">
           

          <Button
            size="icon"
            variant="ghost"
            className="rounded-full w-8 h-8 bg-white/80 backdrop-blur-sm border border-gray-100 hover:bg-white text-gray-400 hover:text-red-500 transition-colors"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const was = isFavorite(product.id);
              toggleFavorite(product.id);
              toast.success(was ? "Removed" : "Saved");
            }}
          >
            <Heart className={`h-4 w-4 ${isFavorite(product.id) ? "fill-current text-red-500" : ""}`} />
          </Button>
        </div>

        {/* DISCOUNT BADGE - Floating style */}
        {product.discount > 0 && (
          <div className="absolute bottom-2 left-2">
            <span className="bg-primary text-white text-[10px] font-bold px-2 py-0.5 rounded shadow-sm">
              {product.discount_type === "fixed" ? `-AED ${product.discount}` : `-${product.discount}%`}
            </span>
          </div>
        )}
      </div>

      {/* CONTENT SECTION - Compact Padding */}
      <div className="p-3 flex flex-col flex-1 gap-2">
        
        {/* TITLE */}
        <Link href={`/shop/${product.category_id}/${product.subcategory_id}/${product.id}`}>
          <h3 className="font-bold text-sm text-gray-800 leading-tight hover:text-primary transition-colors line-clamp-1">
            {productName}
          </h3>
        </Link>

        {/* COLOR SWATCHES - Integrated with Image swap */}
        {product.product_colors && product.product_colors.length > 0 && (
          <div className="flex gap-1.5 items-center my-1">
            {product.product_colors.slice(0, 4).map((color, idx) => (
              <button
                key={idx}
                onMouseEnter={() => handleColorInteraction(color)}
                onClick={() => handleColorInteraction(color)}
                className={`w-6 h-6 rounded-full border border-gray-200 transition-all hover:scale-110 active:ring-1 active:ring-primary`}
                style={{ backgroundColor: color.code }}
                title={color.code}
              />
            ))}
            {product.product_colors.length > 4 && (
              <span className="text-[10px] text-gray-400 font-bold">+{product.product_colors.length - 4}</span>
            )}
          </div>
        )}

        {/* PRICE SECTION */}
        <div className="mt-auto pt-1">
          <div className="flex flex-col">
            <span className="text-base font-black text-gray-900">
              AED {discountedPrice.toLocaleString()}
            </span>
            {product.discount > 0 && (
              <span className="text-[10px] text-gray-400 line-through">
                AED {product.price.toLocaleString()}
              </span>
            )}
          </div>
        </div>

        {/* VIEW BUTTON - Sleeker */}
        <Link href={`/shop/${product.category_id}/${product.subcategory_id}/${product.id}`} className="mt-1">
          <Button
            className="w-full h-8 rounded-lg font-bold text-[10px] uppercase bg-primary hover:bg-primary/90 text-white"
          >
            <Eye className="mr-1 h-3 w-3" />
            {t("viewProduct")}
          </Button>
        </Link>
      </div>
    </div>
  );
}