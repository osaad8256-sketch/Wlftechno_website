"use client";

import type { ReactNode } from "react";
import { ShopCartProvider } from "@/context/shop-cart-context";

export function AppProviders({ children }: { children: ReactNode }) {
  return <ShopCartProvider>{children}</ShopCartProvider>;
}
