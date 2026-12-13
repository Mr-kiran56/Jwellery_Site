"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  clearDeviceWishlistIds,
  getDeviceWishlist,
  getRecentlyViewedIds,
  pushRecentlyViewedId,
  setDeviceWishlistIds,
} from "@/lib/local-preferences";
import type { CatalogueSnapshot, Product } from "@/lib/types";

interface CatalogueContextValue {
  snapshot: CatalogueSnapshot;
  catalogueRevision: number;
  isAdmin: boolean;
  setIsAdmin: (val: boolean) => void;
  refreshCatalogue: () => Promise<void>;
  activeProduct: Product | null;
  activeImageIndex: number;
  openProductViewer: (product: Product, imageIndex?: number) => void;
  closeProductViewer: () => void;
  editingProduct: Product | null;
  openAdminEdit: (product: Product) => void;
  closeAdminEdit: () => void;
  favouriteIds: string[];
  wishlistToken: string;
  wishlistExpiresAt: number;
  toggleFavourite: (productId: string) => void;
  clearFavourites: () => void;
  recentlyViewedIds: string[];
  recordRecentlyViewed: (productId: string) => void;
  favouritesDrawerOpen: boolean;
  setFavouritesDrawerOpen: (open: boolean) => void;
}

const CatalogueContext = createContext<CatalogueContextValue | null>(null);

export function CatalogueProvider({
  initialSnapshot,
  initialIsAdmin,
  children,
}: {
  initialSnapshot: CatalogueSnapshot;
  initialIsAdmin: boolean;
  children: React.ReactNode;
}) {
  const [snapshot, setSnapshot] = useState<CatalogueSnapshot>(initialSnapshot);
  const [catalogueRevision, setCatalogueRevision] = useState<number>(0);
  const [isAdmin, setIsAdmin] = useState<boolean>(initialIsAdmin);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [activeImageIndex, setActiveImageIndex] = useState<number>(0);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [favouriteIds, setFavouriteIdsState] = useState<string[]>([]);
  const [wishlistToken, setWishlistToken] = useState<string>("");
  const [wishlistExpiresAt, setWishlistExpiresAt] = useState<number>(0);
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>([]);
  const [favouritesDrawerOpen, setFavouritesDrawerOpen] = useState(false);

  useEffect(() => {
    const wl = getDeviceWishlist();
    setFavouriteIdsState(wl.ids);
    setWishlistToken(wl.token);
    setWishlistExpiresAt(wl.expiresAt);
    setRecentlyViewedIds(getRecentlyViewedIds());
  }, []);

  const refreshCatalogue = useCallback(async () => {
    const query = isAdmin ? "?admin=1" : "";
    const res = await fetch(`/api/catalogue${query}`, { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as CatalogueSnapshot;
      setSnapshot(data);
      setCatalogueRevision((v) => v + 1);
    }
  }, [isAdmin]);

  const recordRecentlyViewed = useCallback((productId: string) => {
    setRecentlyViewedIds(pushRecentlyViewedId(productId));
  }, []);

  const openProductViewer = useCallback((product: Product, imageIndex = 0) => {
    setActiveProduct(product);
    setActiveImageIndex(imageIndex);
    setRecentlyViewedIds(pushRecentlyViewedId(product.id));
  }, []);

  const closeProductViewer = useCallback(() => {
    setActiveProduct(null);
    setActiveImageIndex(0);
  }, []);

  const openAdminEdit = useCallback((product: Product) => {
    setEditingProduct(product);
  }, []);

  const closeAdminEdit = useCallback(() => {
    setEditingProduct(null);
  }, []);

  const toggleFavourite = useCallback((productId: string) => {
    setFavouriteIdsState((prev) => {
      const nextIds = prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [productId, ...prev];
      const updated = setDeviceWishlistIds(nextIds);
      setWishlistToken(updated.token);
      setWishlistExpiresAt(updated.expiresAt);
      return updated.ids;
    });
  }, []);

  const clearFavourites = useCallback(() => {
    const cleared = clearDeviceWishlistIds();
    setFavouriteIdsState(cleared.ids);
    setWishlistToken(cleared.token);
    setWishlistExpiresAt(cleared.expiresAt);
  }, []);

  const value = useMemo<CatalogueContextValue>(
    () => ({
      snapshot,
      catalogueRevision,
      isAdmin,
      setIsAdmin,
      refreshCatalogue,
      activeProduct,
      activeImageIndex,
      openProductViewer,
      closeProductViewer,
      editingProduct,
      openAdminEdit,
      closeAdminEdit,
      favouriteIds,
      wishlistToken,
      wishlistExpiresAt,
      toggleFavourite,
      clearFavourites,
      recentlyViewedIds,
      recordRecentlyViewed,
      favouritesDrawerOpen,
      setFavouritesDrawerOpen,
    }),
    [
      snapshot,
      catalogueRevision,
      isAdmin,
      refreshCatalogue,
      activeProduct,
      activeImageIndex,
      openProductViewer,
      closeProductViewer,
      editingProduct,
      openAdminEdit,
      closeAdminEdit,
      favouriteIds,
      wishlistToken,
      wishlistExpiresAt,
      toggleFavourite,
      clearFavourites,
      recentlyViewedIds,
      recordRecentlyViewed,
      favouritesDrawerOpen,
    ]
  );

  return (
    <CatalogueContext.Provider value={value}>
      {children}
    </CatalogueContext.Provider>
  );
}

export function useCatalogue() {
  const ctx = useContext(CatalogueContext);
  if (!ctx) {
    throw new Error("useCatalogue must be used inside CatalogueProvider");
  }
  return ctx;
}
