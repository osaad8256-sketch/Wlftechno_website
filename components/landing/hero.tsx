// components/HeroSection.tsx
'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { supabase } from '@/app/[locale]/supabase-client';
import Image from 'next/image';

// Demo fallback data
const DEMO_PRODUCTS: Product[] = [
  { name: 'iPhone 15 Pro Max', price: 5999, installment_activate: true, main_image: 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=400&h=400&fit=crop&q=80' },
  { name: 'Samsung Galaxy S24 Ultra', price: 5499, installment_activate: true, main_image: 'https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=400&h=400&fit=crop&q=80' },
  { name: 'AirPods Pro 2', price: 899, installment_activate: false, main_image: 'https://images.unsplash.com/photo-1606741965429-02919b1e8212?w=400&h=400&fit=crop&q=80' },
  { name: 'MacBook Pro M3', price: 13999, installment_activate: true, main_image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=400&h=400&fit=crop&q=80' },
  { name: 'Apple Watch Ultra 2', price: 3499, installment_activate: true, main_image: 'https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=400&h=400&fit=crop&q=80' },
  { name: 'Sony WH-1000XM5', price: 1899, installment_activate: false, main_image: 'https://images.unsplash.com/photo-1618366712010-f4ae9c647dcb?w=400&h=400&fit=crop&q=80' },
  { name: 'iPad Pro 12.9"', price: 7999, installment_activate: true, main_image: 'https://images.unsplash.com/photo-1544244015-0df4b3c6b4b2?w=400&h=400&fit=crop&q=80' },
  { name: 'RTX 4090 GPU', price: 11999, installment_activate: true, main_image: 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?w=400&h=400&fit=crop&q=80' },
  { name: 'Nothing Phone (2)', price: 3999, installment_activate: true, main_image: 'https://images.unsplash.com/photo-1686932957173-2b2e4e2a9e1a?w=400&h=400&fit=crop&q=80' },
  { name: 'DJI Mini 4 Pro', price: 4999, installment_activate: false, main_image: 'https://images.unsplash.com/photo-1507582020474-9a35b7d455d9?w=400&h=400&fit=crop&q=80' },
  { name: 'GoPro HERO12', price: 2899, installment_activate: true, main_image: 'https://images.unsplash.com/photo-1504214208698-e1c191b9db7f?w=400&h=400&fit=crop&q=80' },
  { name: 'ASUS ROG Laptop', price: 18999, installment_activate: true, main_image: 'https://images.unsplash.com/photo-1525547719571-a2d4ac8945e2?w=400&h=400&fit=crop&q=80' },
];

interface Product {
  name: string;
  price: number;
  installment_activate: boolean;
  main_image: string;
}

interface BubbleItem {
  id: string;
  product: Product;
  x: string;
  y: string;
  size: number;
  delay: number;
  duration: number;
  rotate: number;
  isMobile?: boolean;
}

export default function HeroSection() {
  const [bubbles, setBubbles] = useState<BubbleItem[]>([]);
  const [productsCount, setProductsCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isMobile, setIsMobile] = useState(false);

  // Check if mobile
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Generate balanced positions along the edges, clearing the middle
  const generateBubbles = useCallback((products: Product[], isMobileView: boolean): BubbleItem[] => {
    const newBubbles: BubbleItem[] = [];
    
    // Different sizes for mobile vs desktop
    const desktopSizes = [120, 140, 160, 180, 200];
    const mobileSizes = [70, 80, 90, 100];
    const sizes = isMobileView ? mobileSizes : desktopSizes;
    
    // Limit products on mobile (max 3-4 items)
    const productsToShow = isMobileView ? products.slice(0, 4) : products;
    
    productsToShow.forEach((product, idx) => {
      let x, y;
      
      if (isMobileView) {
        // Mobile: Simpler positioning - just left and right edges
        const side = idx % 2 === 0 ? 'left' : 'right';
        if (side === 'left') {
          x = 5 + Math.random() * 10; // 5% to 15%
        } else {
          x = 80 + Math.random() * 15; // 80% to 95%
        }
        y = 15 + (idx * 25) + Math.random() * 10; // Spread vertically
      } else {
        // Desktop: Full distribution around the periphery
        const zone = idx % 4;
        if (zone === 0) { // Left Edge Zone
          x = 5 + Math.random() * 12;
          y = 10 + Math.random() * 80;
        } else if (zone === 1) { // Right Edge Zone
          x = 83 + Math.random() * 12;
          y = 10 + Math.random() * 80;
        } else if (zone === 2) { // Top Zone
          x = 20 + Math.random() * 60;
          y = 5 + Math.random() * 10;
        } else { // Bottom Zone
          x = 20 + Math.random() * 60;
          y = 82 + Math.random() * 10;
        }
      }
      
      const size = sizes[Math.floor(Math.random() * sizes.length)];
      
      newBubbles.push({
        id: `bubble-${idx}`,
        product,
        x: `${x}%`,
        y: `${y}%`,
        size,
        delay: Math.random() * (isMobileView ? 1 : 3),
        duration: (isMobileView ? 4 : 6) + Math.random() * (isMobileView ? 6 : 10),
        rotate: isMobileView ? -6 + Math.random() * 12 : -12 + Math.random() * 24,
        isMobile: isMobileView,
      });
    });
    
    return newBubbles;
  }, []);

  useEffect(() => {
    const fetchProducts = async () => {
      setIsLoading(true);
      let products: Product[] = DEMO_PRODUCTS;
      
      if (supabase) {
        try {
          const { data, error } = await supabase
            .from('products')
            .select('name, price, main_image, installment_activate')
            .eq('status', 'active')
            .limit(isMobile ? 6 : 15);
          
          if (!error && data && data.length) {
            products = data as Product[];
          }
        } catch (err) {
          console.warn('Using demo data');
        }
      }
      
      const displayProducts = products.slice(0, isMobile ? 4 : 15);
      setProductsCount(displayProducts.length);
      setBubbles(generateBubbles(displayProducts, isMobile));
      setIsLoading(false);
    };
    
    fetchProducts();
  }, [isMobile, generateBubbles]);

  // Animate counter
  useEffect(() => {
    if (productsCount > 0 && !isLoading && !isMobile) {
      const target = productsCount * 25;
      const el = document.getElementById('products-counter');
      if (!el) return;
      
      let startTime: number;
      const duration = 800;
      
      const animate = (timestamp: number) => {
        if (!startTime) startTime = timestamp;
        const elapsed = timestamp - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const current = Math.floor(progress * target);
        el.textContent = current + '+';
        
        if (progress < 1) {
          requestAnimationFrame(animate);
        }
      };
      
      requestAnimationFrame(animate);
    } else if (!isMobile && productsCount > 0) {
      const el = document.getElementById('products-counter');
      if (el) el.textContent = productsCount * 25 + '+';
    }
  }, [productsCount, isLoading, isMobile]);

  return (
    <section className="relative w-full min-h-[600px] md:min-h-[800px] h-auto md:h-screen max-h-[950px] bg-background overflow-hidden">
      
      {/* Ambient Background with Primary & Secondary Colors */}
      <div className="absolute inset-0">
        {/* Primary Glow */}
        <div className="absolute top-[-200px] left-1/2 -translate-x-1/2 w-[400px] md:w-[800px] h-[400px] md:h-[800px] bg-primary/20 blur-[100px] md:blur-[150px] rounded-full" />
        
        {/* Secondary Glow */}
        <div className="absolute bottom-[-200px] right-[-150px] w-[300px] md:w-[600px] h-[300px] md:h-[600px] bg-secondary/25 blur-[100px] md:blur-[140px] rounded-full" />
        
        {/* Additional Primary Glow - Bottom Left */}
        <div className="absolute bottom-[10%] left-[-100px] w-[250px] md:w-[400px] h-[250px] md:h-[400px] bg-primary/15 blur-[80px] md:blur-[120px] rounded-full" />
        
        {/* Grid Pattern - hidden on mobile for performance */}
        <div
          className="absolute inset-0 opacity-[0.02] md:opacity-[0.03] hidden md:block"
          style={{
            backgroundImage: `
              linear-gradient(to right, hsl(var(--foreground)) 1px, transparent 1px),
              linear-gradient(to bottom, hsl(var(--foreground)) 1px, transparent 1px)
            `,
            backgroundSize: "60px 60px",
          }}
        />
      </div>

      {/* Floating Bubbles - Randomly Distributed */}
      <div className="absolute inset-0 w-full h-full z-10 overflow-hidden">
        {!isLoading && bubbles.map((bubble) => (
          <div
            key={bubble.id}
            className="absolute group cursor-pointer will-change-transform hidden md:block"
            style={{
              left: bubble.x,
              top: bubble.y,
              width: bubble.size,
              height: bubble.size,
              transform: `translate(-50%, -50%) rotate(${bubble.rotate}deg)`,
              animation: `floatBubble ${bubble.duration}s ease-in-out infinite alternate`,
              animationDelay: `${bubble.delay}s`,
              display: bubble.isMobile ? 'none' : 'block',
            }}
          >
            <div className="relative w-full h-full transition-all duration-500 hover:scale-110 hover:z-30">
              {/* Card */}
              <div className="relative w-full h-full overflow-hidden rounded-xl md:rounded-2xl border border-border/40 bg-card/60 backdrop-blur-md shadow-xl transition-all duration-300 group-hover:border-primary/40 group-hover:shadow-primary/20">
                
                {/* Product Image */}
                <Image
                  src={bubble.product.main_image}
                  alt={bubble.product.name}
                  width={bubble.size}
                  height={bubble.size}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                  loading="lazy"
                />
                
                {/* Overlay on Hover */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                
                {/* Installment Badge (Primary) */}
                {bubble.product.installment_activate && (
                  <div className="absolute top-2 right-2 bg-primary text-primary-foreground text-[8px] md:text-[10px] font-bold px-1.5 md:px-2 py-0.5 md:py-1 rounded-lg shadow-md opacity-0 group-hover:opacity-100 transition-all duration-300 scale-90 group-hover:scale-100">
                    Installment
                  </div>
                )}
                
                {/* Price Badge (Secondary) */}
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-black/80 backdrop-blur-md text-secondary text-[10px] md:text-xs font-bold px-2 md:px-3 py-1 md:py-1.5 rounded-full shadow-md whitespace-nowrap opacity-0 group-hover:opacity-100 transition-all duration-300 translate-y-2 group-hover:translate-y-0">
                  {bubble.product.price.toLocaleString()} AED
                </div>
              </div>
            </div>
          </div>
        ))}
        
        {/* Mobile Floating Items - Smaller, fewer, simpler */}
        {!isLoading && isMobile && bubbles.slice(0, 10).map((bubble) => (
          <div
            key={`mobile-${bubble.id}`}
            className="absolute group cursor-pointer md:hidden"
            style={{
              left: bubble.x,
              top: bubble.y,
              width: bubble.size,
              height: bubble.size,
              transform: `translate(-50%, -50%) rotate(${bubble.rotate}deg)`,
              animation: `floatBubbleMobile ${bubble.duration}s ease-in-out infinite alternate`,
              animationDelay: `${bubble.delay}s`,
            }}
          >
            <div className="relative w-full h-full transition-all duration-300 hover:scale-105">
              <div className="relative w-full h-full overflow-hidden rounded-xl border border-border/40 bg-card/60 backdrop-blur-sm shadow-md">
                <Image
                  src={bubble.product.main_image}
                  alt={bubble.product.name}
                  width={bubble.size}
                  height={bubble.size}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center z-30 bg-background/80 backdrop-blur-sm">
          <div className="w-8 h-8 md:w-12 md:h-12 border-2 md:border-3 border-primary/30 border-t-primary rounded-full animate-spin" />
        </div>
      )}

      {/* Center Content */}
      <div className="relative z-20 flex flex-col items-center justify-center text-center min-h-[600px] md:min-h-[800px] h-full px-4 md:px-6 max-w-4xl mx-auto py-12 md:py-0">
        
        {/* Badge */}
        <div className="inline-flex items-center gap-2 rounded-full border border-border backdrop-blur-xl px-3 md:px-5 py-1.5 md:py-2 mb-4 md:mb-6 shadow-xl animate-fade-up opacity-0 [animation-fill-mode:forwards]">
          <div className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-primary animate-pulse" />
          <span className="text-[10px] md:text-sm font-semibold whitespace-nowrap">
            Latest Tech · 100% Authentic
          </span>
        </div>

        {/* Title */}
        <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-7xl font-black leading-[1.1] md:leading-[1.05] tracking-tight text-foreground max-w-5xl animate-fade-up opacity-0 [animation-fill-mode:forwards] [animation-delay:0.1s]">
          Own The Latest
          <span className="block">
            Devices. Effortlessly.
          </span>
        </h1>

        {/* Description - Hidden on very small */}
        <p className="hidden sm:block mt-4 md:mt-6 text-sm md:text-base lg:text-lg max-w-2xl text-muted-foreground leading-relaxed animate-fade-up opacity-0 [animation-fill-mode:forwards] [animation-delay:0.2s]">
          Flexible installment plans with 0% interest or join exclusive daily auctions — always the best deal.
        </p>

        {/* Buttons */}
        <div className="flex flex-wrap justify-center gap-3 md:gap-4 mt-6 md:mt-10 animate-fade-up opacity-0 [animation-fill-mode:forwards] [animation-delay:0.3s]">
          <button className="group relative overflow-hidden rounded-xl md:rounded-2xl bg-primary text-primary-foreground px-5 md:px-8 py-2.5 md:py-4 text-sm md:text-base font-bold shadow-[0_10px_40px_hsl(var(--primary)/0.35)] transition-all duration-300 hover:scale-105">
            <span className="relative z-10 flex items-center gap-2">
              Shop Now
              <svg className="w-3 h-3 md:w-4 md:h-4 transition-transform group-hover:translate-x-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </span>
            <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
          </button>

          <button className="group rounded-xl md:rounded-2xl border border-border backdrop-blur-xl px-5 md:px-8 py-2.5 md:py-4 text-sm md:text-base font-semibold text-foreground transition-all duration-300 hover:border-primary/40 hover:bg-card/70 hover:scale-105">
            <span className="flex items-center gap-2">
              Join Auction
            </span>
          </button>
        </div>

        {/* Stats - Simplified on mobile */}
        <div className="flex flex-wrap items-center justify-center gap-6 md:gap-10 mt-8 md:mt-16 animate-fade-up opacity-0 [animation-fill-mode:forwards] [animation-delay:0.4s]">
          <div className="text-center">
            <div id="products-counter" className="text-xl md:text-3xl font-black text-foreground">
              {isMobile ? '200+' : '0+'}
            </div>
            <div className="text-[10px] md:text-sm text-muted-foreground mt-0.5 md:mt-1">Premium Products</div>
          </div>

          <div className="w-px h-6 md:h-10 bg-border" />

          <div className="text-center">
            <div className="text-xl md:text-3xl font-black text-foreground">24/7</div>
            <div className="text-[10px] md:text-sm text-muted-foreground mt-0.5 md:mt-1">Tech Support</div>
          </div>

          <div className="w-px h-6 md:h-10 bg-border" />

          <div className="text-center">
            <div className="text-xl md:text-3xl font-black text-foreground">100%</div>
            <div className="text-[10px] md:text-sm text-muted-foreground mt-0.5 md:mt-1">Authentic</div>
          </div>
        </div>
      </div>

      <style jsx>{`
        @keyframes fadeUp {
          from {
            opacity: 0;
            transform: translateY(30px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        @keyframes floatBubble {
          0% {
            transform: translate(-50%, -50%) rotate(var(--rotate-start, -8deg));
          }
          100% {
            transform: translate(-50%, -50%) translateY(-25px) rotate(var(--rotate-end, 8deg));
          }
        }
        
        @keyframes floatBubbleMobile {
          0% {
            transform: translate(-50%, -50%) rotate(-4deg);
          }
          100% {
            transform: translate(-50%, -50%) translateY(-12px) rotate(4deg);
          }
        }
        
        .animate-fade-up {
          animation: fadeUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>
    </section>
  );
}