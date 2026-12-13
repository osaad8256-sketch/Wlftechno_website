"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { motion } from "framer-motion";
import { useRouter, useSearchParams } from "next/navigation";
import {
    Loader2,
    Search,
    X,
    TrendingUp,
    SlidersHorizontal,
    Filter,
    ChevronDown,
    ChevronUp,
    Percent,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    Pagination,
    PaginationContent,
    PaginationEllipsis,
    PaginationItem,
    PaginationLink,
    PaginationNext,
    PaginationPrevious,
} from "@/components/ui/pagination";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from "@/components/ui/sheet";
import { supabase } from "@/app/[locale]/supabase-client";
import { toast } from "sonner";
import { Product, category, SubCategory } from "@/app/[locale]/types";
import { ProductCard } from "@/components/product-card";
import { Link } from "@/i18n/navigation";
import { debounce } from "lodash";
import { useTranslations } from "next-intl";
import { Translate } from "@/components/Translate";

interface SubcategoryPageProps {
    params: Promise<{
        id: string;
        subcategory_id: string;
    }> | {
        id: string;
        subcategory_id: string;
    };
}

export default function SubcategoryProductsPage({ params }: SubcategoryPageProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const t = useTranslations("shop");
    const tc = useTranslations("common");

    // State for params
    const [categoryId, setCategoryId] = useState<string | null>(null);
    const [subcategoryId, setSubcategoryId] = useState<string | null>(null);

    // State
    const [category, setCategory] = useState<category | null>(null);
    const [subcategory, setSubcategory] = useState<SubCategory | null>(null);
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);
    const [totalCount, setTotalCount] = useState(0);
    const [searchQuery, setSearchQuery] = useState(searchParams.get("search") || "");
    const [isFiltering, setIsFiltering] = useState(false);

    // Filter states
    const [priceRange, setPriceRange] = useState<[number, number]>([0, 10000]);
    const [selectedMaterials, setSelectedMaterials] = useState<string[]>([]);
    const [sortBy, setSortBy] = useState<string>(searchParams.get("sort") || "newest");
    const [currentPage, setCurrentPage] = useState(Number(searchParams.get("page")) || 1);

    // UI States for collapsible sections
    const [isPriceOpen, setIsPriceOpen] = useState(true);
    const [isMaterialsOpen, setIsMaterialsOpen] = useState(true);

    // Available materials from products
    const [availableMaterials, setAvailableMaterials] = useState<{ name: string; count: number }[]>([]);

    const itemsPerPage = 12;

    // Unwrap params
    useEffect(() => {
        const unwrapParams = async () => {
            const resolvedParams = await params;
            setCategoryId(resolvedParams.id);
            setSubcategoryId(resolvedParams.subcategory_id);
        };
        unwrapParams();
    }, [params]);

    // Fetch available materials from database
    const fetchAvailableMaterials = useCallback(async () => {
        if (!categoryId) return;

        try {
            let query = supabase
                .from("products")
                .select("materials")
                .eq("category_id", categoryId)
                .eq("status", "active");

            if (subcategoryId !== "all") {
                query = query.eq("subcategory_id", subcategoryId);
            }

            const { data, error } = await query;

            if (error) throw error;

            // Count occurrences of each material
            const materialCount: Record<string, number> = {};
            data?.forEach((product) => {
                if (product.materials && Array.isArray(product.materials)) {
                    product.materials.forEach((material: string) => {
                        materialCount[material] = (materialCount[material] || 0) + 1;
                    });
                }
            });

            const materialsList = Object.entries(materialCount)
                .map(([name, count]) => ({ name, count }))
                .sort((a, b) => b.count - a.count);

            setAvailableMaterials(materialsList);
        } catch (error) {
            console.error("Error fetching materials:", error);
        }
    }, [categoryId, subcategoryId]);

    // Debounced fetch function
    const debouncedFetchProducts = useRef(
        debounce(async (
            catId: string,
            subId: string | null,
            search: string,
            price: [number, number],
            materials: string[],
            sort: string,
            page: number
        ) => {
            if (!catId) return;

            setIsFiltering(true);
            try {
                let query = supabase
                    .from("products")
                    .select(`
                        *,
                        categories(id, name),
                        subcategories(id, name),
                        product_colors(code, url_images)
                    `, { count: "exact" })
                    .eq("category_id", catId)
                    .eq("status", "active");

                if (subId && subId !== "all") {
                    query = query.eq("subcategory_id", subId);
                }

                if (search) {
                    query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%,short_description.ilike.%${search}%`);
                }

                // Price range filter
                query = query.gte("price", price[0]).lte("price", price[1]);

                // Materials filter
                if (materials.length > 0) {
                    query = query.overlaps("materials", materials);
                }

                // Apply sorting
                switch (sort) {
                    case "price_asc":
                        query = query.order("price", { ascending: true });
                        break;
                    case "price_desc":
                        query = query.order("price", { ascending: false });
                        break;
                    case "newest":
                    default:
                        query = query.order("created_at", { ascending: false });
                        break;
                }

                // Apply pagination
                const from = (page - 1) * itemsPerPage;
                const to = from + itemsPerPage - 1;
                query = query.range(from, to);

                const { data, error, count } = await query;

                if (error) throw error;

                setProducts(data as Product[] || []);
                setTotalCount(count || 0);
            } catch (error) {
                console.error("Error fetching products:", error);
                toast.error(tc("error"));
            } finally {
                setIsFiltering(false);
                setLoading(false);
            }
        }, 500)
    ).current;

    // Fetch data when dependencies change
    useEffect(() => {
        if (categoryId) {
            setLoading(true);
            debouncedFetchProducts(
                categoryId,
                subcategoryId,
                searchQuery,
                priceRange,
                selectedMaterials,
                sortBy,
                currentPage
            );
        }

        return () => {
            debouncedFetchProducts.cancel();
        };
    }, [categoryId, subcategoryId, searchQuery, priceRange, selectedMaterials, sortBy, currentPage, debouncedFetchProducts]);

    // Fetch category and subcategory details
    useEffect(() => {
        const fetchDetails = async () => {
            if (!categoryId) return;

            const [catRes, subRes] = await Promise.all([
                supabase.from("categories").select("*").eq("id", categoryId).single(),
                subcategoryId && subcategoryId !== "all"
                    ? supabase.from("subcategories").select("*").eq("id", subcategoryId).single()
                    : Promise.resolve({ data: null })
            ]);

            if (catRes.data) setCategory(catRes.data);
            if (subRes.data) setSubcategory(subRes.data);
        };

        fetchDetails();
        fetchAvailableMaterials();
    }, [categoryId, subcategoryId, fetchAvailableMaterials]);

    // Reset to page 1 when filters change
    useEffect(() => {
        setCurrentPage(1);
    }, [searchQuery, priceRange, selectedMaterials, sortBy]);

    // Update URL
    useEffect(() => {
        if (!categoryId || !subcategoryId) return;

        const params = new URLSearchParams();
        if (sortBy !== "newest") params.set("sort", sortBy);
        if (currentPage > 1) params.set("page", currentPage.toString());
        if (searchQuery) params.set("search", searchQuery);
        if (priceRange[0] > 0) params.set("minPrice", priceRange[0].toString());
        if (priceRange[1] < 10000) params.set("maxPrice", priceRange[1].toString());
        if (selectedMaterials.length > 0) params.set("materials", selectedMaterials.join(","));

        router.push(`/shop/${categoryId}/${subcategoryId}?${params.toString()}`, { scroll: false });
    }, [categoryId, subcategoryId, sortBy, currentPage, searchQuery, priceRange, selectedMaterials, router]);

    const totalPages = Math.ceil(totalCount / itemsPerPage);

    const clearAllFilters = () => {
        setSearchQuery("");
        setPriceRange([0, 10000]);
        setSelectedMaterials([]);
        setSortBy("newest");
        setCurrentPage(1);
    };

    const hasActiveFilters = searchQuery || priceRange[0] > 0 || priceRange[1] < 10000 || selectedMaterials.length > 0;

    const handleMaterialToggle = (material: string) => {
        setSelectedMaterials(prev =>
            prev.includes(material)
                ? prev.filter(m => m !== material)
                : [...prev, material]
        );
    };

    if (loading && products.length === 0) {
        return (
            <div className="min-h-[60vh] flex items-center justify-center">
                <Loader2 className="w-10 h-10 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-background">
            {/* Header */}
            <section className="relative bg-gradient-to-br from-primary/5 via-background to-background pt-32 pb-16">
                <div className="container mx-auto px-6 md:px-8 relative z-10">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="max-w-3xl mx-auto text-center"
                    >
                        <nav className="flex justify-center items-center gap-2 text-[10px] md:text-xs uppercase tracking-[0.2em] text-muted-foreground mb-6">
                            <Link href="/" className="hover:text-primary transition-colors">{tc("home")}</Link>
                            <span className="opacity-30">/</span>
                            <Link href="/shop" className="hover:text-primary transition-colors">{t("categories")}</Link>
                            <span className="opacity-30">/</span>
                            <Link href={`/shop/${categoryId}`} className="hover:text-primary transition-colors"><Translate text={category?.name || ""} /></Link>
                            <span className="opacity-30">/</span>
                            <span className="text-primary font-bold">{subcategory?.name ? <Translate text={subcategory.name} /> : t("allProducts")}</span>
                        </nav>
                        <h1 className="text-4xl md:text-6xl font-headline font-extrabold tracking-tighter text-primary mb-4">
                            {subcategory?.name ? <Translate text={subcategory.name} /> : t("allProducts")}
                        </h1>
                        <p className="text-muted-foreground text-lg">
                         </p>
                    </motion.div>
                </div>
            </section>

            {/* Products Grid */}
            <main className="container mx-auto px-6 md:px-8 py-12">
                <div className="flex flex-col lg:flex-row gap-8">
                    {/* Desktop Filters Sidebar */}
                    <aside className="hidden lg:block w-72 flex-shrink-0">
                        <div className="sticky top-28 space-y-4">
                            {/* Search */}
                            <div className="border border-border rounded-xl p-4">
                                <h3 className="font-headline font-bold text-[10px] uppercase tracking-widest text-primary mb-3 flex items-center gap-2">
                                    <Search className="h-3 w-3" />
                                    {t("search")}
                                </h3>
                                <div className="relative">
                                    <Input
                                        placeholder={t("searchPlaceholder")}
                                        className="pl-4 h-10 bg-background border-border/50 rounded-lg text-sm"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                    />
                                    {searchQuery && (
                                        <button
                                            onClick={() => setSearchQuery("")}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors"
                                        >
                                            <X className="h-3 w-3" />
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Price Range */}
                            <div className="border border-border rounded-xl p-4">
                                <button
                                    onClick={() => setIsPriceOpen(!isPriceOpen)}
                                    className="w-full flex items-center justify-between group"
                                >
                                    <div className="flex items-center gap-2">
                                        <Percent className="h-3 w-3 text-primary" />
                                        <h3 className="font-headline font-bold text-[10px] uppercase tracking-widest text-primary">
                                            {t("priceRange")}
                                        </h3>
                                    </div>
                                    {isPriceOpen ? (
                                        <ChevronUp className="h-3 w-3 text-muted-foreground group-hover:text-primary transition-colors" />
                                    ) : (
                                        <ChevronDown className="h-3 w-3 text-muted-foreground group-hover:text-primary transition-colors" />
                                    )}
                                </button>

                                {isPriceOpen && (
                                    <div className="mt-4 space-y-4">
                                        <Slider
                                            min={0}
                                            max={10000}
                                            step={100}
                                            value={priceRange}
                                            onValueChange={(value) => setPriceRange(value as [number, number])}
                                            className="w-full"
                                        />
                                        <div className="flex justify-between items-center">
                                            <div className="text-center">
                                                <p className="text-[8px] uppercase tracking-widest text-muted-foreground mb-1">Min</p>
                                                <p className="text-sm font-bold text-primary">AED {priceRange[0].toLocaleString()}</p>
                                            </div>
                                            <div className="h-px w-8 bg-border" />
                                            <div className="text-center">
                                                <p className="text-[8px] uppercase tracking-widest text-muted-foreground mb-1">Max</p>
                                                <p className="text-sm font-bold text-primary">AED {priceRange[1].toLocaleString()}</p>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Materials Filter */}
                            {availableMaterials.length > 0 && (
                                <div className="border border-border rounded-xl p-4">
                                    <button
                                        onClick={() => setIsMaterialsOpen(!isMaterialsOpen)}
                                        className="w-full flex items-center justify-between group"
                                    >
                                        <div className="flex items-center gap-2">
                                            <Filter className="h-3 w-3 text-primary" />
                                            <h3 className="font-headline font-bold text-[10px] uppercase tracking-widest text-primary">
                                                {t("materials")}
                                            </h3>
                                            {selectedMaterials.length > 0 && (
                                                <Badge variant="secondary" className="ml-2 bg-primary/10 text-primary text-[8px]">
                                                    {selectedMaterials.length}
                                                </Badge>
                                            )}
                                        </div>
                                        {isMaterialsOpen ? (
                                            <ChevronUp className="h-3 w-3 text-muted-foreground group-hover:text-primary transition-colors" />
                                        ) : (
                                            <ChevronDown className="h-3 w-3 text-muted-foreground group-hover:text-primary transition-colors" />
                                        )}
                                    </button>

                                    {isMaterialsOpen && (
                                        <div className="mt-4 space-y-2 max-h-48 overflow-y-auto">
                                            {availableMaterials.map((material) => (
                                                <div
                                                    key={material.name}
                                                    className="flex items-center justify-between p-1.5 rounded-lg hover:bg-muted/20 transition-colors cursor-pointer group"
                                                    onClick={() => handleMaterialToggle(material.name)}
                                                >
                                                    <div className="flex items-center gap-3">
                                                        <Checkbox
                                                            id={`material-${material.name}`}
                                                            checked={selectedMaterials.includes(material.name)}
                                                            onCheckedChange={() => handleMaterialToggle(material.name)}
                                                            className="data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                                                        />
                                                        <Label
                                                            htmlFor={`material-${material.name}`}
                                                            className="text-[11px] font-medium text-muted-foreground cursor-pointer group-hover:text-primary transition-colors"
                                                        >
                                                            {material.name}
                                                        </Label>
                                                    </div>
                                                    <span className="text-[9px] text-muted-foreground/50">{material.count}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Clear Filters */}
                            {hasActiveFilters && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={clearAllFilters}
                                    className="w-full text-primary hover:text-primary/80 hover:bg-primary/5 rounded-lg text-[10px] h-8"
                                >
                                    <X className="w-3 h-3 mr-1" />
                                    {t("clearFilters")}
                                </Button>
                            )}
                        </div>
                    </aside>

                    {/* Products Grid */}
                    <div className="flex-1">
                        {/* Controls Bar */}
                        <div className="flex flex-col sm:flex-row justify-between items-center gap-6 mb-8 pb-4 border-b border-border">
                            <div className="flex items-center gap-2">
                                <TrendingUp className="h-4 w-4 text-primary" />
                                <span className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                                    {isFiltering ? t("loading") : `${totalCount} ${t("productsTitle")}`}
                                </span>
                                {isFiltering && (
                                    <Loader2 className="h-3 w-3 animate-spin text-primary" />
                                )}
                            </div>

                            <div className="flex items-center gap-3">
                                {/* Sort Select */}
                                <Select value={sortBy} onValueChange={setSortBy}>
                                    <SelectTrigger className="w-[180px] h-9 text-sm rounded-xl">
                                        <SelectValue placeholder={t("sortBy")} />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="newest">{t("newest")}</SelectItem>
                                        <SelectItem value="price_asc">{t("priceAsc")}</SelectItem>
                                        <SelectItem value="price_desc">{t("priceDesc")}</SelectItem>
                                    </SelectContent>
                                </Select>

                                {/* Mobile Filter Button */}
                                <Sheet>
                                    <SheetTrigger asChild>
                                        <Button variant="outline" size="sm" className="lg:hidden gap-2 rounded-xl">
                                            <SlidersHorizontal className="h-4 w-4" />
                                            {t("filters")}
                                            {hasActiveFilters && (
                                                <Badge variant="secondary" className="ml-1 bg-primary/10 text-primary">Active</Badge>
                                            )}
                                        </Button>
                                    </SheetTrigger>
                                    <SheetContent side="left" className="w-full max-w-sm overflow-y-auto">
                                        <SheetHeader>
                                            <SheetTitle>{t("filters")}</SheetTitle>
                                        </SheetHeader>
                                        <div className="mt-6 space-y-6">
                                            <div>
                                                <h3 className="font-headline font-bold text-sm uppercase tracking-widest text-primary mb-3">{t("search")}</h3>
                                                <Input
                                                    placeholder={t("searchPlaceholder")}
                                                    value={searchQuery}
                                                    onChange={(e) => setSearchQuery(e.target.value)}
                                                />
                                            </div>
                                            <div>
                                                <h3 className="font-headline font-bold text-sm uppercase tracking-widest text-primary mb-3">{t("priceRange")}</h3>
                                                <Slider
                                                    min={0}
                                                    max={10000}
                                                    step={100}
                                                    value={priceRange}
                                                    onValueChange={(value) => setPriceRange(value as [number, number])}
                                                />
                                                <div className="flex justify-between mt-2 text-sm">
                                                    <span>AED {priceRange[0]}</span>
                                                    <span>AED {priceRange[1]}</span>
                                                </div>
                                            </div>
                                            {availableMaterials.length > 0 && (
                                                <div>
                                                    <h3 className="font-headline font-bold text-sm uppercase tracking-widest text-primary mb-3">{t("materials")}</h3>
                                                    <div className="space-y-2">
                                                        {availableMaterials.map((material) => (
                                                            <div key={material.name} className="flex items-center gap-3">
                                                                <Checkbox
                                                                    checked={selectedMaterials.includes(material.name)}
                                                                    onCheckedChange={() => handleMaterialToggle(material.name)}
                                                                />
                                                                <Label className="text-sm cursor-pointer">{material.name}</Label>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                            {hasActiveFilters && (
                                                <Button variant="ghost" onClick={clearAllFilters} className="w-full">
                                                    {t("clearFilters")}
                                                </Button>
                                            )}
                                        </div>
                                    </SheetContent>
                                </Sheet>
                            </div>
                        </div>

                        {/* Active Filters Display */}
                        {hasActiveFilters && (
                            <div className="flex flex-wrap gap-2 mb-6">
                                {searchQuery && (
                                    <Badge variant="secondary" className="gap-1 bg-primary/10 text-primary text-[9px] py-1">
                                        {t("search")}: {searchQuery}
                                        <X className="h-2.5 w-2.5 cursor-pointer" onClick={() => setSearchQuery("")} />
                                    </Badge>
                                )}
                                {selectedMaterials.map((material) => (
                                    <Badge key={material} variant="secondary" className="gap-1 bg-primary/10 text-primary text-[9px] py-1">
                                        {material}
                                        <X className="h-2.5 w-2.5 cursor-pointer" onClick={() => handleMaterialToggle(material)} />
                                    </Badge>
                                ))}
                                {(priceRange[0] > 0 || priceRange[1] < 10000) && (
                                    <Badge variant="secondary" className="gap-1 bg-primary/10 text-primary text-[9px] py-1">
                                        AED {priceRange[0]} - {priceRange[1]}
                                        <X className="h-2.5 w-2.5 cursor-pointer" onClick={() => setPriceRange([0, 10000])} />
                                    </Badge>
                                )}
                            </div>
                        )}

                        {/* Products Grid */}
                        {isFiltering ? (
                            <div className="flex items-center justify-center py-32">
                                <div className="text-center space-y-4">
                                    <Loader2 className="w-10 h-10 animate-spin text-primary mx-auto" />
                                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground animate-pulse">
                                        {t("loading")}
                                    </p>
                                </div>
                            </div>
                        ) : products.length === 0 ? (
                            <div className="text-center py-20 bg-muted/10 rounded-3xl border border-dashed border-border">
                                <Search className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
                                <h3 className="text-xl font-bold mb-2">{t("noResults")}</h3>
                                <p className="text-muted-foreground">{t("noResultsDesc")}</p>
                                {hasActiveFilters && (
                                    <Button onClick={clearAllFilters} variant="outline" className="mt-4">
                                        {t("clearFilters")}
                                    </Button>
                                )}
                            </div>
                        ) : (
                            <>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                                    {products.map((product) => (
                                        <ProductCard key={product.id} product={product} />
                                    ))}
                                </div>

                                {/* Pagination */}
                                {totalPages > 1 && (
                                    <div className="mt-12 flex justify-center">
                                        <Pagination>
                                            <PaginationContent>
                                                <PaginationItem>
                                                    <PaginationPrevious
                                                        href="#"
                                                        onClick={(e) => {
                                                            e.preventDefault();
                                                            if (currentPage > 1) setCurrentPage(currentPage - 1);
                                                        }}
                                                        className={currentPage === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                                                    />
                                                </PaginationItem>

                                                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                                                    let pageNum;
                                                    if (totalPages <= 5) {
                                                        pageNum = i + 1;
                                                    } else if (currentPage <= 3) {
                                                        pageNum = i + 1;
                                                    } else if (currentPage >= totalPages - 2) {
                                                        pageNum = totalPages - 4 + i;
                                                    } else {
                                                        pageNum = currentPage - 2 + i;
                                                    }

                                                    return (
                                                        <PaginationItem key={pageNum}>
                                                            <PaginationLink
                                                                href="#"
                                                                onClick={(e) => { e.preventDefault(); setCurrentPage(pageNum); }}
                                                                isActive={currentPage === pageNum}
                                                            >
                                                                {pageNum}
                                                            </PaginationLink>
                                                        </PaginationItem>
                                                    );
                                                })}

                                                {totalPages > 5 && currentPage < totalPages - 2 && (
                                                    <PaginationItem>
                                                        <PaginationEllipsis />
                                                    </PaginationItem>
                                                )}

                                                <PaginationItem>
                                                    <PaginationNext
                                                        href="#"
                                                        onClick={(e) => {
                                                            e.preventDefault();
                                                            if (currentPage < totalPages) setCurrentPage(currentPage + 1);
                                                        }}
                                                        className={currentPage === totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                                                    />
                                                </PaginationItem>
                                            </PaginationContent>
                                        </Pagination>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
}