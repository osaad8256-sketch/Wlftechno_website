"use client";

import { Link } from "@/i18n/navigation";
import { useTranslations, useLocale } from "next-intl";
import { Search, Heart, User, Menu, X, ShoppingBag, Settings, LogOut, Package, Tag, Layers, Gavel, ChevronRight, Sparkles } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import LocaleSwitcher from "./locale-switcher";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/app/[locale]/supabase-client";
import { Skeleton } from "./ui/skeleton";
import { useShopCart } from "@/context/shop-cart-context";
import { toast } from "sonner";
import { SearchType } from "@/app/[locale]/types";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { useIsMobile } from "@/hooks/use-mobile";
import { MobileCategories } from "./categories";
import { useSiteSettings } from "@/context/site-settings-context";

export default function Header() {
  const router = useRouter();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isVisible, setIsVisible] = useState(true); // State for header visibility
  const [lastScrollY, setLastScrollY] = useState(0); // Track last scroll position
  const [loadingUser, setLoadingUser] = useState(true);
  const [user, setUser] = useState<any>();
  const [search, setSearch] = useState("");
  const [showResults, setShowResults] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const locale = useLocale();
  const t = useTranslations("header");
  const { cartItemCount, favoriteCount } = useShopCart();
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [searchData, setSearchData] = useState<SearchType[]>([]);
  const isMobile = useIsMobile();
  const settings = useSiteSettings();
  // Handle scroll direction and header visibility
