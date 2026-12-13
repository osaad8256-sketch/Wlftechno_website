"use client";

import React, { useEffect, useState } from "react";
import {
  motion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";

import { Button } from "@/components/ui/button";
import { Gavel } from "lucide-react";
import { useRouter } from "@/i18n/navigation";

const FloatingAnimatedButton = () => {
  const { scrollYProgress } = useScroll();

  const [isMobile, setIsMobile] = useState(false);
  const [screenWidth, setScreenWidth] = useState(0);
  const [screenHeight, setScreenHeight] = useState(0);

  useEffect(() => {
    const updateDimensions = () => {
      setIsMobile(window.innerWidth < 768);
      setScreenWidth(window.innerWidth);
      setScreenHeight(window.innerHeight);
    };

    updateDimensions();

    window.addEventListener("resize", updateDimensions);

    return () =>
      window.removeEventListener("resize", updateDimensions);
  }, []);

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 45,
    damping: 18,
    mass: 0.8,
  });

  const maxX = -screenWidth + 150;

  const x = useTransform(
    smoothProgress,
    [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1],
    [0, maxX, 0, maxX, 0, maxX, 0, maxX, 0, maxX, 0]
  );

  const maxY = screenHeight - 120;
  const router = useRouter()
  const y = useTransform(
    smoothProgress,
    [0, 1],
    [0, maxY]
  );

  const scale = useTransform(
    smoothProgress,
    [0, 0.5, 1],
    [1, 1.05, 1]
  );

  const rotate = useTransform(
    smoothProgress,
    [0, 0.5, 1],
    [0, -4, 0]
  );

  return (
    <motion.div
      style={{
        position: "fixed",
        top: isMobile ? "70px" : "80px",
        right: isMobile ? "15px" : "30px",
        x,
        y,
        scale,
        zIndex: 40,
      }}
    >
      <Button
        size={isMobile ? "sm" : "lg"}
        className="
          text-white
          font-bold
          rounded-full
          shadow-2xl
          hover:shadow-emerald-500/40
          cursor-pointer
          px-4 py-2
          md:px-6 md:py-3
          lg:px-8 lg:py-4
          transition-all
          duration-300
          group
          backdrop-blur-xl
          border border-white/20
        "
        onClick={() =>{
          window.scrollTo({
            top: 0,
            behavior: "smooth",
          })
          router.push("/auctions")   
        }
        }
      >
        <Gavel className="w-4 h-4 md:w-5 md:h-5 mr-2 group-hover:rotate-12 transition-transform duration-300" />
        
        <span className="text-sm md:text-base lg:text-lg font-semibold">
          Auctions
        </span>
      </Button>
    </motion.div>
  );
};

export default FloatingAnimatedButton;