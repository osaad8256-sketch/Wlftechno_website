"use client";
import { supabase } from "@/app/[locale]/supabase-client";
import { category, SubCategory } from "@/app/[locale]/types";
import { Loader2, ChevronRight, ChevronDown } from "lucide-react";
import { useTranslations, useLocale } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "./ui/hover-card";
import Link from "next/link";
import FireIcon from "./fireIcon";
import { useTranslate } from "@/hooks/useTranslate";
import { motion, AnimatePresence } from "framer-motion";

function CategoryText({ name }: { name: string }) {
    const locale = useLocale();
    const { translatedText, isLoading } = useTranslate(name, locale);
    return <>{isLoading ? name : translatedText}</>;
}

function CategoryLink({ category, className }: { category: category; className?: string }) {
    return (
        <Link href={`/shop/${category.id}`} className={className}>
            <CategoryText name={category.name} />
        </Link>
    );
}

function SubCategoryLink({ 
    sub, 
    categoryId, 
    className, 
    style 
}: { 
    sub: SubCategory; 
    categoryId: string; 
    className?: string; 
    style?: React.CSSProperties;
}) {
    return (
        <Link
            href={`/shop/${categoryId}/${sub.id}`}
            className={className}
            style={style}
        >
            <CategoryText name={sub.name} />
        </Link>
    );
}

