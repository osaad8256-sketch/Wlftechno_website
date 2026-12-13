// app/[locale]/offers/page.tsx
"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslations } from "next-intl";
import {
  Loader2,
  Tag,
  Sparkles,
  Percent,
  ArrowRight,
  Flame,
  Search,
  X,
  Filter,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { supabase } from "@/app/[locale]/supabase-client";
import { toast } from "sonner";
import { Product } from "@/app/[locale]/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import Link from "next/link";
import { ProductCard } from "@/components/product-card";
import { debounce } from "lodash";
import FireIcon from "@/components/fireIcon";

const ITEMS_PER_PAGE = 12;

export default function OffersPage() {
  const t = useTranslations("offers");
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [isFiltering, setIsFiltering] = useState(false);

  // Filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [sortBy, setSortBy] = useState<"discount" | "price" | "name">("discount");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 10000]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string; count?: number }[]>([]);

  // UI States
  const [isCategoriesOpen, setIsCategoriesOpen] = useState(true);
  const [isPriceOpen, setIsPriceOpen] = useState(true);

  // Fetch categories from Supabase with counts
  const fetchCategories = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("categories")
        .select("id, name")
        .order("name");

      if (error) throw error;

      // Get counts for each category
      const categoriesWithCounts = await Promise.all(
        (data || []).map(async (cat) => {
          const { count } = await supabase
            .from("products")
            .select("*", { count: "exact", head: true })
            .eq("status", "active")
            .gt("discount", 0)
            .eq("category_id", cat.id);
          return { ...cat, count: count || 0 };
        })
      );

      setCategories(categoriesWithCounts);
    } catch (error) {
      console.error("Error fetching categories:", error);
    }
  }, []);

  // Debounced fetch function
  const debouncedFetchOffers = useRef(
    debounce(async (
      search: string,
      cats: string[],
      price: [number, number],
      sort: typeof sortBy,
      order: typeof sortOrder,
      page: number
    ) => {
      setIsFiltering(true);
      try {
        let query = supabase
          .from("products")
          .select(
            `
            *,
            product_colors(
              code,
              url_images
            ),
            categories(
              id,
              name
            ),
            subcategories(
              id,
              name
            )
          `,
            { count: "exact" }
          )
          .eq("status", "active")
          .gt("discount", 0);

        if (search) {
          query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%,short_description.ilike.%${search}%`);
        }

        if (cats.length > 0) {
          query = query.in("category_id", cats);
        }

        query = query.gte("price", price[0]).lte("price", price[1]);

        switch (sort) {
          case "price":
            query = query.order("price", { ascending: order === "asc" });
            break;
          case "name":
            query = query.order("name", { ascending: order === "asc" });
            break;
          case "discount":
          default:
            query = query.order("discount", { ascending: order === "asc" });
            break;
        }

        const from = (page - 1) * ITEMS_PER_PAGE;
        const to = from + ITEMS_PER_PAGE - 1;
        query = query.range(from, to);

        const { data, error, count } = await query;

        if (error) throw error;

        setProducts(data as Product[]);
        setTotalCount(count || 0);
      } catch (error) {
        console.error("Error fetching offers:", error);
        toast.error(t("error"));
      } finally {
        setIsFiltering(false);
        setLoading(false);
      }
    }, 500)
  ).current;

  // Trigger fetch when filters change
  useEffect(() => {
    setLoading(true);
    debouncedFetchOffers(searchQuery, selectedCategories, priceRange, sortBy, sortOrder, currentPage);

    return () => {
      debouncedFetchOffers.cancel();
    };
  }, [searchQuery, selectedCategories, priceRange, sortBy, sortOrder, currentPage, debouncedFetchOffers]);

  // Initial fetch
  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  // Reset to page 1 when filters change (except page)
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedCategories, priceRange, sortBy, sortOrder]);

  const totalPages = Math.ceil(totalCount / ITEMS_PER_PAGE);

  const clearAllFilters = () => {
    setSearchQuery("");
    setSelectedCategories([]);
    setPriceRange([0, 10000]);
    setSortBy("discount");
    setSortOrder("desc");
    setCurrentPage(1);
  };

  const hasActiveFilters = searchQuery || selectedCategories.length > 0 || priceRange[0] > 0 || priceRange[1] < 10000;

  const handleCategoryToggle = (categoryId: string) => {
    setSelectedCategories(prev =>
      prev.includes(categoryId)
        ? prev.filter(id => id !== categoryId)
        : [...prev, categoryId]
    );
  };

  if (loading && products.length === 0) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="w-12 h-12 animate-spin text-primary mx-auto" />
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground animate-pulse">
            Loading exclusive offers...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <section className="relative bg-gradient-to-br from-primary/10 via-background to-background pt-32 pb-16 overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-20 left-10 w-72 h-72 bg-primary/5 rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-20 right-10 w-96 h-96 bg-primary/8 rounded-full blur-3xl animate-pulse delay-1000" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-primary/3 rounded-full blur-[100px] animate-spin-slow" />
        </div>

        <div className="container mx-auto px-4 relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center max-w-3xl mx-auto"
          >
            <div className="inline-flex items-center gap-2 bg-primary/10 backdrop-blur-sm rounded-full px-4 py-1.5 mb-6 border border-primary/20">
              <FireIcon />
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">
                Limited Time
              </span>
            </div>

            <h1 className="text-4xl md:text-6xl lg:text-7xl font-headline font-extrabold tracking-tighter text-primary mb-6">
              Special{" "}
              <span className="bg-gradient-to-r from-primary to-amber-500 bg-clip-text ">
                Offers
              </span>
            </h1>

            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Discover our curated selection of premium products at exclusive discounted prices.
              Don't miss out on these limited-time deals.
            </p>

            <div className="flex items-center justify-center gap-8 mt-8">
              <div className="text-center">
                <p className="text-3xl font-black text-primary">{totalCount}</p>
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Exclusive Deals
                </p>
              </div>
              <div className="w-px h-8 bg-border" />
              <div className="text-center">
                <div className="flex items-center gap-1">
                  <Percent className="h-5 w-5 text-primary" />
                  <p className="text-3xl font-black text-primary">Up to</p>
                </div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  70% OFF
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Products Grid Section */}
      <section className="py-16 container mx-auto px-4">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Desktop Filters Sidebar - Fixed */}
          <aside className="hidden lg:block w-80 sticky top-20 flex-shrink-0 self-start">
            <div className="sticky top-28 space-y-4">
              {/* Search */}
              <div className="bg-/5 rounded-xl p-4 border border-border/30">
                <h3 className="font-headline font-bold text-[10px] uppercase tracking-widest text-primary mb-3 flex items-center gap-2">
                  <Search className="h-3 w-3" />
                  Search Offers
                </h3>
                <div className="relative">
                  <Input
                    placeholder="Search products..."
                    className="pl-4 h-10 bg-background border-border/50 rounded-lg text-sm transition-all focus:ring-2 focus:ring-primary/20"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text--foreground hover:text-primary transition-colors"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* Categories Filter - Collapsible */}
              {categories.length > 0 && (
                <div className="bg-/5 rounded-xl p-4 border border-border/30">
                  <button
                    onClick={() => setIsCategoriesOpen(!isCategoriesOpen)}
                    className="w-full flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-2">
                      <Filter className="h-3 w-3 text-primary" />
                      <h3 className="font-headline font-bold text-[10px] uppercase tracking-widest text-primary">
                        Categories
                      </h3>
                      {selectedCategories.length > 0 && (
                        <Badge variant="secondary" className="ml-2 bg-primary/10 text-primary text-[8px]">
                          {selectedCategories.length}
                        </Badge>
                      )}
                    </div>
                    {isCategoriesOpen ? (
                      <ChevronUp className="h-3 w-3 text--foreground group-hover:text-primary transition-colors" />
                    ) : (
                      <ChevronDown className="h-3 w-3 text-muted-foreground group-hover:text-primary transition-colors" />
                    )}
                  </button>

                  {isCategoriesOpen && (
                    <div className="mt-4 space-y-2 max-h-64 overflow-y-auto">
                      {categories.map((category) => (
                        <div
                          key={category.id}
                          className="flex items-center justify-between p-1.5 rounded-lg hover:bg-muted/20 transition-colors cursor-pointer group"
                          onClick={() => handleCategoryToggle(category.id)}
                        >
                          <div className="flex items-center gap-3">
                            <Checkbox
                              id={`cat-${category.id}`}
                              checked={selectedCategories.includes(category.id)}
                              onCheckedChange={() => handleCategoryToggle(category.id)}
                              className="data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                            />
                            <Label
                              htmlFor={`cat-${category.id}`}
                              className="text-[11px] font-medium text-muted-foreground cursor-pointer group-hover:text-primary transition-colors"
                            >
                              {category.name}
                            </Label>
                          </div>
                          <span className="text-[9px] text-muted-foreground/50">{category.count}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Price Range - Collapsible */}
              <div className="rounded-xl p-4 border border-border/30">
                <button
                  onClick={() => setIsPriceOpen(!isPriceOpen)}
                  className="w-full flex items-center justify-between group"
                >
                  <div className="flex items-center gap-2">
                    <Percent className="h-3 w-3 text-primary" />
                    <h3 className="font-headline font-bold text-[10px] uppercase tracking-widest text-primary">
                      Price Range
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

              {/* Active Filters */}
              {hasActiveFilters && (
                <div className="bg-muted/5 rounded-xl p-4 border border-border/30">
                  <h3 className="font-headline font-bold text-[10px] uppercase tracking-widest text-primary mb-3 flex items-center gap-2">
                    Active Filters
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {searchQuery && (
                      <Badge variant="secondary" className="gap-1 bg-primary/10 text-primary text-[9px]">
                        Search: {searchQuery}
                        <X className="h-2.5 w-2.5 cursor-pointer" onClick={() => setSearchQuery("")} />
                      </Badge>
                    )}
                    {(priceRange[0] > 0 || priceRange[1] < 10000) && (
                      <Badge variant="secondary" className="gap-1 bg-primary/10 text-primary text-[9px]">
                        AED {priceRange[0]} - {priceRange[1]}
                        <X className="h-2.5 w-2.5 cursor-pointer" onClick={() => setPriceRange([0, 10000])} />
                      </Badge>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearAllFilters}
                    className="w-full mt-3 text-primary hover:text-primary/80 hover:bg-primary/5 rounded-lg text-[10px] h-8"
                  >
                    <X className="w-3 h-3 mr-1" />
                    Clear all filters
                  </Button>
                </div>
              )}
            </div>
          </aside>

          {/* Products Grid */}
          <div className="flex-1">
            {/* Controls Bar */}
            <div className="flex flex-col w-full sm:flex-row items-center sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-border">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                  {isFiltering ? "Updating..." : `${totalCount} Offers Available`}
                </span>
                {isFiltering && (
                  <Loader2 className="h-3 w-3 animate-spin text-primary" />
                )}
              </div>

              <div className="flex items-center gap-3">
                {/* Sort Select */}
                <Select
                  value={`${sortBy}-${sortOrder}`}
                  onValueChange={(value) => {
                    const [sort, order] = value.split("-") as [typeof sortBy, typeof sortOrder];
                    setSortBy(sort);
                    setSortOrder(order);
                  }}
                >
                  <SelectTrigger className=" text-sm">
                    <SelectValue placeholder="Sort by" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="discount-desc">Highest Discount</SelectItem>
                    <SelectItem value="discount-asc">Lowest Discount</SelectItem>
                    <SelectItem value="price-asc">Price: Low to High</SelectItem>
                    <SelectItem value="price-desc">Price: High to Low</SelectItem>
                    <SelectItem value="name-asc">Name: A to Z</SelectItem>
                    <SelectItem value="name-desc">Name: Z to A</SelectItem>
                  </SelectContent>
                </Select>

                {/* Mobile Filter Button */}
                <Sheet>
                  <SheetTrigger asChild>
                    <Button variant="outline" size="sm" className="lg:hidden gap-2">
                      <SlidersHorizontal className="h-4 w-4" />
                      Filters
                      {hasActiveFilters && (
                        <Badge variant="secondary" className="ml-1 bg-primary/10 text-primary">Active</Badge>
                      )}
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="left" className="w-full max-w-sm overflow-y-auto">
                    <SheetHeader>
                      <SheetTitle>Filters</SheetTitle>
                    </SheetHeader>
                    <div className="mt-6 space-y-6">
                      <div>
                        <h3 className="font-headline font-bold text-sm uppercase tracking-widest text-primary mb-3">Search</h3>
                        <Input
                          placeholder="Search products..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                        />
                      </div>
                      {categories.length > 0 && (
                        <div>
                          <h3 className="font-headline font-bold text-sm uppercase tracking-widest text-primary mb-3">Categories</h3>
                          <ScrollArea className="h-48">
                            <div className="space-y-2">
                              {categories.map((category) => (
                                <div key={category.id} className="flex items-center gap-3">
                                  <Checkbox
                                    checked={selectedCategories.includes(category.id)}
                                    onCheckedChange={() => handleCategoryToggle(category.id)}
                                  />
                                  <Label className="text-sm cursor-pointer">{category.name}</Label>
                                </div>
                              ))}
                            </div>
                          </ScrollArea>
                        </div>
                      )}
                      <div>
                        <h3 className="font-headline font-bold text-sm uppercase tracking-widest text-primary mb-3">Price Range</h3>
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
                      {hasActiveFilters && (
                        <Button variant="ghost" onClick={clearAllFilters} className="w-full">
                          Clear all filters
                        </Button>
                      )}
                    </div>
                  </SheetContent>
                </Sheet>
              </div>
            </div>

            {/* Active Filters Display - Mobile Friendly */}
            {hasActiveFilters && (
              <div className="flex flex-wrap gap-2 mb-6 lg:hidden">
                {searchQuery && (
                  <Badge variant="secondary" className="gap-1 bg-primary/10 text-primary text-[9px] py-1">
                    Search: {searchQuery}
                    <X className="h-2.5 w-2.5 cursor-pointer" onClick={() => setSearchQuery("")} />
                  </Badge>
                )}
                {selectedCategories.map((catId) => {
                  const cat = categories.find(c => c.id === catId);
                  return cat ? (
                    <Badge key={catId} variant="secondary" className="gap-1 bg-primary/10 text-primary text-[9px] py-1">
                      {cat.name}
                      <X className="h-2.5 w-2.5 cursor-pointer" onClick={() => handleCategoryToggle(catId)} />
                    </Badge>
                  ) : null;
                })}
                {(priceRange[0] > 0 || priceRange[1] < 10000) && (
                  <Badge variant="secondary" className="gap-1 bg-primary/10 text-primary text-[9px] py-1">
                    AED {priceRange[0]} - {priceRange[1]}
                    <X className="h-2.5 w-2.5 cursor-pointer" onClick={() => setPriceRange([0, 10000])} />
                  </Badge>
                )}
              </div>
            )}

            {/* Products Grid */}
            <AnimatePresence mode="wait">
              {isFiltering ? (
                <div className="flex items-center justify-center py-32">
                  <div className="text-center space-y-4">
                    <Loader2 className="w-10 h-10 animate-spin text-primary mx-auto" />
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground animate-pulse">
                      Loading offers...
                    </p>
                  </div>
                </div>
              ) : products.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="text-center py-20 bg-muted/10 rounded-3xl border border-dashed border-border"
                >
                  <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-muted/20 mb-6">
                    <Tag className="w-10 h-10 text-muted-foreground/30" />
                  </div>
                  <h3 className="text-xl font-bold text-foreground mb-2">No results found</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Try adjusting your filters or search query
                  </p>
                  <Button onClick={clearAllFilters} variant="outline" className="mt-2">
                    Clear all filters
                  </Button>
                </motion.div>
              ) : (
                <motion.div
                  key={currentPage}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.3 }}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
                >
                  {products.map((product, index) => (
                    <motion.div
                      key={product.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, delay: Math.min(index * 0.03, 0.5) }}
                    >
                      <ProductCard product={product} />
                    </motion.div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Pagination */}
            {totalPages > 1 && !isFiltering && products.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.2 }}
                className="mt-12 flex justify-center"
              >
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
                            onClick={(e) => {
                              e.preventDefault();
                              setCurrentPage(pageNum);
                            }}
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
              </motion.div>
            )}

            {/* Bottom CTA */}
          
          </div>
        </div>
      </section>

      {/* Trust Badges Section */}
    

      <style jsx>{`
        @keyframes spin-slow {
          0% { transform: translate(-50%, -50%) rotate(0deg); }
          100% { transform: translate(-50%, -50%) rotate(360deg); }
        }
        .animate-spin-slow {
          animation: spin-slow 20s linear infinite;
        }
      `}</style>
    </div>
  );
}