useEffect(() => {
  if (isMobile) {
    setIsVisible(true);
    return;
  }

  const handleScroll = () => {
    const currentScrollY = window.scrollY;

    setIsScrolled(currentScrollY > 10);

    setIsVisible((prev) => {
      if (currentScrollY > lastScrollY && currentScrollY > 100) {
        return false; // hide on scroll down
      }

      if (currentScrollY < lastScrollY) {
        return true; // show on scroll up
      }

      return prev;
    });

    setLastScrollY(currentScrollY);
  };

  window.addEventListener("scroll", handleScroll, { passive: true });

  return () => {
    window.removeEventListener("scroll", handleScroll);
  };
}, [lastScrollY, isMobile]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowResults(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const fetchUser = async () => {
    setLoadingUser(true);
    const { data } = await supabase.auth.getUser();
    if (data) {
      setUser(data.user);
    }
    setLoadingUser(false);
  };

  const handleSearch = async () => {
    if (!search.trim()) {
      setSearchData([]);
      return;
    }
    try {
      setLoadingSearch(true);
      const { data, error } = await supabase.rpc("search_all", {
        search_query: search.toLowerCase().trim(),
      });
      if (error) {
        toast.error("something went wrong while fetching your results");
      }
      setSearchData(data as SearchType[]);
      setShowResults(true);
    } catch (error) {
      toast.error("something went wrong while fetching your results");
    } finally {
      setLoadingSearch(false);
    }
  };

  useEffect(() => {
    fetchUser();
  }, []);

  useEffect(() => {
    const delayDebounce = setTimeout(() => {
      if (search.length > 0) {
        handleSearch();
      } else {
        setSearchData([]);
        setShowResults(false);
      }
    }, 800);
    return () => clearTimeout(delayDebounce);
  }, [search]);

  useEffect(() => {
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
    });
    return () => {
      listener.subscription.unsubscribe();
    };

  }, []);

  const getTypeConfig = (type: string) => {
    switch (type) {
      case "product":
        return {
          icon: Package,
          label: "Product",
          color: "from-blue-500 to-blue-600",
          textColor: "text-blue-600",
          borderColor: "border-blue-200",
          hoverColor: "hover:bg-blue-50",
        };
      case "category":
        return {
          icon: Tag,
          label: "Category",
          color: "from-emerald-500 to-emerald-600",
          textColor: "text-emerald-600",
          borderColor: "border-emerald-200",
          hoverColor: "hover:bg-emerald-50",
        };
      case "subcategory":
        return {
          icon: Layers,
          label: "Subcategory",
          color: "from-purple-500 to-purple-600",
          textColor: "text-purple-600",
          borderColor: "border-purple-200",
          hoverColor: "hover:bg-purple-50",
        };
      case "auction":
        return {
          icon: Gavel,
          label: "Auction",
          color: "from-orange-500 to-orange-600",
          textColor: "text-orange-600",
          borderColor: "border-orange-200",
          hoverColor: "hover:bg-orange-50",
        };
      default:
        return {
          icon: Package,
          label: "Item",
          color: "from-gray-500 to-gray-600",
          textColor: "text-gray-600",
          borderColor: "border-gray-200",
          hoverColor: "hover:bg-gray-50",
        };
    }
  };

  const getItemLink = (item: SearchType) => {
    switch (item.type) {
      case "product":
        return `/shop/product/${item.id}`;
      case "category":
        return `/shop?category=${item.id}`;
      case "subcategory":
        return `/shop?subcategory=${item.id}`;
      case "auction":
        return `/auctions/${item.id}`;
      default:
        return `/shop`;
    }
  };

  const handleItemClick = (item: SearchType) => {
    setShowResults(false);
    setSearch("");
    setSearchData([]);
    router.push(getItemLink(item));
  };

  const groupedResults = {
    products: searchData.filter(item => item.type === "product"),
    categories: searchData.filter(item => item.type === "category"),
    subcategories: searchData.filter(item => item.type === "subcategory"),
    auctions: searchData.filter(item => item.type === "auction"),
  };

  const hasResults = Object.values(groupedResults).some(arr => arr.length > 0);

  const SearchResultCard = ({ item }: { item: SearchType }) => {
    const config = getTypeConfig(item.type);
    const Icon = config.icon;

    return (
      <button
        onClick={() => handleItemClick(item)}
        className={cn(
          "w-full flex items-center gap-4  rounded-xl transition-all duration-200",
          config.hoverColor,
          "group relative overflow-hidden"
        )}
      >
        {/* Image Container */}
        <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-gradient-to-br shadow-md flex-shrink-0">
          {item.image ? (
            <>
              <Image
                src={item.image}
                alt={item.title}
                fill
                className="object-cover transition-transform duration-300 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
            </>
          ) : (
            <div className={cn("w-full h-full flex items-center justify-center")}>
              <Icon className={cn("h-6 w-6", config.textColor)} />
            </div>
          )}
        </div>
        {/* Content */}
        <div className="flex-1 text-left">
          <div className="flex items-center gap-2 mb-1">
            <span className={cn("text-xs font-bold uppercase tracking-wider", config.textColor)}>
              {config.label}
            </span>
            {item.type === "product" && item.price && (
              <Badge variant="secondary" className="text-[9px] bg-primary/10 text-primary">
                In Stock
              </Badge>
            )}
            {item.type === "auction" && (
              <Badge variant="secondary" className="text-[9px] bg-orange-500/10 text-orange-600">
                Live Now
              </Badge>
            )}
          </div>
          <p className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-1">
            {item.title}
          </p>
          {item.price && (
            <p className="text-xs font-bold text-primary mt-1">
              AED {item.price.toLocaleString()}
            </p>
          )}
        </div>

        {/* Arrow Icon */}
        <div className="opacity-0 group-hover:opacity-100 transition-opacity">
          <div className="w-8 h-8 rounded-full bg-background shadow-md flex items-center justify-center">
            <ChevronRight className={cn("h-4 w-4", config.textColor)} />
          </div>
        </div>
      </button>
    );
  };

  const SectionHeader = ({ title, count, icon: Icon, }: { title: string; count: number; icon: any; }) => (
    <div className="flex items-center justify-between mb-3 px-2">
      <div className="flex items-center gap-2">
        <div className={cn("w-1 h-5 rounded-full",)} />
        <Icon className={cn("h-4 w-4",)} />
        <span className="text-[11px] font-black uppercase tracking-wider text-foreground/70">
          {title}
        </span>
        <Badge variant="secondary" className="text-[9px] bg-muted/50">
          {count}
        </Badge>
      </div>
      {count > 3 && (
        <Button
          onClick={() => {
            router.push(`/shop?search=${encodeURIComponent(search)}&type=${title.toLowerCase()}`);
            setShowResults(false);
          }}
          className="text-[9px]  font-bold uppercase tracking-wider text-primary cursor-pointer hover:underline"
        >
          View All
        </Button>
      )}
    </div>
  );

  return (
    <motion.header
      initial={{ y: 0 }}
      animate={{ y: isVisible ? 0 : -100 }}
      transition={{ duration: 0.3, ease: "easeInOut" }}
      className={cn(
        "sticky top-0 z-50 transition-all duration-300 ",
        isScrolled
          ? "border-b bg-background/95 backdrop-blur-xl shadow-sm"
          : "bg-background/95"
      )}
      style={{ height: isScrolled ? "64px" : "80px" }}
    >
      <div className="flex justify-between items-center w-full px-4 h-full">
        <div className="w-full flex h-full items-center justify-between gap-4">
          {/* Logo */}
          <div className="flex items-center justify-center gap-3">
            <Link
              href="/"
              className="relative w-16 h-16 flex items-center justify-center rounded-full overflow-hidden " // Added background fallback
            >
              <Image
                src="/favicon.ico"
                alt="logo"
                fill
                sizes="50px"
                className="object-cover"
                priority
              />
            </Link>
            <p className="font-bold uppercase    tracking-wide lg:text-lg cursor-pointer" onClick={() => router.push("/")}>{isMobile ? "WT" : "WOLF TECHNO"}</p> {/* Added text-lg for better proportion */}
          </div>
          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center space-x-8 text-sm font-semibold uppercase tracking-wider">
            <Link href="/shop" className="transition-colors hover:text-primary relative group">
              {t("shop")}
              <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-primary transition-all group-hover:w-full"></span>
            </Link>
            {settings.auctions && (
              <Link href="/auctions" className="transition-colors hover:text-primary relative group">
                {t("auctions")}
                <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-primary transition-all group-hover:w-full"></span>
              </Link>
            )}
            {settings.wallet && (
              <Link href="/wallet" onClick={() => setIsMenuOpen(false)} className="transition-colors hover:text-primary relative group">
                {t("wallets")}
                <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-primary transition-all group-hover:w-full"></span>
              </Link>
            )}
            {settings.gift_cards && (
              <Link href="/gift-cards" onClick={() => setIsMenuOpen(false)} className="transition-colors hover:text-primary relative group">
                {t("giftCard")}
                <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-primary transition-all group-hover:w-full"></span>
              </Link>
            )}
          </nav>

          {/* Search Bar - Desktop */}
          <div className="hidden md:flex flex-1 max-w-xl mx-4 relative" ref={searchRef}>
            <div className="relative w-full group">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors z-10" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onFocus={() => searchData.length > 0 && setShowResults(true)}
                type="search"
                placeholder={t("search")}
                className="w-full pl-10 pr-4 h-11 bg-secondary/20 focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:bg-background transition-all rounded-xl text-sm border-border/50"
              />
              {search && (
                <button
                  onClick={() => setSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Search Results Dropdown */}
            <AnimatePresence>
              {showResults && (
                <motion.div
                  initial={{ opacity: 0, y: -10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.95 }}
                  transition={{ duration: 0.2 }}
                  className="absolute top-full left-0 right-0 mt-2 bg-background border border-border rounded-2xl shadow-2xl overflow-hidden z-50 max-h-[80vh] overflow-y-auto"
                >
                  {loadingSearch ? (
                    <div className="p-12 text-center">
                      <div className="flex flex-col items-center justify-center gap-3">
                        <div className="relative">
                          <div className="w-10 h-10 border-2 border-primary/20 border-t-primary rounded-full animate-spin" />
                          <Sparkles className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-4 w-4 text-primary animate-pulse" />
                        </div>
                        <p className="text-xs font-medium text-muted-foreground">Searching for "{search}"...</p>
                      </div>
                    </div>
                  ) : !hasResults ? (
                    <div className="p-12 text-center">
                      <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-muted/20 flex items-center justify-center">
                        <Search className="h-8 w-8 text-muted-foreground/40" />
                      </div>
                      <p className="text-base font-semibold text-foreground mb-1">No results found</p>
                      <p className="text-xs text-muted-foreground">We couldn't find anything for "{search}"</p>
                      <p className="text-[10px] text-muted-foreground/60 mt-2">Try different keywords or check your spelling</p>
                    </div>
                  ) : (
                    <div className="divide-y divide-border">
                      {/* Products Section */}
                      {groupedResults.products.length > 0 && (
                        <div className="p-4">
                          <SectionHeader
                            title="Products"
                            count={groupedResults.products.length}
                            icon={Package}
                          />
                          <div className="space-y-2">
                            {groupedResults.products.slice(0, 4).map((item) => (
                              <SearchResultCard key={item.id} item={item} />
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Categories Section */}
                      {groupedResults.categories.length > 0 && (
                        <div className="p-4">
                          <SectionHeader
                            title="Categories"
                            count={groupedResults.categories.length}
                            icon={Tag}
                          />
                          <div className="space-y-2">
                            {groupedResults.categories.map((item) => (
                              <SearchResultCard key={item.id} item={item} />
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Subcategories Section */}
                      {groupedResults.subcategories.length > 0 && (
                        <div className="p-4">
                          <SectionHeader
                            title="Subcategories"
                            count={groupedResults.subcategories.length}
                            icon={Layers}
                          />
                          <div className="space-y-2">
                            {groupedResults.subcategories.map((item) => (
                              <SearchResultCard key={item.id} item={item} />
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Auctions Section */}
                      {groupedResults.auctions.length > 0 && (
                        <div className="p-4">
                          <SectionHeader
                            title="Auctions"
                            count={groupedResults.auctions.length}
                            icon={Gavel}
                          />
                          <div className="space-y-2">
                            {groupedResults.auctions.slice(0, 4).map((item) => (
                              <SearchResultCard key={item.id} item={item} />
                            ))}
                          </div>
                        </div>
                      )}

                      {/* View All Results Footer */}
                      {searchData.length > 0 && (
                        <div className="p-3 bg-muted/10 border-t border-border">
                          <button
                            onClick={() => {
                              router.push(`/shop?search=${encodeURIComponent(search)}`);
                              setShowResults(false);
                              setSearch("");
                            }}
                            className="w-full text-center py-2 text-xs font-bold uppercase tracking-wider text-primary hover:underline flex items-center justify-center gap-2"
                          >
                            View All {searchData.length} Results
                            <ChevronRight className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Actions */}
          <div className="flex items-center space-x-1 sm:space-x-3">
            <Button
              variant="ghost"

              className="md:hidden hover:bg-muted/30 rounded-full transition-colors"
              onClick={() => setIsSearchOpen(!isSearchOpen)}
            >
              <Search className="h-5 w-5" />
            </Button>

            <div className="hidden sm:block">
              <LocaleSwitcher />
            </div>

            <div className="flex items-center gap-1 sm:gap-2">
              <Button variant="ghost" size="icon" className="hover:bg-muted/30 rounded-full relative group" asChild>
                <Link href="/favorites">
                  <Heart className="h-10 w-10 group-hover:scale-110 transition-transform" />
                  {favoriteCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[1.125rem] h-[1.125rem] px-0.5 bg-primary text-[10px] font-bold text-primary-foreground flex items-center justify-center rounded-full border-2 border-background">
                      {favoriteCount > 99 ? "99+" : favoriteCount}
                    </span>
                  )}
                </Link>
              </Button>

              <Button variant="ghost" size="icon" className="hover:bg-muted/30 rounded-full relative group" asChild>
                <Link href="/cart">
                  <ShoppingBag className="h-5 w-5 group-hover:scale-110 transition-transform" />
                  {cartItemCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[1.125rem] h-[1.125rem] px-0.5 bg-primary text-[10px] font-bold text-primary-foreground flex items-center justify-center rounded-full border-2 border-background">
                      {cartItemCount > 99 ? "99+" : cartItemCount}
                    </span>
                  )}
                </Link>
              </Button>

              {loadingUser ? (
                <Skeleton className="w-20 h-10 rounded-xl" />
              ) : user ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="hover:bg-muted/30 rounded-full transition-colors">
                      <User className="h-5 w-5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56 p-2">
                    <DropdownMenuLabel className="font-normal flex items-center gap-3">
                      <div className="relative h-10 w-10 overflow-hidden rounded-full border border-border shadow-sm">
                        {user.user_metadata.avatar_url ? (
                          <img
                            src={user.user_metadata.avatar_url}
                            alt={user.email || "User Avatar"}
                            className="object-cover "
                          />
                        ) : (
                          <div className="flex h-full  items-center justify-center bg-muted">
                            <User className="h-5 w-5 text-muted-foreground" />
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col flex-1 min-w-0 space-y-1">
                        <p className="text-sm font-medium truncate">
                          {user.email?.split("@")[0]}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {user.email}
                        </p>
                      </div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild className="cursor-pointer">
                      <Link href="/profile">
                        <User className="mr-2 h-4 w-4" />
                        <span>{t("account")}</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild className="cursor-pointer">
                      <Link href="/orders">
                        <ShoppingBag className="mr-2 h-4 w-4" />
                        <span>My Orders</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive cursor-pointer"
                      onClick={async () => {
                        await supabase.auth.signOut();
                        router.push("/log-in")
                        toast.success("Logged out successfully");
                      }}
                    >
                      <LogOut className="mr-2 h-4 w-4" />
                      <span>{t("logout")}</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <Button asChild className="shadow-lg shadow-primary/20 hidden md:flex rounded-full px-5">
                  <Link href="/log-in">Sign in</Link>
                </Button>
              )}
            </div>

            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden hover:bg-muted/30 rounded-full"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
            >
              {isMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </Button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <AnimatePresence>
          {isSearchOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="lg:hidden overflow-hidden pb-4 absolute top-full left-0 right-0 bg-background border-b border-border px-4 block"
            >
              <div className="relative w-full group">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  type="search"
                  placeholder={t("search")}
                  className="w-full pl-10 pr-4 h-11 bg-secondary/20 rounded-xl"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed inset-0 z-50 bg-background md:hidden pt-8 px-6 overflow-y-auto"
          >
            <div className="flex flex-col h-full min-h-screen pb-20">
              <div className="flex items-center justify-between mb-8">
                <span className="text-2xl font-bold">Menu</span>
                <X className="cursor-pointer text-foreground w-6 h-6" onClick={() => setIsMenuOpen(false)} />
              </div>
              
              <div className="flex-1">
                <MobileCategories onClose={() => setIsMenuOpen(false)} />
                
                <div className="mt-8 space-y-0">
                  <div className="border-b border-border/50 py-4">
                    <Link href="/" onClick={() => setIsMenuOpen(false)} className="text-[15px] font-medium hover:text-primary transition-colors block">
                      {t("home")}
                    </Link>
                  </div>
                  <div className="border-b border-border/50 py-4">
                    <Link href="/shop" onClick={() => setIsMenuOpen(false)} className="text-[15px] font-medium hover:text-primary transition-colors block">
                      {t("shop")}
                    </Link>
                  </div>
                  {settings.auctions && (
                    <div className="border-b border-border/50 py-4">
                      <Link href="/auctions" onClick={() => setIsMenuOpen(false)} className="text-[15px] font-medium hover:text-primary transition-colors block">
                        {t("auctions")}
                      </Link>
                    </div>
                  )}
                  {settings.wallet && (
                    <div className="border-b border-border/50 py-4">
                      <Link href="/wallet" onClick={() => setIsMenuOpen(false)} className="text-[15px] font-medium hover:text-primary transition-colors block">
                        {t("wallets")}
                      </Link>
                    </div>
                  )}
                  {settings.gift_cards && (
                    <div className="border-b border-border/50 py-4">
                      <Link href="/gift-cards" onClick={() => setIsMenuOpen(false)} className="text-[15px] font-medium hover:text-primary transition-colors block">
                        {t("giftCard")}
                      </Link>
                    </div>
                  )}
                </div>
              </div>
              <div className="mt-auto pb-10 space-y-6">
                <div className="flex items-center justify-between border-t pt-6">
                  <span className="text-sm font-medium text-muted-foreground">{t("localeSwitcher.title")}</span>
                  <LocaleSwitcher />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  {!user && (
                    <>
                      <Button><Link href={`/log-in?returnto=${window.location.href}`}>Sign in</Link></Button>
                      <Button asChild className="w-full shadow-lg shadow-primary/20">
                        <Link href="/sign-up">{t("register")}</Link>
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}