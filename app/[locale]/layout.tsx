import type { Metadata } from "next";
import { Inter, Manrope, Cairo, Noto_Kufi_Arabic, Almarai } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { NextIntlClientProvider } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { getMessages } from "next-intl/server";
import { cn } from "@/lib/utils";
import Header from "@/components/header";
import { AppProviders } from "@/components/app-providers";
import Footer from "@/components/footer";
import ChatWidget from "@/components/public-chat/ChatWidget";
import { Categories } from "@/components/categories";
import FloatingAnimatedButton from "@/components/floatinButton";
import { getSiteSettings } from "@/lib/site-settings";
import { SiteSettingsProvider } from "@/context/site-settings-context";
import { MaintenancePage } from "@/components/maintenance-page";
import { GlobalAuctionManager } from "@/components/auctions/GlobalAuctionManager";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const cairo = Cairo({
  variable: "--font-cairo",
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  display: "swap",
});

const notoKufi = Noto_Kufi_Arabic({
  variable: "--font-noto-kufi",
  subsets: ["arabic"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

const almarai = Almarai({
  variable: "--font-almarai",
  subsets: ["arabic"],
  weight: ["300", "400", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Wolf Techno Store",
  description: "Wolf techno is the best store",
};

export default async function RootLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  const isArabic = locale === "ar";

  if (!routing.locales.includes(locale as any)) {
    notFound();
  }
  const messages = await getMessages();
  const settings = await getSiteSettings();

  return (
    <html
      lang={locale}
      dir={isArabic ? "rtl" : "ltr"}
      className={cn(
        "h-full",
        "antialiased",
        manrope.variable,
        inter.variable,
        cairo.variable,
        notoKufi.variable,
        almarai.variable,
        isArabic ? "font-arabic" : "font-sans",
      )}
    >
      <body className="min-h-full flex flex-col relative">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <SiteSettingsProvider settings={settings}>
            {!settings.is_active ? (
              <MaintenancePage />
            ) : (
              <div className="relative z-10 flex flex-col min-h-full">
                <AppProviders>
                  <GlobalAuctionManager />
                  <Header />
                  <Categories />
                  <FloatingAnimatedButton />

                  {children}
                  <div className="fixed top-20 right-0 ">
                    <ChatWidget />
                  </div>
                  <Footer />
                </AppProviders>
              </div>
            )}
          </SiteSettingsProvider>
        </NextIntlClientProvider>

        <Toaster />
      </body>
    </html>
  );
}