-- ============================================================================
-- SIMHACHALA GOLD CASTING — SUPABASE POSTGRESQL SCHEMA + RLS + STORAGE
-- ============================================================================
-- Non-e-commerce luxury jewellery showcase (No prices, cart, or checkout).
-- Run this in your Supabase SQL Editor when connecting a live Supabase project.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Admin Profiles (linked to auth.users)
CREATE TABLE IF NOT EXISTS public.admin_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT DEFAULT 'Catalogue Administrator',
  role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'super_admin')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Helper function to verify admin membership cleanly inside RLS
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles ap
    WHERE ap.id = auth.uid()
      AND ap.is_active = TRUE
  );
$$;

-- 2. Primary Categories (Exact 9 fixed categories)
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  allowed_genders TEXT[] NOT NULL DEFAULT ARRAY['Ladies', 'Gents', 'Both'],
  fixed_gender TEXT NULL CHECK (fixed_gender IN ('Ladies', 'Gents', 'Both')),
  description TEXT DEFAULT '',
  cover_image TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Subcategories (Parent: categories)
CREATE TABLE IF NOT EXISTS public.subcategories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(category_id, slug)
);

-- 4. Product Types (Parent: subcategories or categories)
CREATE TABLE IF NOT EXISTS public.product_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  subcategory_id UUID NULL REFERENCES public.subcategories(id) ON DELETE SET NULL,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(category_id, slug)
);

-- 5. Products
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category_id UUID NULL REFERENCES public.categories(id) ON DELETE SET NULL,
  subcategory_id UUID NULL REFERENCES public.subcategories(id) ON DELETE SET NULL,
  product_type_id UUID NULL REFERENCES public.product_types(id) ON DELETE SET NULL,
  gender TEXT NOT NULL DEFAULT 'Ladies' CHECK (gender IN ('Ladies', 'Gents', 'Both')),
  description TEXT DEFAULT '',
  design_code TEXT DEFAULT '',
  weight_grams TEXT DEFAULT '',
  metal_color TEXT DEFAULT '',
  purity TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_unclassified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Product Images (Multiple images per product + natural dimensions for FlexImage)
CREATE TABLE IF NOT EXISTS public.product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  storage_path TEXT DEFAULT '',
  thumbnail_url TEXT DEFAULT '',
  media_type TEXT DEFAULT 'image' CHECK (media_type IN ('image', 'video')),
  poster_url TEXT DEFAULT '',
  width INTEGER DEFAULT 800,
  height INTEGER DEFAULT 800,
  aspect_ratio NUMERIC(6,3) DEFAULT 1.000,
  orientation TEXT DEFAULT 'square' CHECK (orientation IN ('portrait', 'landscape', 'square')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Hero Banners (Homepage Banner Slider)
CREATE TABLE IF NOT EXISTS public.hero_banners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  subtitle TEXT DEFAULT '',
  cta_label TEXT DEFAULT 'Explore Collection',
  link_url TEXT DEFAULT '/catalogue',
  image_url TEXT NOT NULL,
  storage_path TEXT DEFAULT '',
  width INTEGER DEFAULT 1200,
  height INTEGER DEFAULT 600,
  aspect_ratio NUMERIC(6,3) DEFAULT 2.000,
  orientation TEXT DEFAULT 'landscape' CHECK (orientation IN ('portrait', 'landscape', 'square')),
  focal_point TEXT DEFAULT 'center',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for snappy queries
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_products_active ON public.products(is_active, is_featured, sort_order);
CREATE INDEX IF NOT EXISTS idx_products_gender ON public.products(gender, is_active);
CREATE INDEX IF NOT EXISTS idx_product_images_product ON public.product_images(product_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_hero_banners_active ON public.hero_banners(is_active, sort_order);

-- Updated_at trigger
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_categories_updated ON public.categories;
CREATE TRIGGER trg_categories_updated BEFORE UPDATE ON public.categories
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_subcategories_updated ON public.subcategories;
CREATE TRIGGER trg_subcategories_updated BEFORE UPDATE ON public.subcategories
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_products_updated ON public.products;
CREATE TRIGGER trg_products_updated BEFORE UPDATE ON public.products
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_hero_banners_updated ON public.hero_banners;
CREATE TRIGGER trg_hero_banners_updated BEFORE UPDATE ON public.hero_banners
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subcategories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hero_banners ENABLE ROW LEVEL SECURITY;

-- Public Read Policies (Active items only)
CREATE POLICY "Public read active categories" ON public.categories
  FOR SELECT USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Public read active subcategories" ON public.subcategories
  FOR SELECT USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Public read active product_types" ON public.product_types
  FOR SELECT USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Public read active products" ON public.products
  FOR SELECT USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Public read product_images of visible products" ON public.product_images
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id AND (p.is_active = TRUE OR public.is_admin())
    )
  );

