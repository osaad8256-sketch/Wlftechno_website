"use client";

import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { 
  Mail, 
  Phone, 
  ArrowUp,
  Truck,
  RotateCcw,
  ShieldCheck,
  CreditCard,
  Sparkles,
  Clock,
  MapPin,

  Gem
} from "lucide-react";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import { Separator } from "./ui/separator";
import { useState, useEffect } from "react";

export default function Footer() {
  const t = useTranslations("footer");
  const [showScrollButton, setShowScrollButton] = useState(false);
  const router = useRouter()
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollButton(window.scrollY > 500);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const currentYear = new Date().getFullYear();

  return (
    <footer className="w-full relative">
      {/* Scroll to Top Button */}
      

      {/* Top Bar - Enhanced */}
      <div className="bg-gradient-to-r from-gray-900 to-black border-b border-[#D4AF37]/20 py-3">
        <div className="max-w-7xl mx-auto px-4 md:px-8">
          <div className="flex flex-wrap justify-center md:justify-between items-center gap-4 text-xs font-semibold uppercase tracking-wider text-gray-300">
            <div className="flex items-center gap-2 hover:text-[#D4AF37] transition-colors group">
              <Truck className="w-4 h-4 group-hover:scale-110 transition-transform" />
              <span>{t("topBar.freeDelivery")}</span>
            </div>
            <div className="flex items-center gap-2 hover:text-[#D4AF37] transition-colors group">
              <RotateCcw className="w-4 h-4 group-hover:scale-110 transition-transform" />
              <span>{t("topBar.returnPolicy")}</span>
            </div>
            <div className="flex items-center gap-2 hover:text-[#D4AF37] transition-colors group">
              <ShieldCheck className="w-4 h-4 group-hover:scale-110 transition-transform" />
              <span>{t("topBar.warranty")}</span>
            </div>
            <div className="flex items-center gap-2 bg-[#D4AF37]/10 px-3 py-1 rounded-full border border-[#D4AF37]/30">
              <Sparkles className="w-3 h-3 text-[#D4AF37]" />
              <span className="text-[#D4AF37] font-bold">{t("topBar.buyNowPayLater")}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer */}
      <div className="bg-gradient-to-b from-gray-950 to-black text-white pt-16 pb-8 relative">
        {/* Decorative top border */}
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#D4AF37]/50 to-transparent" />
        
        <div className="max-w-7xl mx-auto px-4 md:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12">
            
            {/* Column 1: Logo & Description */}
            <div className="space-y-6">
              <Link href="/" className="flex items-center gap-3 group">
                <div className="relative w-12 h-12">
                  <Image 
                    src="/favicon.ico" 
                    alt="Wolf Techno" 
                    fill 
                    className="object-contain rounded-full group-hover:scale-110 transition-transform duration-300"
                  />
                </div>
                <div>
                  <span onClick={() => router.push("/")} className="text-2xl font-black tracking-tighter bg-gradient-to-r from-[#D4AF37] to-[#F5E1A4] bg-clip-text text-transparent cursor-default">
                    WOLF TECHNO
                  </span>
                  <p className="text-[10px] text-gray-500 tracking-wider">Since 2024</p>
                </div>
              </Link>
              
              <p className="text-sm text-gray-400 leading-relaxed">
                {t("description")}
              </p>
              
              <div className="flex items-start gap-3 text-sm text-gray-400">
                <MapPin className="w-4 h-4 text-[#D4AF37] mt-0.5 flex-shrink-0" />
                <p>{t("address")}</p>
              </div>

              {/* Social Links */}
            
            </div>

            {/* Column 2: ABOUT US */}
            <div className="space-y-6">
              <h3 className="text-xs font-black uppercase tracking-widest text-[#D4AF37] relative inline-block">
                {t("aboutUs.title")}
                <div className="absolute -bottom-2 left-0 w-8 h-0.5 bg-[#D4AF37]" />
              </h3>
              <ul className="space-y-3">
                <li>
                  <Link href="/about" className="text-sm text-gray-400 hover:text-[#D4AF37] transition-colors flex items-center gap-2 group">
                    <Gem className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                    {t("aboutUs.about")}
                  </Link>
                </li>
                <li>
                  <Link href="/shop" className="text-sm text-gray-400 hover:text-[#D4AF37] transition-colors flex items-center gap-2 group">
                    <Gem className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                    {t("aboutUs.shop")}
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 3: INFORMATIONS */}
            <div className="space-y-6">
              <h3 className="text-xs font-black uppercase tracking-widest text-[#D4AF37] relative inline-block">
                {t("informations.title")}
                <div className="absolute -bottom-2 left-0 w-8 h-0.5 bg-[#D4AF37]" />
              </h3>
              <ul className="space-y-3">
                <li>
                  <Link href="/faq" className="text-sm text-gray-400 hover:text-[#D4AF37] transition-colors">
                    {t("informations.help")}
                  </Link>
                </li>
                <li>
                  <Link href="/contact" className="text-sm text-gray-400 hover:text-[#D4AF37] transition-colors">
                    {t("informations.contact")}
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="text-sm text-gray-400 hover:text-[#D4AF37] transition-colors">
                    {t("informations.terms")}
                  </Link>
                </li>
                <li>
                  <Link href="/privacy" className="text-sm text-gray-400 hover:text-[#D4AF37] transition-colors">
                    {t("informations.privacy")}
                  </Link>
                </li>
                <li>
                  <Link href="/return-policy" className="text-sm text-gray-400 hover:text-[#D4AF37] transition-colors">
                    {t("informations.return")}
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 4: CONTACT & NEWSLETTER */}
            <div className="space-y-6">
              <h3 className="text-xs font-black uppercase tracking-widest text-[#D4AF37] relative inline-block">
                {t("contactUs")}
                <div className="absolute -bottom-2 left-0 w-8 h-0.5 bg-[#D4AF37]" />
              </h3>
              
              <div className="space-y-4">
                <a href="mailto:contact@wolftechno.com" className="flex items-center gap-3 text-sm text-gray-400 hover:text-[#D4AF37] transition-all duration-300 group">
                  <div className="w-8 h-8 bg-white/5 rounded-lg flex items-center justify-center group-hover:bg-[#D4AF37] group-hover:text-black transition-colors">
                    <Mail className="w-4 h-4" />
                  </div>
                  <span>contact@wolftechno.com</span>
                </a>
                
                <a href="tel:+971588808744" className="flex items-center gap-3 text-sm text-gray-400 hover:text-[#D4AF37] transition-all duration-300 group">
                  <div className="w-8 h-8 bg-white/5 rounded-lg flex items-center justify-center group-hover:bg-[#D4AF37] group-hover:text-black transition-colors">
                    <Phone className="w-4 h-4" />
                  </div>
                  <span>+971 58 880 8744</span>
                </a>
              </div>

              {/* Response Time */}
              <div className="bg-white/5 rounded-xl p-4 border border-white/10">
                <div className="flex items-center gap-2 mb-2">
                  <Clock className="w-4 h-4 text-[#D4AF37]" />
                  <span className="text-xs font-semibold text-[#D4AF37]">Response Time</span>
                </div>
                <p className="text-xs text-gray-400 leading-relaxed">
                  {t("responseTime")}
                </p>
              </div>

              {/* Payment Methods */}
              <div>
                <p className="text-xs text-gray-500 mb-3 flex items-center gap-2">
                  <CreditCard className="w-3 h-3" />
                  Secure Payments
                </p>
                <div className="flex flex-wrap gap-2">
                  <div className="bg-white/10 backdrop-blur rounded-lg px-3 py-1.5">
                    <span className="text-xs font-bold text-[#D4AF37]">VISA</span>
                  </div>
                  <div className="bg-white/10 backdrop-blur rounded-lg px-3 py-1.5">
                    <span className="text-xs font-bold text-[#D4AF37]">MasterCard</span>
                  </div>
                  <div className="bg-white/10 backdrop-blur rounded-lg px-3 py-1.5">
                    <span className="text-xs font-bold text-[#D4AF37]">AMEX</span>
                  </div>
                  <div className="bg-white/10 backdrop-blur rounded-lg px-3 py-1.5">
                    <span className="text-xs font-bold text-[#D4AF37]">Apple Pay</span>
                  </div>
                  <div className="bg-white/10 backdrop-blur rounded-lg px-3 py-1.5">
                    <span className="text-xs font-bold text-[#D4AF37]">Google Pay</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <Separator className="my-10 bg-gradient-to-r from-transparent via-white/10 to-transparent" />

          {/* Bottom Bar */}
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-xs text-gray-500">
              © {currentYear} <span className="text-[#D4AF37] font-semibold">Wolf Techno</span>. {t("copyright")}
            </p>
            
            <div className="flex items-center gap-6">
              <Link href="/privacy" className="text-xs text-gray-500 hover:text-[#D4AF37] transition-colors">
                Privacy Policy
              </Link>
              <Link href="/terms" className="text-xs text-gray-500 hover:text-[#D4AF37] transition-colors">
                Terms of Service
              </Link>
              <Link href="/sitemap" className="text-xs text-gray-500 hover:text-[#D4AF37] transition-colors">
                Sitemap
              </Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}