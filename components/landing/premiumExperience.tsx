"use client";

import { motion } from "framer-motion";
import { Diamond, Shield, Clock, Award } from "lucide-react";
import Image from "next/image";

export function PremiumExperience() {
  const features = [
    {
      icon: Diamond,
      title: "Uncompromising Quality",
      description: "Every piece is meticulously inspected to meet the highest standards of luxury and craftsmanship.",
    },
    {
      icon: Shield,
      title: "Heritage Guarantee",
      description: "Authenticity and provenance guaranteed by our team of world-class experts.",
    },
    {
      icon: Clock,
      title: "White-Glove Delivery",
      description: "Scheduled, secure, and careful delivery directly to your preferred room.",
    },
    {
      icon: Award,
      title: "Exclusive Access",
      description: "Join a private network of collectors with early access to rare architectural masterpieces.",
    },
  ];

  return (
    <section className="relative py-24  overflow-hidden">
      {/* Background Elements */}
      <div className="absolute inset- z-0" />
      <div className="absolute top-0 right-0 w-1/2 h-full /5 blur-[150px] rounded-full z-0 pointer-events-none" />
      
      <div className="container relative z-10 mx-auto px-4">
        <div className="flex flex-col lg:flex-row gap-16 items-center">
          
          {/* Left Column - Image/Visual */}
          <div className="w-full lg:w-1/2 relative h-[500px] rounded-3xl overflow-hidden group shadow-[0_0_40px_rgba(0,0,0,0.5)] border border-white/5">
            <Image
              src="https://qxzusbrlfmvxbcwxesqe.supabase.co/storage/v1/object/public/product_images_urls/1e17a6e9-abf5-4ac1-a689-968d1355f9cd.webp"
              alt="Premium Experience"
              fill
              className="object-cover transition-transform duration-1000 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-tr from-black/80 via-black/20 to-transparent" />
            <div className="absolute bottom-10 left-10 right-10">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full /90  text-[10px] font-black uppercase tracking-[0.2em] mb-4 backdrop-blur-md shadow-[0_0_15px_rgba(153,27,27,0.4)]">
                <Diamond className="w-3 h-3" />
                The Wolf Techno Standard
              </div>
              <h3 className="text-3xl md:text-4xl font-black  leading-tight">
                Where Design Meets <br />
                <span className="text-accent-red">Absolute Perfection</span>
              </h3>
            </div>
          </div>

          {/* Right Column - Content */}
          <div className="w-full lg:w-1/2 flex flex-col gap-10">
            <div>
              <h2 className="text-4xl md:text-5xl font-black  mb-4 tracking-tight">
                The Premium <br />
                Experience
              </h2>
              <div className="w-16 h-1  mb-6" />
              <p className="/60 text-lg leading-relaxed max-w-lg">
                We believe that acquiring a masterpiece should be an experience as refined as the piece itself. Discover the privileges of being a Wolf Techno client.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
              {features.map((feature, index) => (
                <motion.div 
                  key={index}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1, duration: 0.5 }}
                  viewport={{ once: true }}
                  className="flex flex-col gap-3 group"
                >
                  <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-primary group-hover:border-accent-red/50 group-hover:text-accent-red group-hover:shadow-[0_0_15px_rgba(153,27,27,0.2)] transition-all duration-500">
                    <feature.icon className="w-5 h-5" />
                  </div>
                  <h4 className=" font-bold text-lg group-hover:text-accent-red transition-colors duration-300">
                    {feature.title}
                  </h4>
                  <p className="/50 text-sm leading-relaxed">
                    {feature.description}
                  </p>
                </motion.div>
              ))}
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}
