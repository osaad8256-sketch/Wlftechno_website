"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ArrowRight } from "lucide-react";

import { Translate } from "@/components/Translate";
import { ProductCard } from "@/components/product-card";
import { Button } from "@/components/ui/button";
import { useShopCart } from "@/context/shop-cart-context";
import { buildCartSnapshotFromSelection } from "@/lib/shop/snapshot";
import { formatAed, getDiscountedUnitPrice } from "@/lib/pricing";
import { Product, ProductColor, Variant, category, SubCategory } from "@/app/[locale]/types";

import { ProductGallery } from "./product-gallery";
import { ProductInfo } from "./product-info";
import { ProductActions } from "./product-actions";

interface ProductClientProps {
    product: Product;
    productColors: ProductColor[];
    variants: Variant[];
    relatedProducts: Product[];
    category: category | null;
    subcategory: SubCategory | null;
    locale: string;
}

export function ProductClient({
    product,
    productColors,
    variants,
    relatedProducts,
    category,
    subcategory,
    locale
}: ProductClientProps) {
    const router = useRouter();
    const t = useTranslations("shop");
    const tc = useTranslations("common");
    const { addToCart, toggleFavorite, isFavorite, clearCart } = useShopCart();
    // Default selection logic:
    // User must have a selection of types and colors.
    // Default color is automatically applied.
    const [selectedColor, setSelectedColor] = useState<ProductColor | null>(
        productColors && productColors.length > 0 ? productColors[0] : null
    );
    const [selectedVariant, setSelectedVariant] = useState<Variant | null>(
        variants && variants.length > 0 ? variants[0] : null
    );
    const [hoveredColor, setHoveredColor] = useState<ProductColor | null>(null);
    const [hoveredVariant, setHoveredVariant] = useState<Variant | null>(null);
    const [quantity, setQuantity] = useState(1);
    const [selectedImage, setSelectedImage] = useState<string>(product.main_image);


    const installmentPlans = useMemo(() => {
        const relations = (product as any).product_installment_plans || [];

        if (!relations.length) return [];

        const validPlans = relations
            .filter((item: any) => {
                const plan = item?.installment_plans;
                if (!plan) return false;

                if (plan.is_active === false) return false;

                if (!plan.months || plan.months === 0) return false;

                return true;
            })
            .map((item: any) => {
                const plan = item.installment_plans;
                const basePrice = product?.price ?? 0;

                const discountPercent = (product?.discount as number) || 0;
                const priceAfterDiscount = basePrice - basePrice * (discountPercent / 100);

                const depositPercent = plan.Deposit || plan.deposit_percentage || 0;
                const depositAmount = (priceAfterDiscount * depositPercent) / 100;

                const remaining = priceAfterDiscount - depositAmount;

                const interestRate = plan.interest_rate || plan.interestRate || 0;
                const interestAmount = (remaining * interestRate) / 100;

                const totalWithInterest = remaining + interestAmount;

                const monthly = plan.months > 0 ? totalWithInterest / plan.months : 0;

                return {
                    id: plan.id,
                    name: plan.name,
                    months: plan.months,
                    deposit_percent: depositPercent,
                    deposit_amount: depositAmount,
                    interest_rate: interestRate,
                    interest_amount: interestAmount,
                    monthly_payment: monthly,
                    total_with_interest: totalWithInterest,
                    total_final: depositAmount + totalWithInterest,
                };
            });

        return validPlans;
    }, [product]);
    const mainGalleryImages = useMemo(() => {
        if (selectedVariant?.image_url) {
            return [{ url: selectedVariant.image_url, type: 'variant' }];
        }

        if (selectedColor?.url_images?.src?.length) {
            return selectedColor.url_images.src
                .filter((url: string) => Boolean(url))
                .map((url: string) => ({ url, type: 'color' }));
        }

        return product.main_image ? [{ url: product.main_image, type: 'product' }] : [];
    }, [product.main_image, selectedColor, selectedVariant]);

    const otherImages = useMemo(() => {
        const raw = (product as any).other_images || [];
        const images = raw
            .map((img: any) => (typeof img === 'string' ? img : img?.url))
            .filter((url: string | undefined): url is string => Boolean(url));

        const mainUrls = new Set(mainGalleryImages.map((img) => img.url));
        return images.filter((url: string, index: number) =>
            !mainUrls.has(url) && images.indexOf(url) === index
        );
    }, [product, mainGalleryImages]);

    // Dynamic Gallery Logic
    const galleryImages = useMemo(() => mainGalleryImages, [mainGalleryImages]);

    // Update selected image when variant or color changes
    useEffect(() => {
        const activeVariant = hoveredVariant || selectedVariant;
        if (activeVariant?.image_url) {
            setSelectedImage(activeVariant.image_url);
            return;
        }

        const activeColor = hoveredColor || selectedColor;
        if (activeColor?.url_images?.src?.[0]) {
            setSelectedImage(activeColor.url_images.src[0]);
            return;
        }
    }, [selectedVariant, selectedColor, hoveredVariant, hoveredColor]);

    const handleColorToggle = (color: ProductColor) => {
        // Only one color can be chosen. Mandatory selection.
        setSelectedColor(color);
    };

    const handleVariantSelect = (variant: Variant) => {
        setSelectedVariant(variant);
        setQuantity(1);
    };

    const resetSelections = () => {
        if (variants.length > 0) {
            setSelectedVariant(variants[0]);
        } else {
            setSelectedVariant(null);
        }
        if (productColors.length > 0) {
            setSelectedColor(productColors[0]);
        } else {
            setSelectedColor(null);
        }
    };

    // Dynamic pricing: base + color price + variant price
    const currentPrice = useMemo(() => {
        const base = product?.price ?? 0;
        const colorAdd = selectedColor?.price ?? 0;
        const variantAdd = selectedVariant?.price ?? 0;
        return base + colorAdd + variantAdd;

    }, [product?.price, selectedColor?.price, selectedVariant?.price]);

    // Dynamic stock: variant stock > color stock > product stock
    const currentStock = useMemo(() => {
        if (selectedVariant?.stock !== undefined && selectedVariant?.stock !== null) {
            return selectedVariant.stock;
        }
        if (selectedColor?.stock !== undefined && selectedColor?.stock !== null) {
            return selectedColor.stock;
        }
        return product?.stock ?? 0;
    }, [product?.stock, selectedColor?.stock, selectedVariant?.stock]);

    const currentSelection = useMemo(() => {
        const parts: string[] = [];
        if (selectedVariant) parts.push(selectedVariant.name);
        if (selectedColor) parts.push(selectedColor.name);

        return {
            name: parts.length > 0 ? parts.join(" / ") : product?.name ?? "",
            supTitle: selectedVariant?.sup_title ?? null,
        };
    }, [selectedVariant, selectedColor, product]);

    const planDetails = useMemo(() => {
        return installmentPlans.map((plan: any) => {
            const basePrice = product?.price ?? 0;
            const discountPercent = (product?.discount as number) || 0;
            const priceAfterDiscount = basePrice - basePrice * (discountPercent / 100);
            const depositAmount = (priceAfterDiscount * (plan.Deposit || 0)) / 100;
            const remaining = priceAfterDiscount - depositAmount;
            const interestAmount = (remaining * (plan.interest_rate || 0)) / 100;
            const totalWithInterest = remaining + interestAmount;
            const monthly = plan.months > 0 ? totalWithInterest / plan.months : 0;
            return {
                id: plan.id,
                name: plan.name,
                months: plan.months,
                deposit: plan.Deposit,
                interestRate: plan.interest_rate,
                depositAmount,
                monthly,
                totalWithInterest,
            };
        });
    }, [installmentPlans, product?.price, product?.discount]);

    const discount = product?.discount || 0;
    const discountType = product?.discount_type ?? "percentage";
    const hasDiscount = discount > 0;
    const unitAfterDiscount = getDiscountedUnitPrice(currentPrice, discount, discountType);
    const lineTotal = unitAfterDiscount * quantity;
    const lineOriginal = hasDiscount ? currentPrice * quantity : null;

    const requiresVariant = variants.length > 0;
    const requiresColor = productColors.length > 0;
    const isOutOfStock = currentStock === 0;

    const handleAddToCart = useCallback(() => {
        if (requiresVariant && !selectedVariant) {
            toast.error(t("pleaseSelectVariant"));
            return;
        }

        if (requiresColor && !selectedColor) {
            toast.error(t("pleaseSelectColor"));
            return;
        }

        if (isOutOfStock) {
            toast.error(t("outOfStock"));
            return;
        }

        const snapshot = buildCartSnapshotFromSelection(product, {
            variant: selectedVariant,
            color: selectedColor,
        });

        // Only one product can be chosen at a time as per user request
        clearCart();

        addToCart({
            collectionId : null,
            vate: product.vate ?? 0,
            selectionType: "",
            productId: product.id,
            quantity,
            variantId: selectedVariant?.id ?? null,
            colorId: selectedColor?.id ?? null,
            snapshot,
        });

        toast.success(`${quantity} × ${currentSelection.name} ${t("addedToCart")}`);
    }, [product, selectedVariant, selectedColor, quantity, currentSelection.name, addToCart, clearCart, requiresVariant, requiresColor, isOutOfStock, t]);

    const handleBuyNow = useCallback(() => {
        if (requiresVariant && !selectedVariant) {
            toast.error(t("pleaseSelectVariant"));
            return;
        }

        if (requiresColor && !selectedColor) {
            toast.error(t("pleaseSelectColor"));
            return;
        }

        if (isOutOfStock) {
            toast.error(t("outOfStock"));
            return;
        }

        const snapshot = buildCartSnapshotFromSelection(product, {
            variant: selectedVariant,
            color: selectedColor,
        });

        // Only one product can be chosen at a time as per user request
        clearCart();

        // Add to cart and redirect to checkout
        addToCart({
            vate: product.vate ?? 0,
            selectionType: "",
            productId: product.id,
            collectionId: null,
            quantity,
            variantId: selectedVariant?.id ?? null,
            colorId: selectedColor?.id ?? null,
            snapshot,
        });

        router.push(`/${locale}/checkout`);
    }, [product, selectedVariant, selectedColor, quantity, addToCart, clearCart, router, locale, requiresVariant, requiresColor, isOutOfStock, t]);

    const handleSelectPlan = useCallback((planId: string) => {
        router.push(`/${locale}/checkout/installment?installmentId=${planId}&productId=${product.id}&variantId=${selectedVariant?.id}&color=${selectedColor?.id}&quantity=${quantity}`);
    }, [router, locale, product.id, selectedVariant?.id, selectedColor?.id, quantity]);

    const handleWishlist = () => {
        const was = isFavorite(product.id);
        toggleFavorite(product.id);
        toast.success(was ? `${currentSelection.name} ${t("removedFromWishlist")}` : `${currentSelection.name} ${t("addedToWishlist")}`);
    };

    return (
        <div className="min-h-screen bg-background">
            <main className="pt-24 max-w-[1540px] mx-auto px-6 md:px-8 pb-16">
                {/* Breadcrumb */}
                <nav className="flex items-center gap-2 text-[10px] md:text-xs uppercase tracking-[0.2em] text-muted-foreground mb-8 overflow-x-auto whitespace-nowrap pb-2">
                    <Link href={`/${locale}`} className="hover:text-primary transition-colors flex items-center gap-1">{tc("home")}</Link>
                    <span className="opacity-30">/</span>
                    <Link href={`/${locale}/shop`} className="hover:text-primary transition-colors">{t("categories")}</Link>
                    {category && (
                        <>
                            <span className="opacity-30">/</span>
                            <Link href={`/${locale}/shop/${category.id}`} className="hover:text-primary transition-colors">
                                <Translate text={category.name} />
                            </Link>
                        </>
                    )}
                    {subcategory && category && (
                        <>
                            <span className="opacity-30">/</span>
                            <Link href={`/${locale}/shop/${category.id}/${subcategory.id}`} className="hover:text-primary transition-colors">
                                <Translate text={subcategory.name} />
                            </Link>
                        </>
                    )}
                    <span className="opacity-30">/</span>
                    <span className="text-primary font-bold truncate">
                        <Translate text={product.name} />
                    </span>
                </nav>

                {/* Installment Plans Section */}


                <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16 py-8">
                    {/* Gallery Section */}
                    <div className="lg:col-span-7">
                        <ProductGallery
                            galleryImages={galleryImages}
                            otherImages={otherImages}
                            selectedImage={selectedImage}
                            setSelectedImage={setSelectedImage}
                            productName={product.name}
                        />
                    </div>

                    {/* Product Details Section */}
                    <div className="lg:col-span-5 space-y-6">
                        <ProductInfo
                            product={product}
                            currentSelection={currentSelection}
                            lineTotal={lineTotal}
                            lineOriginal={lineOriginal}
                            hasDiscount={hasDiscount}
                            discountType={discountType}
                            discount={discount}
                            currentStock={currentStock}
                            productColors={productColors}
                            variants={variants}
                            selectedColor={selectedColor}
                            selectedVariant={selectedVariant}
                            onColorToggle={handleColorToggle}
                            onVariantSelect={handleVariantSelect}
                            onHoverColor={setHoveredColor}
                            onHoverVariant={setHoveredVariant}
                            onReset={resetSelections}
                            installmentPlans={installmentPlans}
                            onSelectPlan={handleSelectPlan}
                            t={t}
                            locale={locale}
                        />

                        <ProductActions
                            quantity={quantity}
                            setQuantity={setQuantity}
                            currentStock={currentStock}
                            isOutOfStock={isOutOfStock}
                            requiresVariant={requiresVariant}
                            selectedVariant={selectedVariant}
                            requiresColor={requiresColor}
                            selectedColor={selectedColor}
                            isFavorite={isFavorite(product.id)}
                            onAddToCart={handleAddToCart}
                            onBuyNow={handleBuyNow}
                            onWishlist={handleWishlist}
                            t={t}
                        />
                        <section className="mb-8">
                            <div className="rounded-3xl border border-secondary bg-background shadow-sm p-6">
                                <h3 className="text-lg font-black text-primary mb-4 uppercase tracking-widest">{t("vat&tax")}</h3>
                                <div className="space-y-2">
                                    <div className="flex justify-between items-center">
                                        <span className="text-sm text-foreground/60">{t("vat")} ({product.vate || 0}%)</span>
                                        <span className="text-sm font-bold text-primary">
                                            {formatAed((currentPrice * quantity * (product.vate || 0) / 100), locale)}
                                        </span>
                                    </div>

                                    <div className="flex justify-between items-center">
                                        <span className="text-sm text-foreground/60">{t("Taxes")} ({product.taxes || 0}%)</span>
                                        <span className="text-sm font-bold text-primary">
                                            {formatAed((currentPrice * quantity * (product.taxes || 0) / 100), locale)}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </section>
                    </div>
                </section>

                {/* Related Products Section */}
                {relatedProducts.length > 0 && (
                    <section className="mt-24 pt-16 border-t border-border/40">
                        <div className="flex items-end justify-between mb-12">
                            <div>
                                <h3 className="text-xs font-black uppercase tracking-[0.3em] text-primary/40 mb-3">{t("youMightAlsoLike")}</h3>
                                <h2 className="text-4xl font-headline font-black tracking-tighter text-primary">{t("relatedCollections")}</h2>
                            </div>
                            <Button aria-label="view more" variant="outline" className="hidden md:flex items-center gap-2 font-bold uppercase tracking-widest text-[10px]" asChild>
                                <Link href={`/${locale}/shop/${category?.id}`}>{t("exploreAll")} <ArrowRight className="w-4 h-4" /></Link>
                            </Button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-4 gap-4">
                            {relatedProducts.map((related) => (
                                <ProductCard key={related.id} product={related} />
                            ))}
                        </div>
                    </section>
                )}
            </main>
        </div>
    );
}