export function MobileCategories({ onClose }: { onClose: () => void }) {
    const tc = useTranslations("common");
    const [categorynamesData, setCategoryNamesData] = useState<category[]>([]);
    const [loadingCategory, setLoadingCategory] = useState(true);
    const [loadingSubCategory, setLoadingSubCategory] = useState(true);
    const [subCateogryData, setSubCategoryData] = useState<SubCategory[]>([]);
    const [openCategory, setOpenCategory] = useState<string | null>(null);

    const fetchSubCategory = async () => {
        try {
            setLoadingSubCategory(true);
            const { data, error } = await supabase.from("subcategories")
                .select("name,id,category_id");
            if (error) {
                toast.error(tc("error"));
            }
            setSubCategoryData(data as SubCategory[]);
        } catch (error) {
            toast.error(tc("error"));
        } finally {
            setLoadingSubCategory(false);
        }
    };
    
    const fetchCategoryNames = async () => {
        try {
            setLoadingCategory(true);
            const { data, error } = await supabase.from("categories")
                .select("name,id");
            if (error) {
                toast.error(tc("error"));
            }
            if (data) {
                setCategoryNamesData(data as category[]);
                fetchSubCategory();
            }
        } catch (error) {
            toast.error(tc("error"));
        } finally {
            setLoadingCategory(false);
        }
    };
    
    useEffect(() => {
        fetchCategoryNames();
    }, []);

    if (loadingCategory || loadingSubCategory) {
        return (
            <div className="w-full flex items-center justify-center py-10">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="flex flex-col w-full">
            {categorynamesData.map((category) => {
                const relatedSubs = subCateogryData.filter(
                    (sub) => sub.category_id === category.id
                );
                const hasSubcategories = relatedSubs.length > 0;
                const isOpen = openCategory === category.id;

                return (
                    <div key={category.id} className="border-b border-border/50 last:border-0">
                        <div 
                            className="flex items-center justify-between py-4 cursor-pointer"
                            onClick={() => {
                                if (hasSubcategories) {
                                    setOpenCategory(isOpen ? null : category.id);
                                }
                            }}
                        >
                            {hasSubcategories ? (
                                <span className="text-[15px] font-medium text-foreground hover:text-primary transition-colors">
                                    <CategoryText name={category.name} />
                                </span>
                            ) : (
                                <Link 
                                    href={`/shop/${category.id}`} 
                                    onClick={onClose}
                                    className="text-[15px] font-medium text-foreground hover:text-primary transition-colors w-full block"
                                >
                                    <CategoryText name={category.name} />
                                </Link>
                            )}
                            
                            {hasSubcategories && (
                                <div className="text-muted-foreground">
                                    {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                                </div>
                            )}
                        </div>
                        
                        <AnimatePresence>
                            {isOpen && hasSubcategories && (
                                <motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: "auto", opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    className="overflow-hidden "
                                >
                                    <div className="flex flex-col px-4 py-2 space-y-1">
                                      
                                        {relatedSubs.map((sub) => (
                                            <Link
                                                key={sub.id}
                                                href={`/shop/${category.id}/${sub.id}`}
                                                onClick={onClose}
                                                className="py-2.5 text-sm  transition-colors"
                                            >
                                                <CategoryText name={sub.name} />
                                            </Link>
                                        ))}
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                );
            })}
        </div>
    );
}

export function Categories() {
    const tc = useTranslations("common");
    const t = useTranslations("header");
    const [categorynamesData, setCategoryNamesData] = useState<category[]>([]);
    const [loadingCategory, setLoadingCategory] = useState(true);
    const [loadingSubCategory, setLoadingSubCategory] = useState(true);
    const [subCateogryData, setSubCategoryData] = useState<SubCategory[]>([]);
    
    const fetchSubCategory = async () => {
        try {
            setLoadingSubCategory(true);
            const { data, error } = await supabase.from("subcategories")
                .select("name,id,category_id");
            if (error) {
                toast.error(tc("error"));
            }
            setSubCategoryData(data as SubCategory[]);
        } catch (error) {
            toast.error(tc("error"));
        } finally {
            setLoadingSubCategory(false);
        }
    };
    
    const fetchCategoryNames = async () => {
        try {
            setLoadingCategory(true);
            const { data, error } = await supabase.from("categories")
                .select("name,id")
                .limit(8);
            if (error) {
                toast.error(tc("error"));
            }
            if (data) {
                setCategoryNamesData(data as category[]);
                fetchSubCategory();
            }
        } catch (error) {
            toast.error(tc("error"));
        } finally {
            setLoadingCategory(false);
        }
    };
    
    useEffect(() => {
        fetchCategoryNames();
    }, []);
    
    if (loadingCategory || loadingSubCategory) {
        return (
            <div className="w-full flex items-center justify-center">
                <Loader2 className="w-15 h-15 animate-spin text-primary" />
            </div>
        );
    }
    
    return (
        <div className="hidden lg:flex w-full justify-between items-center border-t h-15 p-5">
            <Link href={"/offers"} className="font-bold uppercase text-primary flex items-center">
                {t("Offers")}<FireIcon className="w-8 h-8" primaryColor="#ff6b00" />
            </Link>
            
            {categorynamesData.map((category) => {
                const relatedSubs = subCateogryData.filter(
                    (sub) => sub.category_id === category.id
                );
                
                const hasSubcategories = relatedSubs.length > 0;
                
                if (!hasSubcategories) {
                    return (
                        <CategoryLink
                            key={category.id}
                            category={category}
                            className="cursor-pointer hover:text-primary transition-colors"
                        />
                    );
                }
                
                return (
                    <HoverCard key={category.id} openDelay={100} closeDelay={100}>
                        <HoverCardTrigger asChild>
                            <div>
                                <CategoryLink
                                    category={category}
                                    className="cursor-pointer hover:text-primary transition-colors"
                                />
                            </div>
                        </HoverCardTrigger>
                        <HoverCardContent
                            className="w-60"
                            side="bottom"
                            align="start"
                            sideOffset={5}
                        >
                            <div className="flex flex-col">
                                {relatedSubs.map((sub, index) => (
                                    <div key={sub.id} className="flex flex-col">
                                        <SubCategoryLink
                                            sub={sub}
                                            categoryId={category.id}
                                            className="py-1 hover:text-primary cursor-pointer transition-colors"
                                            style={{ minHeight: '44px' }}
                                        />
                                        {index !== relatedSubs.length - 1 && (
                                            <div className="h-px bg-border my-1" />
                                        )}
                                    </div>
                                ))}
                            </div>
                        </HoverCardContent>
                    </HoverCard>
                );
            })}
            
            <Link href={"/auctions"} className="font-bold uppercase text-primary flex items-center">
                {t("auctions")}<FireIcon className="w-8 h-8" primaryColor="#ff6b00" />
            </Link>
        </div>
    );
}