CREATE POLICY "Public read active hero_banners" ON public.hero_banners
  FOR SELECT USING (is_active = TRUE OR public.is_admin());

-- Admin-Only Write Policies
CREATE POLICY "Admins read admin_profiles" ON public.admin_profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "Admins manage categories" ON public.categories
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Admins manage subcategories" ON public.subcategories
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Admins manage product_types" ON public.product_types
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Admins manage products" ON public.products
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Admins manage product_images" ON public.product_images
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Admins manage hero_banners" ON public.hero_banners
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ============================================================================
-- SEED EXACT 9 PRIMARY CATEGORIES
-- ============================================================================
INSERT INTO public.categories (slug, name, allowed_genders, fixed_gender, description, sort_order)
VALUES
  ('mangalsutra-dollar', 'Mangalsutra Dollar', ARRAY['Ladies', 'Gents', 'Both'], NULL, 'Sacred mangalsutra dollars and auspicious lockets crafted in gold.', 1),
  ('pendants', 'Pendants', ARRAY['Ladies', 'Gents', 'Both'], NULL, 'Delicate and statement pendants for everyday elegance and occasions.', 2),
  ('side-mopu', 'Side Mopu', ARRAY['Ladies'], 'Ladies', 'Traditional side mopu ornaments crafted exclusively for women.', 3),
  ('earrings', 'Earrings', ARRAY['Ladies'], 'Ladies', 'Jhumkas, studs, drops and festive gold earrings for ladies.', 4),
  ('necklets', 'Necklets', ARRAY['Ladies', 'Gents', 'Both'], NULL, 'Refined necklets, chokers and collars from heritage to modern.', 5),
  ('rings', 'Rings', ARRAY['Ladies', 'Gents', 'Both'], NULL, 'Solitaire, floral, band and auspicious rings for ladies and gents.', 6),
  ('kada', 'Kada', ARRAY['Ladies', 'Gents', 'Both'], NULL, 'Sculpted traditional and contemporary gold kadas.', 7),
  ('bangles', 'Bangles', ARRAY['Ladies'], 'Ladies', 'Handcrafted kundan, meenakari, antique and daily-wear bangles.', 8),
  ('bracelets', 'Bracelets', ARRAY['Ladies', 'Gents', 'Both'], NULL, 'Fluid chain bracelets and cuff silhouettes for every wrist.', 9)
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- STORAGE BUCKET SETUP
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('jewellery-media', 'jewellery-media', TRUE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read jewellery-media" ON storage.objects
  FOR SELECT USING (bucket_id = 'jewellery-media');

CREATE POLICY "Admins upload jewellery-media" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'jewellery-media' AND public.is_admin());

CREATE POLICY "Admins update jewellery-media" ON storage.objects
  FOR UPDATE USING (bucket_id = 'jewellery-media' AND public.is_admin());

CREATE POLICY "Admins delete jewellery-media" ON storage.objects
  FOR DELETE USING (bucket_id = 'jewellery-media' AND public.is_admin());

-- 8. Store Settings (WhatsApp contact numbers, 100% free click-to-chat)
CREATE TABLE IF NOT EXISTS public.store_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  whatsapp_contacts JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read store_settings" ON public.store_settings;
CREATE POLICY "Public read store_settings" ON public.store_settings
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Admins manage store_settings" ON public.store_settings;
CREATE POLICY "Admins manage store_settings" ON public.store_settings
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ============================================================================
-- EXPLICIT SCHEMA & TABLE GRANTS FOR SUPABASE ROLES (ANON / AUTH / SERVICE_ROLE)
-- ============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO postgres, service_role;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO postgres, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
