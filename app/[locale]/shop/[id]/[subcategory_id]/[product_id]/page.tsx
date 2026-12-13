import { Metadata } from "next";
import { notFound } from "next/navigation";
import { supabase } from "@/app/[locale]/supabase-client";
import { ProductClient } from "@/components/shop/product-details/product-client";
import { Product } from "@/app/[locale]/types";

interface ProductPageProps {
    params: Promise<{
        id: string;
        subcategory_id: string;
        product_id: string;
        locale: string;
    }>;
}

async function getProductData(productId: string) {
    const { data: productData, error: productError } = await supabase
        .from("products")
        .select(`
            *,
            categories(id, name),
            subcategories(id, name),
            product_installment_plans(
                installment_plan_id,
                is_active,    
                installment_plans(
                    id, 
                    name, 
                    months, 
                    interest_rate,
                    Deposit
                )
            ),
            product_colors(
                id, 
                name,
                code,
                url_images,
                price,
                stock
            ),
            variants(
                id, 
                name,
                sup_title,
                price,
                stock,
                image_url
            )
        `)
        .eq("id", productId)
        .maybeSingle();

    if (productError || !productData) {
        return null;
    }

    let relatedProducts: Product[] = [];
    if (productData.category_id) {
        const { data: relatedData } = await supabase
            .from("products")
            .select(`
                *,
                product_colors(code, url_images),
                categories(name),
                subcategories(name)
            `)
            .eq("category_id", productData.category_id)
            .eq("status", "active")
            .neq("id", productId)
            .limit(8);

        if (relatedData) {
            relatedProducts = relatedData as Product[];
        }
    }

    return {
        product: productData,
        productColors: productData.product_colors || [],
        variants: productData.variants || [],
        relatedProducts,
        category: productData.categories,
        subcategory: productData.subcategories
    };
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
    const resolvedParams = await params;
    const { data: product } = await supabase
        .from("products")
        .select("name, short_description, main_image")
        .eq("id", resolvedParams.product_id)
        .single();

    if (!product) return { title: "Product Not Found" };
    console.log("Generating metadata for product:", product);
    return {
        title: `${product.name} | Wolf Techno`,
        description: product.short_description,
        openGraph: {
            images: [product.main_image],
        },
    };
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
    const resolvedParams = await params;
    const data = await getProductData(resolvedParams.product_id);

    if (!data) {
        notFound();
    }

    return (
        <ProductClient
            product={data.product}
            productColors={data.productColors}
            variants={data.variants}
            relatedProducts={data.relatedProducts}
            category={data.category}
            subcategory={data.subcategory}
            locale={resolvedParams.locale}
        />
    );
}
