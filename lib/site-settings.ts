import { supabase } from "@/app/[locale]/supabase-client";
import { cache } from "react";

export interface SiteSettings {
  id: string;
  top_title: string | null;
  bottom_title: string | null;
  created_at: string;
  updated_at: string | null;
  wallet: boolean | null;
  gift_cards: boolean | null;
  auctions: boolean | null;
  installment: boolean | null;
  is_active: boolean | null;
}

export const getSiteSettings = cache(async (): Promise<SiteSettings> => {
  const { data, error } = await supabase
    .from("landing_page")
    .select("*")
    .limit(1)
    .single();

  if (error || !data) {
    // Return safe defaults if we can't fetch settings
    return {
      id: "default",
      top_title: null,
      bottom_title: null,
      created_at: new Date().toISOString(),
      updated_at: null,
      wallet: true,
      gift_cards: true,
      auctions: true,
      installment: true,
      is_active: true,
    };
  }

  return data as SiteSettings;
});
