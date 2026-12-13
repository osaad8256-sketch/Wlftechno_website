"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { ProductImage } from "@/app/[locale]/types";
import { motion, AnimatePresence } from "framer-motion";
import { ZoomIn, X, ChevronLeft, ChevronRight } from "lucide-react";

interface CollectionGalleryProps {
    images: ProductImage[];
    collectionName: string;
}

export function CollectionGallery({ images, collectionName }: CollectionGalleryProps) {
    const mainImage = images.find(img => img.isMain)?.url || images[0]?.url || "";
    const [selectedImage, setSelectedImage] = useState(mainImage);
    const [isZoomed, setIsZoomed] = useState(false);
    const [zoomIndex, setZoomIndex] = useState(0);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setSelectedImage(mainImage);
    }, [mainImage]);

    if (!images.length) return null;

    const handlePrev = () => {
        setZoomIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
    };

    const handleNext = () => {
        setZoomIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
    };

    return (
        <div className="space-y-6">
            {/* Main Image with Zoom Trigger */}
            <div 
                className="relative aspect-square w-full bg-secondary/10 rounded-[2.5rem] overflow-hidden border border-border/40 shadow-2xl group cursor-zoom-in"
                onClick={() => {
                    const idx = images.findIndex(img => img.url === selectedImage);
                    setZoomIndex(idx >= 0 ? idx : 0);
                    setIsZoomed(true);
                }}
            >
                <Image
                    src={selectedImage}
                    alt={collectionName}
                    fill
                    className="object-cover transition-transform duration-1000 group-hover:scale-110"
                    priority
                />
                
                {/* Zoom Overlay Button */}
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-300 flex items-center justify-center">
                    <div className="bg-white/90 backdrop-blur-md p-4 rounded-full opacity-0 group-hover:opacity-100 transition-all duration-300 transform scale-50 group-hover:scale-100 shadow-xl">
                        <ZoomIn className="w-6 h-6 text-primary" />
                    </div>
                </div>

                {/* Badge */}
                <div className="absolute top-6 left-6">
                    <div className="bg-primary/90 backdrop-blur-md text-white px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest shadow-lg">
                        Premium Collection
                    </div>
                </div>
            </div>

            {/* Thumbnails */}
            {images.length > 1 && (
                <div className="flex gap-4 overflow-x-auto pb-4 no-scrollbar">
                    {images.map((img, idx) => (
                        <button
                            key={img.id || idx}
                            onClick={() => setSelectedImage(img.url)}
                            className={cn(
                                "relative flex-shrink-0 w-24 aspect-square rounded-2xl overflow-hidden border-2 transition-all duration-300",
                                selectedImage === img.url 
                                    ? "border-primary shadow-xl scale-105 z-10" 
                                    : "border-transparent opacity-60 hover:opacity-100 hover:border-primary/30"
                            )}
                        >
                            <Image
                                src={img.url}
                                alt={`${collectionName} thumbnail ${idx + 1}`}
                                fill
                                className="object-cover"
                            />
                        </button>
                    ))}
                </div>
            )}

            {/* Fullscreen Zoom Modal */}
            <AnimatePresence>
                {isZoomed && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-xl flex items-center justify-center p-4 md:p-12"
                    >
                        <button 
                            onClick={() => setIsZoomed(false)}
                            className="absolute top-8 right-8 text-white/60 hover:text-white transition-colors z-[110]"
                        >
                            <X className="w-10 h-10" />
                        </button>

                        <div className="relative w-full h-full flex items-center justify-center gap-8">
                            {/* Nav Buttons */}
                            <button 
                                onClick={handlePrev}
                                className="hidden md:flex absolute left-4 w-16 h-16 rounded-full bg-white/5 border border-white/10 items-center justify-center text-white hover:bg-white/10 transition-all z-[110]"
                            >
                                <ChevronLeft className="w-8 h-8" />
                            </button>

                            <motion.div 
                                key={zoomIndex}
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                className="relative w-full h-full max-w-5xl"
                            >
                                <Image
                                    src={images[zoomIndex].url}
                                    alt={collectionName}
                                    fill
                                    className="object-contain"
                                    quality={100}
                                />
                            </motion.div>

                            <button 
                                onClick={handleNext}
                                className="hidden md:flex absolute right-4 w-16 h-16 rounded-full bg-white/5 border border-white/10 items-center justify-center text-white hover:bg-white/10 transition-all z-[110]"
                            >
                                <ChevronRight className="w-8 h-8" />
                            </button>
                        </div>

                        {/* Mobile Controls */}
                        <div className="absolute bottom-12 left-1/2 -translate-x-1/2 flex items-center gap-8 md:hidden">
                            <button onClick={handlePrev} className="text-white"><ChevronLeft className="w-8 h-8" /></button>
                            <span className="text-white font-black">{zoomIndex + 1} / {images.length}</span>
                            <button onClick={handleNext} className="text-white"><ChevronRight className="w-8 h-8" /></button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
