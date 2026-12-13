"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ChevronLeft } from "lucide-react";

import { supabase } from "@/app/[locale]/supabase-client";

import { Collection } from "@/app/[locale]/types";

import { CollectionGallery } from "./collection-gallery";
import { CollectionInfo } from "./collection-info";
import { CollectionActions } from "./collection-actions";
import { useShopCart } from "@/context/shop-cart-context";

interface CollectionClientProps {
    collection: Collection;
    locale: string;
}

export function CollectionClient({
    collection,
    locale,
}: CollectionClientProps) {

    const router = useRouter();
    const t = useTranslations("collections");
    const { addToCart, toggleFavorite, isFavorite } = useShopCart();
    const [quantity, setQuantity] = useState(1);

    const isOutOfStock = collection.stock === 0;

    const mainImageUrl =
        collection.banner_images?.find((img) => img.isMain)?.url ||
        collection.banner_images?.[0]?.url ||
        "";

    const handleAddToCart = async () => {
        if (isOutOfStock) {
            toast.error(t("outOfStock"));
            return;
        }

        addToCart({
            productId: null,
            collectionId: collection.id,
            quantity: quantity,
            variantId: null,
            colorId: null,
            selectionType: "collection",
            snapshot: {
                name: collection.name,
                subtitle: collection.description?.slice(0, 50) || "",
                imageUrl: mainImageUrl,
                basePrice: collection.price,
                unitPrice: collection.price,
                discount: 0,
                discountType: "fixed",
                taxes: 0,
                vate: 0,
            },
            vate: 0,
        });

        toast.success(t("addedToCart"));
    };

    const handleBuyNow = async () => {
        await handleAddToCart();
        router.push(`/${locale}/checkout`);
    };

    const handleWishlist = () => {
        toggleFavorite(collection.id, "collection");
    };

    return (
        <div className="min-h-screen bg-background">

            <main className="pt-24 max-w-[1540px] mx-auto px-6 md:px-8 pb-16">

                {/* Back */}

                <div className="mb-8">

                    <Link
                        href={`/${locale}/collections`}
                        className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em] text-muted-foreground hover:text-primary transition-colors group"
                    >
                        <ChevronLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />

                        {t("backToCollections")}
                    </Link>
                </div>

                {/* Content */}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-20">

                    {/* Gallery */}

                    <div className="lg:col-span-7">

                        <CollectionGallery
                            images={collection.banner_images || []}
                            collectionName={collection.name}
                        />
                    </div>

                    {/* Info */}

                    <div className="lg:col-span-5 space-y-8">

                        <CollectionInfo
                            collection={collection}
                            t={t}
                            locale={locale}
                        />

                        <CollectionActions
                            collectionId={collection.id}
                            quantity={quantity}
                            setQuantity={setQuantity}
                            currentStock={collection.stock}
                            unitPrice={collection.price}
                            isOutOfStock={isOutOfStock}
                            onAddToCart={handleAddToCart}
                            onBuyNow={handleBuyNow}
                            onWishlist={handleWishlist}
                            t={t}
                        />
                    </div>
                </div>
            </main>
        </div>
    );
}