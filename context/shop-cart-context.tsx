"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/app/[locale]/supabase-client";
import type { Product, SelectionType } from "@/app/[locale]/types";
import { buildCartSnapshotFromSelection } from "@/lib/shop/snapshot";
import {
  lineKey,
  readCart,
  readFavorites,
  writeCart,
  writeFavorites,
} from "@/lib/shop/storage";
import type { CartLine, FavoriteEntry } from "@/lib/shop/types";

type DbCartRow = {
  id: string;
  cart_id: string;
  product_id: string | null;
  collection_id: string | null;
  quantity: number;
  variant_id: string | null;
  color_id: string | null;
  selection_type: SelectionType;
  unit_price_snapshot: number;
  snapshot: any;
  created_at: string;
  updated_at: string;
};

function newClientLineId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `ln_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

function ensureUnitPrice(snapshot: any, fallbackPrice?: number): number {
  if (typeof snapshot?.unitPrice === 'number' && !isNaN(snapshot.unitPrice) && snapshot.unitPrice > 0) {
    return snapshot.unitPrice;
  }
  if (typeof snapshot?.basePrice === 'number' && !isNaN(snapshot.basePrice) && snapshot.basePrice > 0) {
    return snapshot.basePrice;
  }
  if (typeof fallbackPrice === 'number' && !isNaN(fallbackPrice) && fallbackPrice > 0) {
    return fallbackPrice;
  }
  console.warn('[cart] Missing valid unit price, using 0 as fallback', { snapshot, fallbackPrice });
  return 0;
}

async function getOrCreateCart(userId: string): Promise<string> {
  const { data: existingCart } = await supabase
    .from("carts")
    .select("*")
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();

  if (existingCart) {
    return existingCart.id;
  }

  const { data: newCart, error } = await supabase
    .from("carts")
    .insert({ user_id: userId, status: "active" })
    .select("id")
    .single();

  if (error) throw error;
  return newCart.id;
}

async function fetchProductsForCart(
  productIds: string[]
): Promise<Map<string, Product>> {
  if (productIds.length === 0) return new Map();
  const { data, error } = await supabase
    .from("products")
    .select(
      `*,
      categories(id, name),
      subcategories(id, name),
      product_colors(id, name, code, url_images, price, stock),
      variants(id, name, sup_title, price, stock, image_url)`
    )
    .in("id", productIds);
  if (error || !data) return new Map();
  const map = new Map<string, Product>();
  for (const p of data as Product[]) {
    map.set(p.id, p);
  }
  return map;
}

function cartLineKey(line: {
  productId: string | null;
  collectionId?: string | null;
  variantId: string | null;
  colorId: string | null;
  selectionType: SelectionType;
}): string {
  if (line.selectionType === "collection" && line.collectionId) {
    return `collection:${line.collectionId}`;
  }
  return `${line.productId}|${line.variantId ?? ""}|${line.colorId ?? ""}`;
}

function dbRowToCartLine(row: DbCartRow, product?: Product): CartLine | null {
  if (row.selection_type === "collection" && row.collection_id) {
    if (!row.snapshot) return null;
    return {
      clientLineId: row.id,
      remoteId: row.id,
      productId: null,
      collectionId: row.collection_id,
      quantity: row.quantity,
      variantId: null,
      colorId: null,
      selectionType: "collection",
      snapshot: row.snapshot,
      vate: row.snapshot.vate || 0,
    };
  }

  if (!product) return null;
  
  const snapshot = buildCartSnapshotFromSelection(product, {
    variant: product.variants?.find((v) => v.id === row.variant_id) || null,
    color: product.product_colors?.find((c) => c.id === row.color_id) || null,
  });

  return {
    clientLineId: row.id,
    remoteId: row.id,
    productId: row.product_id,
    collectionId: null,
    quantity: row.quantity,
    variantId: row.variant_id,
    colorId: row.color_id,
    selectionType: row.selection_type,
    snapshot,
    vate: product.vate || 0,
  } as CartLine;
}

async function fetchCartItems(cartId: string): Promise<DbCartRow[]> {
  const { data, error } = await supabase
    .from("cart_items")
    .select("*")
    .eq("cart_id", cartId);

  if (error) throw error;
  return (data || []) as DbCartRow[];
}

function mergeRemoteAndLocal(
  remote: DbCartRow[],
  local: CartLine[]
): Map<
  string,
  { 
    productId: string | null; 
    collectionId: string | null;
    variantId: string | null; 
    colorId: string | null; 
    selectionType: SelectionType;
    quantity: number;
    unitPriceSnapshot: number;
    snapshot?: any;
  }
> {
  const map = new Map<
    string,
    {
      productId: string | null;
      collectionId: string | null;
      variantId: string | null;
      colorId: string | null;
      selectionType: SelectionType;
      quantity: number;
      unitPriceSnapshot: number;
      snapshot?: any;
    }
  >();

  for (const r of remote) {
    const k = cartLineKey({
      productId: r.product_id,
      collectionId: r.collection_id,
      variantId: r.variant_id,
      colorId: r.color_id,
      selectionType: r.selection_type,
    });
    map.set(k, {
      productId: r.product_id,
      collectionId: r.collection_id,
      variantId: r.variant_id,
      colorId: r.color_id,
      selectionType: r.selection_type,
      quantity: r.quantity,
      unitPriceSnapshot: r.unit_price_snapshot,
      snapshot: r.snapshot,
    });
  }
  
  for (const l of local) {
    const k = cartLineKey(l);
    if (map.has(k)) continue;
    
    const unitPrice = ensureUnitPrice(l.snapshot);
    
    map.set(k, {
      productId: l.productId,
      collectionId: l.collectionId || null,
      variantId: l.variantId,
      colorId: l.colorId,
      selectionType: l.selectionType || "product",
      quantity: l.quantity,
      unitPriceSnapshot: unitPrice,
      snapshot: l.snapshot,
    });
  }
  return map;
}

type ShopCartContextValue = {
  user: User | null;
  authReady: boolean;
  cartReady: boolean;
  cartLines: CartLine[];
  favoriteEntries: FavoriteEntry[];
  cartItemCount: number;
  favoriteCount: number;
  addToCart: (line: Omit<CartLine, "clientLineId" | "remoteId">) => void;
  removeCartLine: (clientLineId: string) => void;
  updateQuantity: (clientLineId: string, quantity: number) => void;
  clearCart: () => void;
  toggleFavorite: (id: string, type?: "product" | "collection") => Promise<void>;
  isFavorite: (id: string) => boolean;
};

const ShopCartContext = createContext<ShopCartContextValue | null>(null);

export function ShopCartProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cartReady, setCartReady] = useState(false);
  const [cartLines, setCartLines] = useState<CartLine[]>([]);
  const [favoriteEntries, setFavoriteEntries] = useState<FavoriteEntry[]>([]);
  const [currentCartId, setCurrentCartId] = useState<string | null>(null);
  const syncVersionRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getUser();
      if (!cancelled) {
        setUser(data.user ?? null);
        setAuthReady(true);
      }
    })();
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    setCartLines(readCart());
    setFavoriteEntries(readFavorites());
    setCartReady(true);

    // More helpful: Listen for storage changes (e.g. manual clear on success page)
    const handleStorageChange = (e: StorageEvent | Event) => {
      // If it's a standard StorageEvent, check the key
      if (e instanceof StorageEvent) {
        if (e.key === "wolf-techno:cart:v1" || e.key === null) {
          setCartLines(readCart());
        }
        if (e.key === "wolf-techno:favorites:v1" || e.key === null) {
          setFavoriteEntries(readFavorites());
        }
      } else {
        // If it's a custom Event("storage"), just refresh everything
        setCartLines(readCart());
        setFavoriteEntries(readFavorites());
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  useEffect(() => {
    if (!cartReady) return;
    writeCart(cartLines);
  }, [cartLines, cartReady]);

  useEffect(() => {
    if (!cartReady) return;
    writeFavorites(favoriteEntries);
  }, [favoriteEntries, cartReady]);

  const lastSyncedUserRef = useRef<string | null>(null);

  const persistRemoteCart = useCallback(
    async (lines: CartLine[], userId: string, version?: number) => {
      try {
        const cartId = await getOrCreateCart(userId);
        setCurrentCartId(cartId);
        
        const { error: delErr } = await supabase
          .from("cart_items")
          .delete()
          .eq("cart_id", cartId);
        if (delErr) throw delErr;
        
        if (lines.length === 0) {
          if (version === undefined || version === syncVersionRef.current) {
            setCartLines([]);
          }
          return;
        }
        
        const payload = lines.map((l) => {
          const unitPrice = ensureUnitPrice(l.snapshot);
          
          return {
            cart_id: cartId,
            product_id: l.selectionType === "collection" ? null : l.productId,
            collection_id: l.selectionType === "collection" ? l.collectionId : null,
            quantity: l.quantity,
            variant_id: l.variantId,
            color_id: l.colorId,
            selection_type: l.selectionType || "product",
            unit_price_snapshot: unitPrice,
            snapshot: l.snapshot,
          };
        });
        
        const { error: insErr } = await supabase
          .from("cart_items")
          .insert(payload);
        
        if (insErr) throw insErr;
        
        if (version !== undefined && version !== syncVersionRef.current) {
          console.log("[cart] Version mismatch after insert, skipping state update");
          return;
        }

        const ids = [...new Set(lines.map((l) => l.productId).filter((id): id is string => !!id))];
        const products = await fetchProductsForCart(ids);
        const freshItems = await fetchCartItems(cartId);
        const next: CartLine[] = freshItems.map((row) => {
          const product = row.product_id ? products.get(row.product_id) : undefined;
          return dbRowToCartLine(row, product);
        }).filter((item): item is CartLine => item !== null);
        
        if (version === undefined || version === syncVersionRef.current) {
          setCartLines(next);
        }
      } catch (e) {
        console.warn("[cart] remote persist failed, keeping local state", e);
      }
    },
    []
  );

const fullSyncAfterLogin = useCallback(
  async (sessionUser: User) => {
    const version = ++syncVersionRef.current;
    const local = readCart();
    try {
      const cartId = await getOrCreateCart(sessionUser.id);
      
      if (version !== syncVersionRef.current) return;
      setCurrentCartId(cartId);
      
      const remoteItems = await fetchCartItems(cartId);
      if (version !== syncVersionRef.current) return;

      const merged = mergeRemoteAndLocal(remoteItems, local);
      
      const lines: CartLine[] = [];
      const productIds = new Set<string>();
      merged.forEach((v) => {
        if (v.productId) productIds.add(v.productId);
      });
      
      const products = await fetchProductsForCart([...productIds]);
      if (version !== syncVersionRef.current) return;
      
      merged.forEach((v) => {
        if (v.selectionType === "collection" && v.collectionId) {
          if (!v.snapshot) return;
          lines.push({
            clientLineId: newClientLineId(),
            remoteId: null,
            productId: null,
            collectionId: v.collectionId,
            quantity: v.quantity,
            variantId: null,
            colorId: null,
            selectionType: "collection",
            snapshot: v.snapshot,
            vate: v.snapshot.vate || 0,
          });
          return;
        }

        const product = v.productId ? products.get(v.productId) : null;
        if (!product || v.quantity <= 0) return;
        
        const variant = v.variantId && product.variants?.length
          ? product.variants.find((x) => x.id === v.variantId) ?? null
          : null;
        const color = v.colorId && product.product_colors?.length
          ? product.product_colors.find((c) => c.id === v.colorId) ?? null
          : null;
        
        let calculatedPrice = v.unitPriceSnapshot;
        if (!calculatedPrice || calculatedPrice === 0) {
          if (variant?.price) calculatedPrice = variant.price;
          else if (color?.price) calculatedPrice = color.price;
          else calculatedPrice = product.price;
        }
        
        const snapshot = {
          name: variant?.name || color?.name || product.name,
          imageUrl: variant?.image_url || color?.url_images?.src?.[0] || product.main_image || "",
          basePrice: calculatedPrice,
          unitPrice: calculatedPrice,
          discount: product.discount || 0,
          discountType: product.discount_type || "percentage",
          taxes: product.taxes || 0,
          vate: product.vate || 0,
          variantName: variant?.name,
          colorName: color?.name,
          colorCode: color?.code,
        };
        
        lines.push({
          clientLineId: newClientLineId(),
          remoteId: null,
          productId: v.productId,
          collectionId: null,
          quantity: v.quantity,
          variantId: v.variantId,
          colorId: v.colorId,
          selectionType: v.selectionType,
          snapshot,
          vate: snapshot.vate,
        });
      });
      
      await persistRemoteCart(lines, sessionUser.id, version);
    } catch (e) {
      console.warn("[cart] login sync failed", e);
    }
try {
  const favorites = readFavorites();
  const { data: remoteFav, error: fe } = await supabase
    .from("favorites")
    .select("product_id, collection_id")
    .eq("user_id", sessionUser.id);
  if (fe) throw fe;
  
  const remoteProductIds = new Set(
    (remoteFav as any[] || []).map((r) => r.product_id).filter(Boolean)
  );
  const remoteCollectionIds = new Set(
    (remoteFav as any[] || []).map((r) => r.collection_id).filter(Boolean)
  );
  
  const localProductIds = favorites.map(f => f.productId).filter((id): id is string => !!id);
  const localCollectionIds = favorites.map(f => f.collectionId).filter((id): id is string => !!id);

  // Sync products
  const productsToAdd = localProductIds.filter(id => !remoteProductIds.has(id));
  if (productsToAdd.length) {
    await supabase.from("favorites").insert(
      productsToAdd.map(id => ({ user_id: sessionUser.id, product_id: id }))
    );
  }

  // Sync collections
  const collectionsToAdd = localCollectionIds.filter(id => !remoteCollectionIds.has(id));
  if (collectionsToAdd.length) {
    await supabase.from("favorites").insert(
      collectionsToAdd.map(id => ({ user_id: sessionUser.id, collection_id: id }))
    );
  }
  
  const allRemote = (remoteFav as any[] || []).map(r => ({
    productId: r.product_id || null,
    collectionId: r.collection_id || null,
    addedAt: Date.now()
  }));

  const allLocal = favorites;
  const combined = [...allRemote];
  for (const local of allLocal) {
    const exists = combined.some(c => 
      (local.productId && c.productId === local.productId) || 
      (local.collectionId && c.collectionId === local.collectionId)
    );
    if (!exists) combined.push(local);
  }

  setFavoriteEntries(combined);
  
} catch (e) {
  console.warn("[favorites] login sync failed", e);
}
  },
  [persistRemoteCart]
);

  useEffect(() => {
    if (!user) {
      lastSyncedUserRef.current = null;
      return;
    }
    if (!authReady || !cartReady) return;
    if (lastSyncedUserRef.current === user.id) return;
    lastSyncedUserRef.current = user.id;
    void fullSyncAfterLogin(user);
  }, [authReady, cartReady, user, fullSyncAfterLogin]);

  const upsertRemoteLine = useCallback(
    async (line: CartLine, userId: string) => {
      const cartId = await getOrCreateCart(userId);
      setCurrentCartId(cartId);
      
      let q = supabase
        .from("cart_items")
        .select("id, quantity")
        .eq("cart_id", cartId);
      
      if (line.selectionType === "collection" && line.collectionId) {
        q = q.eq("collection_id", line.collectionId);
      } else {
        q = q.eq("product_id", line.productId);
        q = line.variantId ? q.eq("variant_id", line.variantId) : q.is("variant_id", null);
        q = line.colorId ? q.eq("color_id", line.colorId) : q.is("color_id", null);
      }
      
      q = q.eq("selection_type", line.selectionType || "product");
      
      const { data: existing } = await q.maybeSingle();
      
      const unitPrice = ensureUnitPrice(line.snapshot);
      
      if (existing) {
        const { error } = await supabase
          .from("cart_items")
          .update({ 
            quantity: line.quantity,
            unit_price_snapshot: unitPrice,
            snapshot: line.snapshot,
            updated_at: new Date().toISOString() 
          })
          .eq("id", (existing as { id: string }).id);
        
        if (error) throw error;
        return (existing as { id: string }).id;
      }
      
      const { data: inserted, error } = await supabase
        .from("cart_items")
        .insert({
          cart_id: cartId,
          product_id: line.selectionType === "collection" ? null : line.productId,
          collection_id: line.selectionType === "collection" ? line.collectionId : null,
          quantity: line.quantity,
          variant_id: line.variantId,
          color_id: line.colorId,
          selection_type: line.selectionType || "product",
          unit_price_snapshot: unitPrice,
          snapshot: line.snapshot,
        })
        .select("id")
        .single();
      
      if (error) throw error;
      return (inserted as { id: string }).id;
    },
    []
  );

  const addToCart = useCallback(
    (line: Omit<CartLine, "clientLineId" | "remoteId">) => {
      setCartLines((prev) => {
        const k = cartLineKey(line);
        const idx = prev.findIndex(
          (l) => cartLineKey(l) === k
        );
        
        const validUnitPrice = ensureUnitPrice(line.snapshot);
        const snapshotWithValidPrice = {
          ...line.snapshot,
          unitPrice: validUnitPrice,
          basePrice: line.snapshot.basePrice || validUnitPrice,
        };
        
        if (idx >= 0) {
          const next = [...prev];
          const merged: CartLine = {
            ...next[idx],
            productId: next[idx].productId,
            collectionId: next[idx].collectionId ?? null,
            quantity: next[idx].quantity + line.quantity,
            snapshot: snapshotWithValidPrice,
            selectionType: line.selectionType || next[idx].selectionType,
          };
          next[idx] = merged;
          
          if (user) {
            void (async () => {
              try {
                const rid = await upsertRemoteLine(merged, user.id);
                setCartLines((p) =>
                  p.map((x) =>
                    x.clientLineId === merged.clientLineId
                      ? { ...x, remoteId: rid ?? x.remoteId }
                      : x
                  )
                );
              } catch (e) {
                console.warn(e);
              }
            })();
          }
          return next;
        }
        
        const newLine: CartLine = {
          productId: line.productId,
          collectionId: line.collectionId ?? null,
          quantity: line.quantity,
          variantId: line.variantId,
          colorId: line.colorId,
          clientLineId: newClientLineId(),
          remoteId: null,
          selectionType: line.selectionType || "product",
          snapshot: snapshotWithValidPrice,
          vate: snapshotWithValidPrice.vate,
        };
        
        if (user) {
          void (async () => {
            try {
              const rid = await upsertRemoteLine(newLine, user.id);
              setCartLines((p) =>
                p.map((x) =>
                  x.clientLineId === newLine.clientLineId
                    ? { ...x, remoteId: rid ?? x.remoteId }
                    : x
                )
              );
            } catch (e) {
              console.warn(e);
            }
          })();
        }
        return [...prev, newLine];
      });
    },
    [user, upsertRemoteLine]
  );

const removeCartLine = useCallback(
  (clientLineId: string) => {
    setCartLines((prev) => {
      const target = prev.find((l) => l.clientLineId === clientLineId);
      if (!target) return prev;
      
      const next = prev.filter((l) => l.clientLineId !== clientLineId);
      
      if (user) {
        if (target.remoteId) {
          supabase
            .from("cart_items")
            .delete()
            .eq("id", target.remoteId)
            .then(({ error }) => {
              if (error) console.error("Error deleting cart item:", error);
              else console.log("Cart item deleted successfully by ID");
            });
        } 
        else {
          (async () => {
            try {
              const cartId = await getOrCreateCart(user.id);
              let query = supabase
                .from("cart_items")
                .delete()
                .eq("cart_id", cartId)
                .eq("selection_type", target.selectionType || "product");

              if (target.selectionType === "collection" && target.collectionId) {
                query = query.eq("collection_id", target.collectionId);
              } else {
                query = query.eq("product_id", target.productId);
                
                if (target.variantId) {
                  query = query.eq("variant_id", target.variantId);
                } else {
                  query = query.is("variant_id", null);
                }
                
                if (target.colorId) {
                  query = query.eq("color_id", target.colorId);
                } else {
                  query = query.is("color_id", null);
                }
              }
              
              const { error } = await query;
              if (error) {
                console.error("Error deleting cart item by keys:", error);
              } else {
                console.log("Cart item deleted successfully by keys");
              }
            } catch (error) {
              console.error("Failed to delete cart item:", error);
            }
          })();
        }
      }
      
      return next;
    });
  },
  [user]
);

  const updateQuantity = useCallback(
    (clientLineId: string, quantity: number) => {
      if (quantity <= 0) {
        removeCartLine(clientLineId);
        return;
      }
      setCartLines((prev) => {
        const next = prev.map((l) =>
          l.clientLineId === clientLineId ? { ...l, quantity } : l
        );
        const line = next.find((l) => l.clientLineId === clientLineId);
        
        if (user && line) {
          void (async () => {
            try {
              if (line.remoteId) {
                const unitPrice = ensureUnitPrice(line.snapshot);
                await supabase
                  .from("cart_items")
                  .update({
                    quantity: line.quantity,
                    unit_price_snapshot: unitPrice,
                    updated_at: new Date().toISOString(),
                  })
                  .eq("id", line.remoteId);
              } else {
                const rid = await upsertRemoteLine(line, user.id);
                setCartLines((p) =>
                  p.map((x) =>
                    x.clientLineId === clientLineId
                      ? { ...x, remoteId: rid ?? x.remoteId }
                      : x
                  )
                );
              }
            } catch (e) {
              console.warn(e);
            }
          })();
        }
        return next;
      });
    },
    [user, removeCartLine, upsertRemoteLine]
  );

  const clearCart = useCallback(async () => {
    // 0. Increment version to cancel any pending syncs
    const version = ++syncVersionRef.current;

    // 1. Clear local state immediately
    setCartLines([]);
    
    // 2. Clear localStorage immediately to prevent sync logic from picking it up
    if (typeof window !== "undefined") {
      localStorage.removeItem("wolf-techno:cart:v1");
    }

    // 3. Clear remote DB
    if (user) {
      try {
        const cartId = currentCartId || (await getOrCreateCart(user.id));
        
        if (version !== syncVersionRef.current) return;
        
        if (cartId) {
          const { error } = await supabase
            .from("cart_items")
            .delete()
            .eq("cart_id", cartId);
          
          if (error) {
            console.error("[cart] Failed to clear remote cart items:", error);
          } else {
            console.log("[cart] Remote cart items cleared successfully");
          }
        }
      } catch (e) {
        console.error("[cart] Error in clearCart:", e);
      }
    }
  }, [user, currentCartId]);

  const toggleFavorite = useCallback(
    async (id: string, type: "product" | "collection" = "product") => {
      if (!user) {
        setFavoriteEntries((prev) => {
          const has = prev.some((f) => 
            type === "product" ? f.productId === id : f.collectionId === id
          );
          if (has) {
            return prev.filter((f) => 
              type === "product" ? f.productId !== id : f.collectionId !== id
            );
          }
          return [...prev, { 
            productId: type === "product" ? id : null, 
            collectionId: type === "collection" ? id : null, 
            addedAt: Date.now() 
          }];
        });
        return;
      }

      const column = type === "product" ? "product_id" : "collection_id";
      
      const { data: existing } = await supabase
        .from("favorites")
        .select("id")
        .eq("user_id", user.id)
        .eq(column, id)
        .maybeSingle();

      if (existing) {
        const { error } = await supabase
          .from("favorites")
          .delete()
          .eq("id", existing.id);

        if (error) {
          console.error("Error removing favorite:", error);
          return;
        }

        setFavoriteEntries((prev) =>
          prev.filter((f) => (type === "product" ? f.productId !== id : f.collectionId !== id))
        );
      } else {
        const { error } = await supabase.from("favorites").insert({
          user_id: user.id,
          [column]: id,
        });

        if (error) {
          console.error("Error adding favorite:", error);
          return;
        }

        setFavoriteEntries((prev) => [
          ...prev,
          {
            productId: type === "product" ? id : null,
            collectionId: type === "collection" ? id : null,
            addedAt: Date.now(),
          },
        ]);
      }
    },
    [user]
  );

  const isFavorite = useCallback(
    (id: string) =>
      favoriteEntries.some((f) => f.productId === id || f.collectionId === id),
    [favoriteEntries]
  );

  const cartItemCount = useMemo(
    () => cartLines.reduce((acc, l) => acc + l.quantity, 0),
    [cartLines]
  );

  const favoriteCount = favoriteEntries.length;

  const value = useMemo(
    () => ({
      user,
      authReady,
      cartReady,
      cartLines,
      favoriteEntries,
      cartItemCount,
      favoriteCount,
      addToCart,
      removeCartLine,
      updateQuantity,
      clearCart,
      toggleFavorite,
      isFavorite,
    }),
    [
      user,
      authReady,
      cartReady,
      cartLines,
      favoriteEntries,
      cartItemCount,
      favoriteCount,
      addToCart,
      removeCartLine,
      updateQuantity,
      clearCart,
      toggleFavorite,
      isFavorite,
    ]
  );

  return (
    <ShopCartContext.Provider value={value}>{children}</ShopCartContext.Provider>
  );
}

export function useShopCart() {
  const ctx = useContext(ShopCartContext);
  if (!ctx) {
    throw new Error("useShopCart must be used within ShopCartProvider");
  }
  return ctx;
}