import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { supabase } from "@/app/[locale]/supabase-client";
import { Collection } from "@/app/[locale]/types";
import { CollectionCard } from "@/components/shop/collections/collection-card";

export default async function CollectionsPage({
    params: { locale }
}: {
    params: { locale: string };
}) {
    const t = await getTranslations("collections");

    const { data: collections, error } = await supabase
        .from("collections")
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Error fetching collections:", error);
    }
    console.log(collections)

    return (
        <div className="min-h-screen bg-background pt-32 pb-24">
            <div className="container mx-auto px-6 md:px-8">
                <header className="max-w-3xl mb-16">
                    <h1 className="text-5xl md:text-7xl font-black tracking-tighter text-primary mb-6">
                        {t("title")}
                    </h1>
                    <p className="text-xl text-muted-foreground font-medium leading-relaxed">
                        {t("subtitle")}
                    </p>
                </header>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
                    {collections?.map((collection: Collection) => (
                        <CollectionCard key={collection.id} collection={collection} />
                    ))}
                </div>

                {!collections?.length && (
                    <div className="text-center py-24">
                        <p className="text-muted-foreground">{t("noCollections") || "No collections available at the moment."}</p>
                    </div>
                )}
            </div>
        </div>
    );
}
