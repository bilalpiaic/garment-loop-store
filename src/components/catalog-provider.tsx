"use client";

import { createContext, useContext } from "react";
import type { CatalogData } from "@/lib/catalog";

const CatalogContext = createContext<CatalogData>({
  products: [],
  categories: [],
  collections: [],
});

export function CatalogProvider({
  catalog,
  children,
}: {
  catalog: CatalogData;
  children: React.ReactNode;
}) {
  return <CatalogContext.Provider value={catalog}>{children}</CatalogContext.Provider>;
}

export function useCatalog() {
  return useContext(CatalogContext);
}
