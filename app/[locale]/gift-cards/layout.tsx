import { getSiteSettings } from "@/lib/site-settings";
import { notFound } from "next/navigation";

export default async function GiftCardsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await getSiteSettings();
  
  if (!settings.gift_cards) {
    notFound();
  }

  return children;
}
