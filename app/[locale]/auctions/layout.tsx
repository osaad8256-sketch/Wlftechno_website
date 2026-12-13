import { getSiteSettings } from "@/lib/site-settings";
import { notFound } from "next/navigation";

export default async function AuctionsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await getSiteSettings();
  
  if (!settings.auctions) {
    notFound();
  }

  return children;
}
