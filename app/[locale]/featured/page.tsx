"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
    Loader2,
    ArrowRight,
    Heart,
    X,
    SlidersHorizontal,
    Search,
    TrendingUp,
    Clock
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from "@/components/ui/sheet";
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
import { supabase } from "@/app/[locale]/supabase-client";
import { toast } from "sonner";
import { Product, category, SubCategory } from "@/app/[locale]/types";
import { ProductCard } from "@/components/product-card";
import { debounce } from "lodash";

export default function FurniturePage() {
    const router = useRouter();
    const searchParams = useSearchParams();

    // State
    const [products, setProducts] = useState<Product[]>([]);
    const [loadingProducts, setLoadingProducts] = useState(true);
    const [totalCount, setTotalCount] = useState(0);
    const [categories, setCategories] = useState<category[]>([]);
    const [subcategories, setSubcategories] = useState<SubCategory[]>([]);
    const [searchQuery, setSearchQuery] = useState(searchParams.get("search") || "");
    const [isFiltering, setIsFiltering] = useState(false);

    // Filter states
    const [selectedCategory, setSelectedCategory] = useState<string>(
        searchParams.get("category") || ""
    );
    const [selectedSubcategory, setSelectedSubcategory] = useState<string>(
        searchParams.get("subcategory") || ""
    );
    const [selectedMaterials, setSelectedMaterials] = useState<string[]>([]);
    const [selectedDesigners, setSelectedDesigners] = useState<string[]>([]);
    const [priceRange, setPriceRange] = useState<[number, number]>([0, 10000]);
    const [sortBy, setSortBy] = useState<string>(searchParams.get("sort") || "featured");
    const [currentPage, setCurrentPage] = useState(Number(searchParams.get("page")) || 1);

    const itemsPerPage = 9;

    // Get unique categories from products only
    const availableCategories = useMemo(() => {
        const categoryIds = new Set(products.map(p => p.category_id).filter(Boolean));
        return categories.filter(cat => categoryIds.has(cat.id));
    }, [products, categories]);

    // Get unique materials from products


    // Get unique designers from products



    // Fetch categories
    const fetchCategories = async () => {
        const { data } = await supabase
            .from("categories")
            .select("*")
            .order("name");
        if (data) setCategories(data);
    };

    // Fetch subcategories based on selected category
    const fetchSubcategories = async (categoryId: string) => {
        if (!categoryId) {
            setSubcategories([]);
            return;
        }
        const { data } = await supabase
            .from("subcategories")
            .select("*")
            .eq("category_id", categoryId)
            .order("name");
        if (data) setSubcategories(data);
    };

    // Debounced fetch products
    const debouncedFetchProducts = useCallback(
        debounce(async () => {
            setIsFiltering(true);
            try {
                let query = supabase
                    .from("products")
                    .select(`
            *,
            product_colors(
              code,
              url_images
            ),
            categories!inner(
              id,
              name
            ),
            subcategories(
              id,
              name
            )
          `, { count: "exact" })
                    .eq("status", "active");

                if (selectedCategory) {
                    query = query.eq("category_id", selectedCategory);
                }

                if (selectedSubcategory) {
                    query = query.eq("subcategory_id", selectedSubcategory);
                }

                if (selectedMaterials.length > 0) {
                    query = query.overlaps("materials", selectedMaterials);
                }

                if (selectedDesigners.length > 0) {
                    query = query.in("designer", selectedDesigners);
                }

                if (searchQuery) {
                    query = query.or(`name.ilike.%${searchQuery}%,description.ilike.%${searchQuery}%,short_description.ilike.%${searchQuery}%`);
                }

                query = query.gte("price", priceRange[0]).lte("price", priceRange[1]);

                switch (sortBy) {
                    case "price_asc":
                        query = query.order("price", { ascending: true });
                        break;
                    case "price_desc":
                        query = query.order("price", { ascending: false });
                        break;
                    case "newest":
                        query = query.order("created_at", { ascending: false });
                        break;
                    default:
                        query = query.order("is_featured", { ascending: false }).order("created_at", { ascending: false });
                }

                const from = (currentPage - 1) * itemsPerPage;
                const to = from + itemsPerPage - 1;
                query = query.range(from, to);

                const { data, error, count } = await query;

                if (error) throw error;

                setProducts(data as Product[]);
                setTotalCount(count || 0);
            } catch (error) {
                console.error("Error fetching products:", error);
                toast.error("Failed to fetch products");
            } finally {
                setIsFiltering(false);
                setLoadingProducts(false);
            }
        }, 800),
        [selectedCategory, selectedSubcategory, selectedMaterials, selectedDesigners, priceRange, sortBy, currentPage, searchQuery]
    );

    // Trigger fetch when filters change
    useEffect(() => {
        setLoadingProducts(true);
        debouncedFetchProducts();
        return () => debouncedFetchProducts.cancel();
    }, [debouncedFetchProducts]);

    // Update URL when filters change
    useEffect(() => {
        const params = new URLSearchParams();
        if (selectedCategory) params.set("category", selectedCategory);
        if (selectedSubcategory) params.set("subcategory", selectedSubcategory);
        if (sortBy !== "featured") params.set("sort", sortBy);
        if (currentPage > 1) params.set("page", currentPage.toString());
        if (searchQuery) params.set("search", searchQuery);

        router.push(`/featured?${params.toString()}`, { scroll: false });
    }, [selectedCategory, selectedSubcategory, sortBy, currentPage, searchQuery, router]);

    // Fetch subcategories when category changes
    useEffect(() => {
        fetchSubcategories(selectedCategory);
        setSelectedSubcategory("");
    }, [selectedCategory]);

    // Initial data fetch
    useEffect(() => {
        fetchCategories();
    }, []);

    // Reset page when filters change
    useEffect(() => {
        setCurrentPage(1);
    }, [selectedCategory, selectedSubcategory, selectedMaterials, selectedDesigners, priceRange, sortBy, searchQuery]);

    const totalPages = Math.ceil(totalCount / itemsPerPage);

    const clearAllFilters = () => {
        setSelectedCategory("");
        setSelectedSubcategory("");
        setSelectedMaterials([]);
        setSelectedDesigners([]);
        setPriceRange([0, 10000]);
        setSortBy("featured");
        setSearchQuery("");
        setCurrentPage(1);
    };

    const hasActiveFilters = selectedCategory || selectedSubcategory || selectedMaterials.length > 0 || selectedDesigners.length > 0 || priceRange[0] > 0 || priceRange[1] < 10000 || searchQuery;

    if (loadingProducts && products.length === 0) {
        return (
            <div className="min-h-[60vh] flex items-center justify-center">
                <div className="text-center space-y-4">
                    <Loader2 className="w-12 h-12 animate-spin text-primary mx-auto" />
                    <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground animate-pulse">
                        Curating masterpieces...
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen flex items-center justify-center flex-col bg-background">
            {/* Navigation */}


            <main className="pt-32 pb-24 container  px-6 md:px-8">
                {/* Category Header with Animation */}
                <motion.header
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6 }}
                    className="mb-16 md:mb-24"
                >
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
                        <div className="max-w-2xl">
                           
                            <h1 className="text-5xl md:text-7xl font-headline font-extrabold tracking-tighter text-primary leading-[0.9]">
                                Our Featured Products
                            </h1>
                        </div>

                    </div>
                </motion.header>

                <div className="flex flex-col lg:flex-row gap-8">
                    {/* Desktop Filters Sidebar */}
                    <aside className="hidden lg:block w-80 flex-shrink-0">
                        <div className="sticky top-32 space-y-8">
                            {/* Search */}
                            <div className="group">
                                <h3 className="font-headline font-bold text-[10px] uppercase tracking-widest text-primary mb-4 flex items-center gap-2">
                                    <Search className="h-3 w-3" />
                                    Search Artifacts
                                </h3>
                                <div className="relative">
                                    <Input
                                        placeholder="Search by name, description..."
                                        className="pl-4 h-12   rounded-xl text-sm focus:border-primary/50 transition-all duration-300"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                    />
                                    {searchQuery && (
                                        <button
                                            onClick={() => setSearchQuery("")}
                                            className="absolute cursor-pointer right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors"
                                        >
                                            <X className="h-4 w-4" />
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Categories - Only from available products */}
                            {availableCategories.length > 0 && (
                                <div>
                                    <h3 className="font-headline font-bold text-[10px] uppercase tracking-widest text-primary mb-4 flex items-center gap-2">
                                        Categories
                                    </h3>
                                    <div className="space-y-3">
                                        <div className="flex items-center gap-3 p-2 rounded-lg hover:bg-secondary/20 transition-colors cursor-pointer group">
                                            <Checkbox
                                                id="cat-all"
                                                checked={selectedCategory === ""}
                                                onCheckedChange={() => setSelectedCategory("")}
                                                className="data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                                            />
                                            <Label htmlFor="cat-all" className="text-[11px] font-medium text-muted-foreground cursor-pointer group-hover:text-primary transition-colors flex-1">
                                                All Categories
                                            </Label>
                                            <span className="text-[9px] text-muted-foreground">{totalCount}</span>
                                        </div>
                                        {availableCategories.map((cat) => (
                                            <div key={cat.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-secondary/20 transition-colors cursor-pointer group">
                                                <Checkbox
                                                    id={`cat-${cat.id}`}
                                                    checked={selectedCategory === cat.id}
                                                    onCheckedChange={() => setSelectedCategory(cat.id)}
                                                    className="data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                                                />
                                                <Label htmlFor={`cat-${cat.id}`} className="text-[11px] font-medium text-muted-foreground cursor-pointer group-hover:text-primary transition-colors flex-1">
                                                    {cat.name}
                                                </Label>
                                                <span className="text-[9px] text-muted-foreground/50">{products.filter(p => p.category_id === cat.id).length}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Materials - Only from available products */}
                           

                            {/* Designers - Only from available products */}
                           

                            {/* Price Range with better UI */}
                            <div>
                                <h3 className="font-headline font-bold text-[10px] uppercase tracking-widest text-primary mb-4">Price Range</h3>
                                <div className=" rounded-xl p-4 border border-secondary">
                                    <div className="space-y-6">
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
                                </div>
                            </div>

                            {/* Clear Filters */}
                            {hasActiveFilters && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={clearAllFilters}
                                    className="w-full text-primary hover:text-primary/80 hover:bg-primary/5 rounded-xl"
                                >
                                    <X className="w-4 h-4 mr-2" />
                                    Clear all filters
                                </Button>
                            )}
                        </div>
                    </aside>

                    {/* Mobile Filter Button */}
                    <div className="lg:hidden flex items-center justify-between mb-6 gap-2 ">
                        <Sheet >
                            <SheetTrigger asChild >
                                <Button variant="outline" className="gap-2 rounded-xl">
                                    <SlidersHorizontal className="w-4 h-4" />
                                    Filters
                                    {hasActiveFilters && (
                                        <Badge variant="secondary" className="ml-2 bg-primary/10 text-primary">Active</Badge>
                                    )}
                                </Button>
                            </SheetTrigger>
                            <SheetContent side="left" className="w-full max-w-sm overflow-y-auto p-4">
                                <SheetHeader>
                                    <SheetTitle>Filters</SheetTitle>
                                </SheetHeader>
                                <div className="mt-6 space-y-6">
                                    {/* Mobile filter content similar to desktop */}
                                    <div>
                                        <h3 className="font-headline font-bold text-sm uppercase tracking-widest text-primary mb-4">Categories</h3>
                                        <div className="space-y-3">
                                            {availableCategories.map((cat) => (
                                                <div key={cat.id} className="flex items-center gap-3">
                                                    <Checkbox
                                                        checked={selectedCategory === cat.id}
                                                        onCheckedChange={() => setSelectedCategory(cat.id)}
                                                    />
                                                    <Label className="text-sm">{cat.name}</Label>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    {/* Add other mobile filters similarly */}
                                </div>
                            </SheetContent>
                        </Sheet>
                        <div className="group">

                            <div className="relative">
                                <Input
                                    placeholder="Search by name, description..."
                                    className="pl-4 h-10   rounded-xl text-sm focus:border-primary/50 transition-all duration-300"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                                {searchQuery && (
                                    <button
                                        onClick={() => setSearchQuery("")}
                                        className="absolute cursor-pointer right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors"
                                    >
                                        <X className="h-4 w-4" />
                                    </button>
                                )}
                            </div>
                        </div>

                    </div>

                    {/* Product Grid */}
                    <div className="flex-grow">
                        {/* Desktop Sort & Results */}
                        <div className="hidden lg:flex justify-between items-center mb-12 pb-4">
                            <div className="flex items-center gap-3">
                                <TrendingUp className="h-4 w-4 text-primary" />
                                <span className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                                    {isFiltering ? "Updating..." : `${totalCount} Artifacts Found`}
                                </span>
                                {isFiltering && (
                                    <Loader2 className="h-3 w-3 animate-spin text-primary" />
                                )}
                            </div>

                        </div>

                        {/* Active Filters Display */}
                        <AnimatePresence>
                            {hasActiveFilters && (
                                <motion.div
                                    initial={{ opacity: 0, y: -10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -10 }}
                                    className="flex flex-wrap gap-2 mb-8"
                                >
                                    {searchQuery && (
                                        <Badge variant="secondary" className="gap-2 bg-primary/5 text-primary border-primary/20 text-[10px] font-bold uppercase tracking-widest py-1.5">
                                            Search: {searchQuery}
                                            <X className="w-3 h-3 cursor-pointer hover:text-destructive transition-colors" onClick={() => setSearchQuery("")} />
                                        </Badge>
                                    )}
                                    {selectedCategory && availableCategories.find(c => c.id === selectedCategory) && (
                                        <Badge variant="secondary" className="gap-2 bg-primary/5 text-primary border-primary/20 text-[10px] font-bold uppercase tracking-widest py-1.5">
                                            {availableCategories.find(c => c.id === selectedCategory)?.name}
                                            <X className="w-3 h-3 cursor-pointer hover:text-destructive transition-colors" onClick={() => setSelectedCategory("")} />
                                        </Badge>
                                    )}
                                    {selectedMaterials.map((material) => (
                                        <Badge key={material} variant="secondary" className="gap-2 bg-primary/5 text-primary border-primary/20 text-[10px] font-bold uppercase tracking-widest py-1.5">
                                            {material}
                                            <X className="w-3 h-3 cursor-pointer hover:text-destructive transition-colors" onClick={() => setSelectedMaterials(selectedMaterials.filter(m => m !== material))} />
                                        </Badge>
                                    ))}
                                    {(priceRange[0] > 0 || priceRange[1] < 10000) && (
                                        <Badge variant="secondary" className="gap-2 bg-primary/5 text-primary border-primary/20 text-[10px] font-bold uppercase tracking-widest py-1.5">
                                            AED {priceRange[0]} - {priceRange[1]}
                                            <X className="w-3 h-3 cursor-pointer hover:text-destructive transition-colors" onClick={() => setPriceRange([0, 10000])} />
                                        </Badge>
                                    )}
                                    <Badge
                                        variant="outline"
                                        className="cursor-pointer hover:bg-destructive/10 hover:text-destructive transition-colors text-[10px] font-bold uppercase tracking-widest py-1.5"
                                        onClick={clearAllFilters}
                                    >
                                        Clear all
                                    </Badge>
                                </motion.div>
                            )}
                        </AnimatePresence>

                        {isFiltering ? (
                            <div className="flex items-center justify-center py-32">
                                <div className="text-center space-y-4">
                                    <Loader2 className="w-10 h-10 animate-spin text-primary mx-auto" />
                                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground animate-pulse">
                                        Refining your collection...
                                    </p>
                                </div>
                            </div>
                        ) : products.length === 0 ? (
                            <motion.div
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                className="text-center py-32  rounded-3xl border border-dashed border-border"
                            >
                                <div className="inline-flex items-center justify-center w-20 h-20 rounded-full  mb-6">
                                    <Search className="w-10 h-10 text-muted-foreground" />
                                </div>
                                <p className="text-sm font-bold uppercase tracking-widest text-muted-foreground">No artifacts found</p>
                                <p className="text-[10px] text-muted-foreground/50 mt-2">Try adjusting your filters</p>
                                <Button variant="default" onClick={clearAllFilters} className="mt-6  text-[10px] font-bold uppercase tracking-widest">
                                    Reset all filters
                                </Button>
                            </motion.div>
                        ) : (
                            <>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-24">
                                    {/* First Product - Large Focus Editorial Layout */}
                                    <motion.div
                                        initial={{ opacity: 0, y: 30 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ duration: 0.6 }}
                                        className="col-span-1 md:col-span-2 group"
                                    >
                                        <Link href={`/product/${products[0].id}`}>
                                            <div className="relative bg-muted/20 aspect-[16/9] rounded-2xl overflow-hidden mb-8 transition-all duration-700 hover:shadow-2xl hover:shadow-primary/10">
                                                <Image
                                                    alt={products[0].name}
                                                    className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105"
                                                    src={products[0].main_image}
                                                    fill
                                                    priority
                                                />
                                                <div className="absolute top-6 right-6">
                                                    <button className="w-10 h-10 rounded-full bg-background/80 backdrop-blur-md flex items-center justify-center text-primary hover:bg-primary hover:text-white transition-all">
                                                        <Heart className="w-5 h-5" />
                                                    </button>
                                                </div>
                                                {products[0].discount > 0 && (
                                                    <div className="absolute top-6 left-6">
                                                        <Badge variant="destructive" className="font-bold text-[10px] px-3 py-1 rounded-full">
                                                            {products[0].discount_type === "fixed" ? `AED ${products[0].discount} OFF` : `${products[0].discount}% OFF`}
                                                        </Badge>
                                                    </div>
                                                )}
                                                <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                                            </div>
                                        </Link>
                                        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
                                            <div className="max-w-xl">
                                                <div className="flex items-center gap-4 mb-4">
                                                    <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
                                                        {products[0].categories?.name || "Artifact"}
                                                    </span>
                                                 
                                                </div>
                                                <h2 className="text-3xl md:text-5xl font-headline font-extrabold tracking-tighter text-primary mb-4 group-hover:text-primary/80 transition-colors">
                                                    {products[0].name}
                                                </h2>
                                                <p className="text-muted-foreground text-sm leading-relaxed line-clamp-2">
                                                    {products[0].short_description || products[0].description}
                                                </p>
                                            </div>
                                            <div className="flex flex-col items-start md:items-end gap-4">
                                                <div className="flex flex-col items-start md:items-end">
                                                    <span className="text-2xl font-headline font-black text-primary">
                                                        AED {products[0].price.toLocaleString()}
                                                    </span>
                                                    {products[0].discount > 0 && (
                                                        <span className="text-xs text-muted-foreground line-through">
                                                            AED {(products[0].price + products[0].discount).toLocaleString()}
                                                        </span>
                                                    )}
                                                </div>
                                                <Button className="h-12 px-8 rounded-full font-bold text-[10px] uppercase tracking-widest bg-primary text-white hover:bg-primary/90 transition-all group-hover:scale-105 shadow-lg shadow-primary/20">
                                                    Discover Artifact
                                                    <ArrowRight className="ml-2 h-3 w-3" />
                                                </Button>
                                            </div>
                                        </div>
                                    </motion.div>

                                    {/* Other Products */}
                                    {products.slice(1).map((product, idx) => (
                                        <motion.div
                                            key={product.id}
                                            initial={{ opacity: 0, y: 20 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ duration: 0.5, delay: idx * 0.1 }}
                                        >
                                            <ProductCard product={product} />
                                        </motion.div>
                                    ))}
                                </div>

                                {/* Pagination */}
                                {totalPages > 1 && (
                                    <div className="mt-16 flex justify-center">
                                        <Pagination>
                                            <PaginationContent>
                                                <PaginationItem>
                                                    <PaginationPrevious
                                                        href="#"
                                                        onClick={(e) => {
                                                            e.preventDefault();
                                                            if (currentPage > 1) setCurrentPage(currentPage - 1);
                                                        }}
                                                        className={currentPage === 1 ? "pointer-events-none opacity-50" : "hover:bg-primary/10 rounded-full"}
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
                                                                onClick={(e) => {
                                                                    e.preventDefault();
                                                                    setCurrentPage(pageNum);
                                                                }}
                                                                isActive={currentPage === pageNum}
                                                                className="rounded-full w-10 h-10"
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
                                                        className={currentPage === totalPages ? "pointer-events-none opacity-50" : "hover:bg-primary/10 rounded-full"}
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