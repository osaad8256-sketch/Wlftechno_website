"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { motion } from "framer-motion";
import { useRouter, useSearchParams } from "next/navigation";
import {
    Loader2,
    Search,
    X,
    TrendingUp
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
import { supabase } from "@/app/[locale]/supabase-client";
import { toast } from "sonner";
import { Product, category, SubCategory } from "@/app/[locale]/types";
import { Link } from "@/i18n/navigation";
import CategoryCard from "@/components/category_card";
import { useTranslations } from "next-intl";
import { Translate } from "@/components/Translate";

interface CategoryPageProps {
    params: Promise<{
        id: string;
    }> | {
        id: string;
    };
}

export default function CategoryDetailPage({ params }: CategoryPageProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const t = useTranslations("shop");
    const tc = useTranslations("common");

    // State for params
    const [categoryId, setCategoryId] = useState<string | null>(null);

    // State
    const [category, setCategory] = useState<category | null>(null);
    const [subcategories, setSubcategories] = useState<SubCategory[]>([]);
    const [filteredSubcategories, setFilteredSubcategories] = useState<SubCategory[]>([]);
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);
    const [totalCount, setTotalCount] = useState(0);
    const [searchQuery, setSearchQuery] = useState(searchParams.get("search") || "");
    const [debouncedSearch, setDebouncedSearch] = useState(searchQuery);

    // Filter states
    const [selectedSubcategories, setSelectedSubcategories] = useState<string[]>(
        searchParams.get("subcategories")?.split(",").filter(Boolean) || []
    );
    const [priceRange, setPriceRange] = useState<[number, number]>([0, 10000]);
    const [sortBy, setSortBy] = useState<string>(searchParams.get("sort") || "name_asc");
    const [currentPage, setCurrentPage] = useState(Number(searchParams.get("page")) || 1);
    const [isFiltering, setIsFiltering] = useState(false);
    const [isSubcategoriesOpen, setIsSubcategoriesOpen] = useState(true);

    const itemsPerPage = 12;

    // Unwrap params (Fix for Next.js 15)
    useEffect(() => {
        const unwrapParams = async () => {
            const resolvedParams = await params;
            setCategoryId(resolvedParams.id);
        };
        unwrapParams();
    }, [params]);

    // Debounce search for subcategories
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchQuery);
            setCurrentPage(1);
        }, 500);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    // Fetch category details
    const fetchCategory = useCallback(async () => {
        if (!categoryId) return;

        const { data, error } = await supabase
            .from("categories")
            .select("*")
            .eq("id", categoryId)
            .single();

        if (error) {
            console.error("Error fetching category:", error);
            toast.error(tc("error"));
            router.push("/shop");
            return;
        }
        setCategory(data);
    }, [categoryId, router, tc]);

    // Fetch subcategories
    const fetchSubcategories = useCallback(async () => {
        if (!categoryId) return;

        const { data, error } = await supabase
            .from("subcategories")
            .select("*")
            .eq("category_id", categoryId)
            .order("name");

        if (!error && data) {
            setSubcategories(data);
            setFilteredSubcategories(data);
            setLoading(false);
        }
    }, [categoryId]);

    // Filter subcategories based on search
    useEffect(() => {
        if (!subcategories.length) return;
        
        if (debouncedSearch) {
            const filtered = subcategories.filter(sub =>
                sub.name.toLowerCase().includes(debouncedSearch.toLowerCase()) 
            );
            setFilteredSubcategories(filtered);
            setTotalCount(filtered.length);
        } else {
            setFilteredSubcategories(subcategories);
            setTotalCount(subcategories.length);
        }
    }, [debouncedSearch, subcategories]);

    // Update URL when filters change
    useEffect(() => {
        if (!categoryId) return;

        const params = new URLSearchParams();
        if (selectedSubcategories.length > 0) params.set("subcategories", selectedSubcategories.join(","));
        if (sortBy !== "name_asc") params.set("sort", sortBy);
        if (currentPage > 1) params.set("page", currentPage.toString());
        if (debouncedSearch) params.set("search", debouncedSearch);

        router.push(`/shop/${categoryId}?${params.toString()}`, { scroll: false });
    }, [selectedSubcategories, sortBy, currentPage, debouncedSearch, categoryId, router]);

    // Initial data fetch
    useEffect(() => {
        if (categoryId) {
            fetchCategory();
            fetchSubcategories();
        }
    }, [categoryId, fetchCategory, fetchSubcategories]);

    // Reset page when filters change
    useEffect(() => {
        setCurrentPage(1);
    }, [selectedSubcategories, priceRange, sortBy, debouncedSearch]);

    const totalPages = Math.ceil(totalCount / itemsPerPage);
    
    // Get current page items
    const getCurrentPageItems = useMemo(() => {
        const start = (currentPage - 1) * itemsPerPage;
        const end = start + itemsPerPage;
        
        let sorted = [...filteredSubcategories];
        
        // Apply sorting
        switch (sortBy) {
            case "name_asc":
                sorted.sort((a, b) => a.name.localeCompare(b.name));
                break;
            case "name_desc":
                sorted.sort((a, b) => b.name.localeCompare(a.name));
                break;
            case "newest":
                sorted.sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
                break;
            case "oldest":
                sorted.sort((a, b) => new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime());
                break;
            default:
                sorted.sort((a, b) => a.name.localeCompare(b.name));
        }
        
        return sorted.slice(start, end);
    }, [filteredSubcategories, sortBy, currentPage, itemsPerPage]);

    const clearAllFilters = () => {
        setSelectedSubcategories([]);
        setPriceRange([0, 10000]);
        setSortBy("name_asc");
        setSearchQuery("");
        setDebouncedSearch("");
        setCurrentPage(1);
    };

    const hasActiveFilters = selectedSubcategories.length > 0 || priceRange[0] > 0 || priceRange[1] < 10000 || searchQuery;

    // Handle search input change
    const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSearchQuery(e.target.value);
    };

    // Loading state
    if (!categoryId || (loading && !category && subcategories.length === 0)) {
        return (
            <div className="min-h-[60vh] flex items-center justify-center">
                <div className="text-center space-y-4">
                    <Loader2 className="w-12 h-12 animate-spin text-primary mx-auto" />
                    <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground animate-pulse">
                        {t("loading")}
                    </p>
                </div>
            </div>
        );
    }

    // Pagination component
    const renderPagination = () => {
        if (totalPages <= 1) return null;

        const pages = [];
        const maxVisible = 5;
        let startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
        let endPage = Math.min(totalPages, startPage + maxVisible - 1);

        if (endPage - startPage + 1 < maxVisible) {
            startPage = Math.max(1, endPage - maxVisible + 1);
        }

        for (let i = startPage; i <= endPage; i++) {
            pages.push(i);
        }

        return (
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
                    
                    {startPage > 1 && (
                        <>
                            <PaginationItem>
                                <PaginationLink href="#" onClick={(e) => { e.preventDefault(); setCurrentPage(1); }}>
                                    1
                                </PaginationLink>
                            </PaginationItem>
                            {startPage > 2 && <PaginationEllipsis />}
                        </>
                    )}
                    
                    {pages.map(page => (
                        <PaginationItem key={page}>
                            <PaginationLink
                                href="#"
                                onClick={(e) => { e.preventDefault(); setCurrentPage(page); }}
                                isActive={currentPage === page}
                            >
                                {page}
                            </PaginationLink>
                        </PaginationItem>
                    ))}
                    
                    {endPage < totalPages && (
                        <>
                            {endPage < totalPages - 1 && <PaginationEllipsis />}
                            <PaginationItem>
                                <PaginationLink href="#" onClick={(e) => { e.preventDefault(); setCurrentPage(totalPages); }}>
                                    {totalPages}
                                </PaginationLink>
                            </PaginationItem>
                        </>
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
        );
    };

    return (
        <div className="min-h-screen bg-background">
            {/* Breadcrumbs */}
            <div className="container mx-auto px-6 md:px-8 pt-24">
                <nav className="flex items-center gap-2 text-[10px] md:text-xs uppercase tracking-[0.2em] text-muted-foreground mb-4">
                    <Link href="/" className="hover:text-primary transition-colors">
                        Home
                    </Link>
                    <span className="opacity-30">/</span>
                    <Link href="/shop" className="hover:text-primary transition-colors">
                        Shop
                    </Link>
                    <span className="opacity-30">/</span>
                    <span className="text-primary font-bold">{category?.name}</span>
                </nav>
            </div>

            {/* Hero Section */}
            <section className="relative bg-gradient-to-br from-primary/5 via-background to-background pt-32 pb-16 ">
                <div className="absolute top-0 right-0 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
                <div className="absolute bottom-0 left-0 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
             
                <div className="container mx-auto px-6 md:px-8 relative z-10">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.6 }}
                        className="max-w-3xl mx-auto text-center"
                    >
                        <div className="flex items-center justify-center gap-3 mb-4">
                            <div className="h-px w-8 bg-primary/30" />
                            <span className="text-xs uppercase tracking-[0.2em] text-primary font-bold">
                                {t("discover")}
                            </span>
                            <div className="h-px w-8 bg-primary/30" />
                        </div>
                        <h1 className="text-4xl md:text-6xl font-headline font-extrabold tracking-tighter text-primary mb-6">
                            <Translate text={category?.name || ""} />
                        </h1>

                    </motion.div>
                </div>
            </section>

            {/* Search and Filter Bar */}
            <div className="container mx-auto px-6 md:px-8 pt-12">
                <div className="flex flex-col md:flex-row justify-between items-center gap-6 mb-12 pb-6 border-b border-border">
                    {/* Search */}
                    <div className="relative w-full md:w-96">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder={t("searchPlaceholder")}
                            className="pl-11 h-12 rounded-xl focus:border-primary/50 transition-all duration-300"
                            value={searchQuery}
                            onChange={handleSearchChange}
                        />
                        {searchQuery && (
                            <button
                                onClick={() => {
                                    setSearchQuery("");
                                    setDebouncedSearch("");
                                }}
                                className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        )}
                    </div>

                    {/* Results count and sort */}
                    <div className="flex flex-col lg:flex-row items-center justify-between w-full md:w-auto mt-10 gap-6">
                        <div className="flex items-center gap-2">
                            <TrendingUp className="h-4 w-4 text-primary" />
                            <span className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                                {isFiltering ? t("loading") : `${totalCount} ${t("categories")}`}
                            </span>
                        </div>

                        <div className="flex items-center gap-3">
                            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                                {t("sortBy")}
                            </span>
                            <Select value={sortBy} onValueChange={setSortBy}>
                                <SelectTrigger className="w-[160px] border-border/50 rounded-xl">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="name_asc">{t("nameAsc")}</SelectItem>
                                    <SelectItem value="name_desc">{t("nameDesc")}</SelectItem>
                                    <SelectItem value="newest">{t("newest")}</SelectItem>
                                    <SelectItem value="oldest">{t("oldest")}</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                </div>

                {/* Active Filters Display */}
                {hasActiveFilters && (
                    <div className="flex flex-wrap  items-center gap-2 mb-6">
                        <span className="text-xs text-muted-foreground">{t("activeFilters")}:</span>
                        {searchQuery && (
                            <Badge variant="secondary"  className="bg-transparent text-muted-foreground border border-secondary gap-1">
                                {t("search")}: {searchQuery}
                             
                            </Badge>
                        )}
                        <Button 
                            variant="ghost" 
                            onClick={clearAllFilters}
                            className="text-xs h-7 px-2 hover:bg-muted/50"
                        >
                            <X 
                                className="h-3 w-3 cursor-pointer hover:text-destructive" 
                                onClick={() => {
                                    setSearchQuery("");
                                    setDebouncedSearch("");
                                }}
                            />
                            {t("clearAll")}
                        </Button>
                    </div>
                )}
            </div>

            {/* Subcategories Grid */}
            <main className="container mx-auto px-6 md:px-8 py-12">
                {filteredSubcategories.length === 0 ? (
                    <div className="text-center py-20 mt-5">
                        <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-muted mb-6">
                            <Search className="w-10 h-10 text-muted-foreground" />
                        </div>
                        <h3 className="text-xl font-bold mb-2">{t("noResults")}</h3>
                        <p className="text-muted-foreground mb-6">
                            {searchQuery 
                                ? t("noResultsSearch", { query: searchQuery }) 
                                : t("noSubcategories")}
                        </p>
                        {searchQuery && (
                            <Button variant={"destructive"} onClick={() => {
                                setSearchQuery("");
                                setDebouncedSearch("");
                            }}>
                                {t("clearSearch")}
                            </Button>
                        )}
                    </div>
                ) : (
                    <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                            {getCurrentPageItems.map((subCategory, index) => (
                                <CategoryCard 
                                    subcategory={subCategory}
                                    key={subCategory.id} 
                                    category={category} 
                                    type="subcategory" 
                                    index={index} 
                                />
                            ))}
                        </div>
                        
                        {/* Pagination */}
                        <div className="mt-12">
                            {renderPagination()}
                        </div>
                    </>
                )}
            </main>
        </div>
    );
}