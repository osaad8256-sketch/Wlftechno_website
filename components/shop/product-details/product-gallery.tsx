"use client";

import { useState } from "react";
import Image from "next/image";
import { Loader2, Plus, X, ZoomIn, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useTranslations } from "next-intl";

interface ProductGalleryProps {
    galleryImages: Array<{ url: string; type: string }>;
    otherImages: string[];
    selectedImage: string;
    setSelectedImage: (url: string) => void;
    productName: string;
}

export function ProductGallery({
    galleryImages,
    otherImages,
    selectedImage,
    setSelectedImage,
    productName
}: ProductGalleryProps) {
    const [zoomPosition, setZoomPosition] = useState({ x: 0, y: 0 });
    const [isZooming, setIsZooming] = useState(false);
    const [showGalleryModal, setShowGalleryModal] = useState(false);
    const [showMoreOtherImages, setShowMoreOtherImages] = useState(false);
    const [modalCurrentIndex, setModalCurrentIndex] = useState(0);
    const t = useTranslations("shop")
    const allImages = [...galleryImages.map(img => img.url), ...otherImages];

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!isZooming) return;
        const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
        const x = ((e.clientX - left) / width) * 100;
        const y = ((e.clientY - top) / height) * 100;
        setZoomPosition({ x, y });
    };

    const openModal = (index: number) => {
        setModalCurrentIndex(index);
        setShowGalleryModal(true);
    };

    const nextImage = () => {
        setModalCurrentIndex((prev) => (prev + 1) % allImages.length);
    };

    const prevImage = () => {
        setModalCurrentIndex((prev) => (prev - 1 + allImages.length) % allImages.length);
    };

    return (
        <div className="sticky top-24 space-y-5">
            {/* Main Display Image */}
            <div className="relative">
                <div
                    className={cn(
                        "relative w-full rounded-2xl overflow-hidden ",
                        " shadow-lg transition-all duration-300 hover:shadow-xl",
                        isZooming ? "cursor-zoom-out" : "cursor-zoom-in"
                    )}
                    style={{ aspectRatio: "4 / 5" }}
                    onMouseMove={handleMouseMove}
                    onMouseEnter={() => setIsZooming(true)}
                    onMouseLeave={() => setIsZooming(false)}
                >
                    {selectedImage ? (
                        <>
                            <Image
                                src={selectedImage}
                                alt={productName}
                                fill
                                className={cn(
                                    "object-contain transition-transform duration-300 ease-out",
                                    isZooming ? "scale-[2.5]" : "scale-100"
                                )}
                                style={isZooming ? { transformOrigin: `${zoomPosition.x}% ${zoomPosition.y}%` } : undefined}
                                priority
                                quality={90}
                                fetchPriority="high"
                                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                            />
                            {/* Zoom indicator */}

                        </>
                    ) : (
                        <div className="w-full h-full flex items-center justify-center">
                            <Loader2 className="w-10 h-10 animate-spin text-primary" />
                        </div>
                    )}
                </div>

                {/* Fullscreen button */}
                <button
                    onClick={() => openModal(0)}
                    className="absolute top-4 right-4 p-2 rounded-full bg-black/50 backdrop-blur-sm text-white hover:bg-black/70 transition-all z-10"
                >
                    <ZoomIn className="w-4 h-4" />
                </button>
            </div>

            {/* Thumbnails - Horizontal scroll with better styling */}
            {galleryImages.length > 1 && (
                <div className="relative">
                    <div className="flex gap-3 overflow-x-auto pb-3 scroll-smooth no-scrollbar">
                        {galleryImages.map((img, idx) => (
                            <button
                                key={idx}
                                onClick={() => setSelectedImage(img.url)}
                                className={cn(
                                    "relative flex-shrink-0 w-20 h-20 md:w-24 md:h-24 rounded-xl overflow-hidden transition-all duration-200",
                                    "border-2 bg-primary/5",
                                    selectedImage === img.url
                                        ? "border-primary shadow-md shadow-primary/20 scale-105"
                                        : "border-primary/20 hover:border-primary/50 hover:scale-105"
                                )}
                            >
                                <Image
                                    src={img.url}
                                    alt={`Thumbnail ${idx + 1}`}
                                    fill
                                    loading="lazy"

                                    className="object-cover p-1"
                                    sizes="96px"
                                />
                                {selectedImage === img.url && (
                                    <div className="absolute inset-0 ring-2 ring-primary/30 rounded-xl" />
                                )}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/* Gallery Modal - Carousel style */}
            <Dialog open={showGalleryModal} onOpenChange={setShowGalleryModal}>
                <DialogContent className="max-w-[90vw] w-[90vw] h-[85vh] p-0 overflow-hidden bg-black/95 backdrop-blur-xl border-none rounded-2xl">
                    {/* Close button */}
                    <button
                        onClick={() => setShowGalleryModal(false)}
                        className="absolute right-4 top-4 z-50 p-2 rounded-full bg-white/10 backdrop-blur-sm text-white hover:bg-white/20 transition-all"
                    >
                        <X className="w-5 h-5" />
                    </button>

                    {/* Navigation arrows */}
                    {allImages.length > 1 && (
                        <>
                            <button
                                onClick={prevImage}
                                className="absolute left-4 top-1/2 -translate-y-1/2 z-50 p-2 rounded-full bg-white/10 backdrop-blur-sm text-white hover:bg-white/20 transition-all"
                            >
                                <ChevronLeft className="w-6 h-6" />
                            </button>
                            <button
                                onClick={nextImage}
                                className="absolute right-4 top-1/2 -translate-y-1/2 z-50 p-2 rounded-full bg-white/10 backdrop-blur-sm text-white hover:bg-white/20 transition-all"
                            >
                                <ChevronRight className="w-6 h-6" />
                            </button>
                        </>
                    )}

                    {/* Main modal image */}
                    <div className="w-full h-full flex items-center justify-center p-8">
                        <div className="relative w-full h-full flex items-center justify-center">
                            <Image
                                src={allImages[modalCurrentIndex]}
                                alt={`${productName} - View ${modalCurrentIndex + 1}`}
                                fill
                                className="object-contain"
                                priority
                                sizes="90vw"
                            />
                        </div>
                    </div>

                    {/* Modal thumbnails */}
                    {allImages.length > 1 && (
                        <div className="absolute bottom-4 left-0 right-0">
                            <div className="flex justify-center gap-2 overflow-x-auto pb-2 px-4 no-scrollbar">
                                {allImages.slice(0, 8).map((url, idx) => (
                                    <button
                                        key={idx}
                                        onClick={() => setModalCurrentIndex(idx)}
                                        className={cn(
                                            "relative flex-shrink-0 w-12 h-12 rounded-lg overflow-hidden border-2 transition-all",
                                            modalCurrentIndex === idx
                                                ? "border-white scale-110"
                                                : "border-white/30 hover:border-white/60"
                                        )}
                                    >
                                        <Image
                                            src={url}
                                            alt={`Thumb ${idx + 1}`}
                                            fill
                                            className="object-cover"
                                        />
                                    </button>
                                ))}
                                {allImages.length > 8 && (
                                    <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-white/10 flex items-center justify-center text-white text-xs font-bold">
                                        +{allImages.length - 8}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Counter */}
                    <div className="absolute bottom-6 right-6 bg-black/50 backdrop-blur-sm rounded-full px-3 py-1 text-white text-xs font-medium">
                        {modalCurrentIndex + 1} / {allImages.length}
                    </div>
                </DialogContent>
            </Dialog>

            {/* Other Images Section */}
            {otherImages.length > 0 && (
                <div className="space-y-3 pt-2">
                    <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-primary uppercase tracking-wider">
                            {t("MoreImages")}
                        </h3>
                        <span className="text-xs text-foreground/50">{otherImages.length} {t("items")}</span>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                        {otherImages.slice(0, 3).map((url, idx) => (
                            <button
                                key={idx}
                                type="button"
                                onClick={() => setSelectedImage(url)}
                                className="relative group overflow-hidden rounded-xl border-2 border-primary/10 bg-primary/5 p-2 transition-all hover:border-primary/40 hover:shadow-md"
                            >
                                <div className="relative w-full aspect-square">
                                    <Image
                                        src={url}
                                        alt={`Other image ${idx + 1}`}
                                        fill
                                        className="object-contain p-1 transition-transform group-hover:scale-105"
                                        sizes="(max-width: 768px) 50vw, 25vw"
                                    />
                                </div>
                            </button>
                        ))}

                        {!showMoreOtherImages && otherImages.length > 3 && (
                            <button
                                type="button"
                                onClick={() => setShowMoreOtherImages(true)}
                                className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-primary/40 bg-primary/5 p-4 text-primary transition-all hover:bg-primary/10 hover:border-primary/60"
                            >
                                <Plus className="w-6 h-6 mb-1" />
                                <span className="text-xs font-bold uppercase tracking-wider">
                                    +{otherImages.length - 3}
                                </span>
                            </button>
                        )}

                        {showMoreOtherImages && otherImages.slice(3).map((url, idx) => (
                            <button
                                key={`more-${idx}`}
                                type="button"
                                onClick={() => setSelectedImage(url)}
                                className="relative group overflow-hidden rounded-xl border-2 border-primary/10 bg-primary/5 p-2 transition-all hover:border-primary/40 hover:shadow-md"
                            >
                                <div className="relative w-full aspect-square">
                                    <Image
                                        src={url}
                                        alt={`Other image ${idx + 4}`}
                                        fill
                                        className="object-contain p-1 transition-transform group-hover:scale-105"
                                        sizes="(max-width: 768px) 50vw, 25vw"
                                    />
                                </div>
                            </button>
                        ))}
                    </div>

                    {showMoreOtherImages && otherImages.length > 3 && (
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setShowMoreOtherImages(false)}
                            className="w-full text-xs font-medium text-foreground/60 hover:text-primary"
                        >
                            Show less
                        </Button>
                    )}
                </div>
            )}

            {/* Mobile optimized view */}
            <style jsx>{`
                .no-scrollbar::-webkit-scrollbar {
                    display: none;
                }
                .no-scrollbar {
                    -ms-overflow-style: none;
                    scrollbar-width: none;
                }
            `}</style>
        </div>
    );
}