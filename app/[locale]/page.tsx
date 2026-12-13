import { CTASection } from "@/components/landing/CTA";
import { FeaturedProducts } from "@/components/landing/featuredProducts";
import HeroSection from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/howItWorks";
import { InstallmentsSection } from "@/components/landing/InstallmentSection";
import { LiveAuctions } from "@/components/landing/liveAuctions";
import { PromotionalBanners } from "@/components/landing/promosionalBanners";
import { WalletGiftCards } from "@/components/landing/wallet";
import { getSiteSettings } from "@/lib/site-settings";

export default async function Home() {
  const settings = await getSiteSettings();

  return (
    <div className="flex flex-col flex-1 bg-zinc-10 font-sans ">
      <HeroSection />
      <PromotionalBanners />
      {settings.auctions && <LiveAuctions />}
      {settings.installment && <InstallmentsSection />}
      <FeaturedProducts />
      {(settings.wallet || settings.gift_cards) && <WalletGiftCards />}
      <HowItWorks />
      <CTASection />
    </div>
  );
};