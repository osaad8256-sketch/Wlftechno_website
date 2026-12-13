import { getSiteSettings } from "@/lib/site-settings";
import { notFound } from "next/navigation";

export default async function WalletLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await getSiteSettings();
  
  if (!settings.wallet) {
    notFound();
  }

  return children;
}
