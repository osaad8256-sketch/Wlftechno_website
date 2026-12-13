"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Loader2,
  ArrowRight,
  Search,
  Grid3x3,
  LayoutGrid,
  Sparkles,
  TrendingUp,
  Clock,
  Tag,
  Store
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
import { category } from "@/app/[locale]/types";
import { debounce } from "lodash";
import CategoryCard from "@/components/category_card";
import { useTranslations } from "next-intl";
import { Translate } from "@/components/Translate";

export default function CategoriesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations("shop");
  const tc = useTranslations("common");
  
  // State
  const [categories, setCategories] = useState<category[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState(searchParams.get("search") || "");
  const [sortBy, setSortBy] = useState<string>(searchParams.get("sort") || "name_asc");
  const [currentPage, setCurrentPage] = useState(Number(searchParams.get("page")) || 1);
  const [isFiltering, setIsFiltering] = useState(false);
  
  const itemsPerPage = 12;

  // Fetch categories with filters and pagination
  const fetchCategories = useCallback(async () => {
    setIsFiltering(true);
    setLoadingCategories(true);
    
    try {
      let query = supabase
        .from("categories")
        .select("*", { count: "exact" });

      // Apply search filter
      if (searchQuery) {
        query = query.ilike("name", `%${searchQuery}%`);
      }

      // Apply sorting
      switch (sortBy) {
        case "name_asc":
          query = query.order("name", { ascending: true });
          break;
        case "name_desc":
          query = query.order("name", { ascending: false });
          break;
        case "newest":
          query = query.order("created_at", { ascending: false });
          break;
        case "oldest":
          query = query.order("created_at", { ascending: true });
          break;
        default:
          query = query.order("name", { ascending: true });
      }

      // Apply pagination
      const from = (currentPage - 1) * itemsPerPage;
      const to = from + itemsPerPage - 1;
      query = query.range(from, to);

      const { data, error, count } = await query;

      if (error) throw error;
      
      setCategories(data as category[]);
      setTotalCount(count || 0);
    } catch (error) {
      console.error("Error fetching categories:", error);
      toast.error(tc("error"));
    } finally {
      setLoadingCategories(false);
      setIsFiltering(false);
    }
  }, [searchQuery, sortBy, currentPage, tc]);

  // Debounced search
  const debouncedSearch = useCallback(
    debounce((value: string) => {
      setSearchQuery(value);
      setCurrentPage(1);
    }, 500),
    []
  );

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    debouncedSearch(e.target.value);
  };



  // Fetch categories when dependencies change
  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const totalPages = Math.ceil(totalCount / itemsPerPage);

  // Category card component


  // Skeleton loader
  const SkeletonCard = () => (
    <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-muted/20 animate-pulse">
      <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent" />
      <div className="absolute bottom-0 left-0 right-0 p-6">
        <div className="h-6 w-32 bg-white/20 rounded mb-2" />
        <div className="h-3 w-24 bg-white/20 rounded" />
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <section className="relative bg-gradient-to-br from-primary/5 via-background to-background pt-32 pb-16">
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
              <Translate text={t("title")} />
            </h1>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              <Translate text={t("subtitle")} />
            </p>
          </motion.div>
        </div>
      </section>

      {/* Main Content */}
      <main className="container mx-auto px-6 md:px-8 py-12">
        {/* Filters Bar */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-6 mb-12 pb-6 border-b border-border">
          {/* Search */}
          <div className="relative w-full md:w-96">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t("searchPlaceholder")}
              className="pl-11 h-12  rounded-xl focus:border-primary/50 transition-all duration-300"
              defaultValue={searchQuery}
              onChange={handleSearchChange}
            />
          </div>

          {/* Results count and sort */}
          <div className="flex flex-col lg:flex-row items-center justify-between w-full md:w-auto gap-6">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              <span className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                {isFiltering ? t("loading") : `${totalCount} ${t("categories")}`}
              </span>
              {isFiltering && (
                <Loader2 className="h-3 w-3 animate-spin text-primary" />
              )}
            </div>

            <div className="flex  items-center gap-3">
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

        {/* Categories Grid */}
        {loadingCategories ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : categories.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-32 bg-muted/10 rounded-3xl border border-dashed border-border"
          >
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-muted/20 mb-6">
              <Search className="w-10 h-10 text-muted-foreground/30" />
            </div>
            <h3 className="text-xl font-bold text-foreground mb-2">{t("noResults")}</h3>
            <p className="text-sm text-muted-foreground">{t("noResultsDesc")}</p>
            {searchQuery && (
              <Button
                variant="link"
                onClick={() => {
                  setSearchQuery("");
                  setCurrentPage(1);
                }}
                className="mt-4 text-primary"
              >
                {t("clearSearch")}
              </Button>
            )}
          </motion.div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {categories.map((category, index) => (
                <CategoryCard type="category" key={category.id} category={category} index={index} />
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
      </main>
    </div>
  );
}