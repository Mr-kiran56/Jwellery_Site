export type GenderType = "Ladies" | "Gents" | "Both";

export type ImageOrientation = "portrait" | "landscape" | "square";

export type MediaType = "image" | "video";

export interface Category {
  id: string;
  slug: string;
  name: string;
  allowed_genders: GenderType[];
  fixed_gender: GenderType | null;
  description: string;
  cover_image: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Subcategory {
  id: string;
  category_id: string;
  slug: string;
  name: string;
  description: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductType {
  id: string;
  category_id: string;
  subcategory_id: string | null;
  slug: string;
  name: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface ProductImage {
  id: string;
  product_id: string;
  image_url: string;
  storage_path: string;
  thumbnail_url: string;
  media_type?: MediaType;
  poster_url?: string;
  width: number;
  height: number;
  aspect_ratio: number;
  orientation: ImageOrientation;
  sort_order: number;
  is_primary: boolean;
  created_at: string;
}

export interface Product {
  id: string;
  name: string;
  category_id: string | null;
  subcategory_id: string | null;
  product_type_id: string | null;
  gender: GenderType;
  description: string;
  design_code: string;
  weight_grams?: string;
  metal_color?: string;
  purity?: string;
  sort_order: number;
  is_featured: boolean;
  is_active: boolean;
  is_unclassified: boolean;
  created_at: string;
  updated_at: string;
  images: ProductImage[];
}

export interface HeroBanner {
  id: string;
  title: string;
  subtitle: string;
  cta_label: string;
  link_url: string;
  image_url: string;
  storage_path: string;
  width: number;
  height: number;
  aspect_ratio: number;
  orientation: ImageOrientation;
  focal_point: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface WhatsAppContact {
  id: string;
  label: string;
  number: string;
}

export interface DatabaseState {
  categories: Category[];
  subcategories: Subcategory[];
  product_types: ProductType[];
  products: Product[];
  hero_banners: HeroBanner[];
  whatsapp_contacts?: WhatsAppContact[];
}

export interface CatalogueSnapshot {
  categories: Category[];
  subcategories: Subcategory[];
  product_types: ProductType[];
  products: Product[];
  hero_banners: HeroBanner[];
  whatsapp_contacts?: WhatsAppContact[];
  categoryCounts?: Record<string, number>;
  totalActiveCount?: number;
  unclassifiedCount?: number;
  mode: "supabase" | "local";
}

export interface HomeShowcaseData {
  featuredProducts: Product[];
  latestArrivals: Product[];
  popularPool: Product[];
  categoryCovers: Record<string, string>;
  ladiesPreviewImg: string;
  gentsPreviewImg: string;
}

export interface ProductPageResult {
  products: Product[];
  totalCount: number;
  hasMore: boolean;
  offset: number;
  limit: number;
}
