import { getTranslations } from "next-intl/server";
import { supabase } from "@/app/[locale]/supabase-client";
import { CollectionClient } from "@/components/shop/collections/collection-client";
import { notFound } from "next/navigation";

export default async function CollectionDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;

  const { data: collection, error } = await supabase
    .from("collections")
    .select("*")
    .eq("id", id)
    .single();



  return (
    <CollectionClient
      collection={collection}
      locale={locale}
    />
  );
}
