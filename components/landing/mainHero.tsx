"use client";

import React from 'react';
import { motion } from 'framer-motion';
import Image from 'next/image';

interface Product {
  id: string;
  main_image: string;
  name: string;
}

export default function HeroSection({ products }: { products: Product[] }) {
  return (
    <section className="relative min-h-screen w-full overflow-hidden bg-[#050505] flex items-center justify-center">
      
      {/* --- Animated Bubbles Background --- */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        {products.map((product, i) => (
          <motion.div
            key={product.id}
            initial={{ 
              x: Math.random() * 100 + "%", 
              y: "110%", 
              opacity: 0 
            }}
            animate={{ 
              y: ["110%", "-10%"],
              opacity: [0, 0.4, 0.4, 0],
              x: [ (i % 2 === 0 ? "20%" : "80%"), (i % 2 === 0 ? "25%" : "75%") ]
            }}
            transition={{
              duration: 15 + i * 2,
              repeat: Infinity,
              ease: "linear",
              delay: i * 1.5
            }}
            className="absolute"
          >
            <div className="relative w-24 h-24 md:w-40 md:h-40 rounded-full border border-white/10 p-2 backdrop-blur-sm bg-white/5 shadow-2xl">
              <img
                src={product.main_image}
                alt={product.name}
                className="w-full h-full object-contain rounded-full grayscale hover:grayscale-0 transition-all duration-300"
              />
            </div>
          </motion.div>
        ))}
      </div>

      {/* --- Content Layer --- */}
      <div className="relative z-10 container mx-auto px-6">
        <div className="max-w-4xl mx-auto text-center">
          
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <span className="inline-block py-1 px-4 rounded-full border border-blue-500/30 bg-blue-500/10 text-blue-400 text-sm font-semibold mb-6">
              Premium Tech Ecosystem
            </span>

            <h1 className="text-5xl md:text-8xl font-black text-white leading-tight tracking-tighter">
              BEYOND <br /> 
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-indigo-500 to-purple-600">
                OWNERSHIP.
              </span>
            </h1>

            <p className="mt-8 text-lg md:text-xl text-gray-400 max-w-2xl mx-auto leading-relaxed">
              Experience the future of mobile shopping. Join exclusive **Live Auctions** or secure your next iPhone with our **Tailored Installment Plans**.
            </p>

            {/* Buttons */}
            <div className="mt-12 flex flex-col sm:flex-row items-center justify-center gap-6">
              <button className="group relative px-8 py-4 bg-white text-black font-bold rounded-2xl overflow-hidden transition-all hover:scale-105 active:scale-95 shadow-xl shadow-blue-500/10">
                <span className="relative z-10">Start Bidding Now</span>
                <div className="absolute inset-0 bg-gradient-to-r from-blue-100 to-white translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
              </button>
              
              <button className="px-8 py-4 bg-transparent border border-white/10 text-white font-bold rounded-2xl hover:bg-white/5 hover:border-white/30 transition-all">
                View Installment Plans
              </button>
            </div>
          </motion.div>

          {/* Feature Badges */}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1 }}
            className="mt-20 grid grid-cols-2 md:grid-cols-4 gap-8 border-t border-white/5 pt-10"
          >
            {[
              { label: "Installments", value: "Up to 36 Months" },
              { label: "Auctions", value: "Daily Drops" },
              { label: "Condition", value: "Certified Pre-owned" },
              { label: "Shipping", value: "Express Delivery" }
            ].map((item, idx) => (
              <div key={idx} className="text-center">
                <p className="text-gray-500 text-xs uppercase tracking-widest">{item.label}</p>
                <p className="text-white font-medium mt-1">{item.value}</p>
              </div>
            ))}
          </motion.div>
        </div>
      </div>

      {/* Decorative Gradients */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-purple-600/10 rounded-full blur-[120px] pointer-events-none" />
    </section>
  );
}