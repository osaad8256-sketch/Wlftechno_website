"use client";

import React from "react";
import { motion } from "framer-motion";

export const GoldenRain = () => {
  const lines = Array.from({ length: 20 });

  return (
    <div className="fixed inset-0 pointer-events-none z-10 overflow-hidden">
      <svg
        className="w-full h-full"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="goldLine" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFD700" stopOpacity="0" />
            <stop offset="50%" stopColor="#FFD700" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#FFD700" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* خطوط ذهبية بالطول */}
        {lines.map((_, i) => {
          const x = (i / 20) * 100;

          return (
            <motion.path
              key={i}
              d={`M ${x} -20 Q ${x + 2} 50 ${x} 120`}
              stroke="url(#goldLine)"
              strokeWidth="0.3"
              fill="transparent"
              animate={{
                d: [
                  `M ${x} -20 Q ${x + 2} 50 ${x} 120`,
                  `M ${x} -20 Q ${x - 2} 50 ${x} 120`,
                  `M ${x} -20 Q ${x + 2} 50 ${x} 120`,
                ],
                opacity: [0.2, 0.6, 0.2],
              }}
              transition={{
                duration: 6 + i * 0.3,
                repeat: Infinity,
                ease: "easeInOut",
                delay: i * 0.2,
              }}
            />
          );
        })}

        {/* نقاط ذهبية متحركة */}
        {lines.map((_, i) => {
          const x = (i / 20) * 100;

          return (
            <motion.circle
              key={`dot-${i}`}
              cx={x}
              cy="-10"
              r="0.6"
              fill="#FFD700"
              animate={{
                cy: ["-10", "110"],
                opacity: [0, 1, 0],
              }}
              transition={{
                duration: 5 + i * 0.2,
                repeat: Infinity,
                ease: "easeInOut",
                delay: i * 0.3,
              }}
            />
          );
        })}
      </svg>

      {/* Glow خفيف */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-yellow-400/10 blur-[150px]" />
    </div>
  );
};