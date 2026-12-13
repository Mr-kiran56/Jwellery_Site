import { revalidateTag, unstable_cache } from "next/cache";
import seededDbJson from "../../data/db.json";
import {
  getOrientation,
  PRIMARY_CATEGORY_SPECS,
  resolveGenderForCategory,
  slugify,
} from "./category-rules";
import {
  deleteR2Objects,
  isR2Configured,
  putR2Object,
  resolveMediaUrl,
} from "./r2";
import { scoreProductMatch } from "./search-engine";
import {
  getSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "./supabase";
import type {
  CatalogueSnapshot,
  Category,
  DatabaseState,
  GenderType,
  HeroBanner,
  HomeShowcaseData,
  Product,
  ProductImage,
  ProductPageResult,
  ProductType,
  Subcategory,
  WhatsAppContact,
} from "./types";
import { sanitizeWhatsAppContacts } from "./whatsapp";

let writeQueue: Promise<unknown> = Promise.resolve();

function withWriteLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.catch(() => {});
  return next;
}

function nowIso(): string {
  return new Date().toISOString();
}

function randomUuid(): string {
  return crypto.randomUUID();
}

function randomHex(byteLength = 4): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function invalidateCatalogueCache(): void {
  try {
    revalidateTag("catalogue");
  } catch {
    // Safe no-op outside Next.js HTTP lifecycle (e.g. CLI scripts)
  }
}

function normalizeImage(img: ProductImage): ProductImage {
  const imageUrl = resolveMediaUrl(img.image_url, img.storage_path);
  let thumbPath: string | undefined;
  if (img.thumbnail_url?.startsWith("/api/media/")) {
    thumbPath = img.thumbnail_url.replace(/^\/api\/media\//, "");
  }
  const thumbnailUrl = thumbPath
    ? resolveMediaUrl(img.thumbnail_url, thumbPath)
    : img.thumbnail_url || imageUrl;
  const posterUrl = img.poster_url
    ? resolveMediaUrl(img.poster_url, img.storage_path)
    : "";

  return {
    ...img,
    image_url: imageUrl,
    thumbnail_url: thumbnailUrl,
    poster_url: posterUrl,
  };
}

function normalizeProduct(p: Product): Product {
  return {
    ...p,
    images: (p.images ?? []).map(normalizeImage),
  };
}

function normalizeBanner(b: HeroBanner): HeroBanner {
  return {
    ...b,
    image_url: resolveMediaUrl(b.image_url, b.storage_path),
  };
}

function deriveThumbStoragePath(thumbnailUrl?: string): string | null {
  if (!thumbnailUrl) return null;
  const idx = thumbnailUrl.indexOf("products/thumbs/");
  if (idx !== -1) return thumbnailUrl.slice(idx);
  return null;
}

function createEmptyDb(): DatabaseState {
  const now = nowIso();
  return {
    categories: PRIMARY_CATEGORY_SPECS.map((spec, idx) => ({
      id: randomUuid(),
      slug: spec.slug,
      name: spec.name,
      allowed_genders: [...spec.allowed_genders],
      fixed_gender: spec.fixed_gender,
      description: spec.description,
      cover_image: "",
      sort_order: idx + 1,
      is_active: true,
      created_at: now,
      updated_at: now,
    })),
    subcategories: [],
    product_types: [],
    products: [],
    hero_banners: [],
    whatsapp_contacts: [],
  };
}

function getBundledSeedDb(): DatabaseState {
  const raw = seededDbJson as unknown as DatabaseState;
  if (raw && Array.isArray(raw.categories) && raw.categories.length > 0) {
    return structuredClone(raw);
  }
  return createEmptyDb();
}

let inMemoryFallbackDb: DatabaseState | null = null;

async function readLocalDb(): Promise<DatabaseState> {
  try {
    const fs = await import("fs/promises");
    const path = await import("path");
    const dbPath = path.join(process.cwd(), "data", "db.json");
    const raw = await fs.readFile(dbPath, "utf8");
    const parsed = JSON.parse(raw) as DatabaseState;
    inMemoryFallbackDb = parsed;
    return parsed;
  } catch {
    if (!inMemoryFallbackDb) {
      inMemoryFallbackDb = getBundledSeedDb();
    }
    return structuredClone(inMemoryFallbackDb);
  }
}

async function writeLocalDb(state: DatabaseState): Promise<void> {
  inMemoryFallbackDb = structuredClone(state);
  try {
    const fs = await import("fs/promises");
    const path = await import("path");
    const dbPath = path.join(process.cwd(), "data", "db.json");
    await fs.mkdir(path.dirname(dbPath), { recursive: true });
    const tmpPath = `${dbPath}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(state, null, 2), "utf8");
    await fs.rename(tmpPath, dbPath);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "EROFS" || code === "EACCES" || code === "EPERM") {
      throw new Error(
        "This deployment is running on a read-only filesystem. Configure Supabase environment variables to persist Admin changes."
      );
    }
    throw err;
  }
}

async function deleteLocalFileIfPresent(url: string): Promise<void> {
  if (!url.startsWith("/uploads/")) return;
  try {
    const fs = await import("fs/promises");
    const path = await import("path");
    await fs.unlink(path.join(process.cwd(), "public", url));
  } catch {
    // Ignore missing local files
  }
}

function mapNestedProduct(
  raw: Omit<Product, "images"> & { product_images?: ProductImage[] }
): Product {
  const { product_images, ...rest } = raw;
  const images = (product_images ?? [])
    .map(normalizeImage)
    .sort((a, b) => a.sort_order - b.sort_order);
  return {
    ...(rest as Omit<Product, "images">),
    images,
  };
}

async function fetchImagesForProducts(
  sb: NonNullable<ReturnType<typeof getSupabaseAdminClient>>,
  productIds: string[],
  cardOnly = false
): Promise<Map<string, ProductImage[]>> {
  const map = new Map<string, ProductImage[]>();
  if (productIds.length === 0) return map;

  const selectCols = cardOnly
    ? "id, product_id, image_url, storage_path, thumbnail_url, media_type, poster_url, width, height, aspect_ratio, orientation, sort_order, is_primary, created_at"
    : "*";

  const { data, error } = await sb
    .from("product_images")
    .select(selectCols)
    .in("product_id", productIds)
    .order("sort_order", { ascending: true });

  if (error || !data) return map;

  for (const raw of data as unknown as ProductImage[]) {
    const img = normalizeImage(raw);
    const list = map.get(img.product_id) ?? [];
    list.push(img);
    map.set(img.product_id, list);
  }
  return map;
}

async function buildSupabaseMeta(includeInactive: boolean): Promise<CatalogueSnapshot> {
  const sb = getSupabaseAdminClient()!;

  const [catsRes, subsRes, typesRes, bannersRes, countsRes, settingsRes] =
    await Promise.all([
      sb.from("categories").select("*").order("sort_order", { ascending: true }),
      sb.from("subcategories").select("*").order("sort_order", { ascending: true }),
      sb.from("product_types").select("*").order("sort_order", { ascending: true }),
      sb.from("hero_banners").select("*").order("sort_order", { ascending: true }),
      sb.from("products").select("category_id, is_active, is_unclassified"),
      sb
        .from("store_settings")
        .select("whatsapp_contacts")
        .eq("id", "default")
        .maybeSingle(),
    ]);

  if (catsRes.error) {
    throw new Error(`Supabase metadata error: ${catsRes.error.message}`);
  }

  const categoryCounts: Record<string, number> = {};
  let totalActiveCount = 0;
  let unclassifiedCount = 0;

  for (const row of (countsRes.data ?? []) as Array<{
    category_id: string | null;
    is_active: boolean;
    is_unclassified: boolean;
  }>) {
    if (row.is_active && !row.is_unclassified) {
      totalActiveCount++;
      if (row.category_id) {
        categoryCounts[row.category_id] =
          (categoryCounts[row.category_id] ?? 0) + 1;
      }
    }
    if (row.is_unclassified || !row.category_id) {
      unclassifiedCount++;
    }
  }

  const categories = ((catsRes.data ?? []) as Category[]).filter(
    (c) => includeInactive || c.is_active
  );
  const subcategories = ((subsRes.data ?? []) as Subcategory[]).filter(
    (s) => includeInactive || s.is_active
  );
  const product_types = ((typesRes.data ?? []) as ProductType[]).filter(
    (t) => includeInactive || t.is_active
  );
  const hero_banners = ((bannersRes.data ?? []) as HeroBanner[])
    .filter((b) => includeInactive || b.is_active)
    .map(normalizeBanner);

  let whatsapp_contacts: WhatsAppContact[] = [];
  if (!settingsRes.error && settingsRes.data?.whatsapp_contacts) {
    try {
      const rawContacts = Array.isArray(settingsRes.data.whatsapp_contacts)
        ? (settingsRes.data.whatsapp_contacts as Array<{
            id?: string;
            label?: string;
            number?: string;
          }>)
        : [];
      whatsapp_contacts = sanitizeWhatsAppContacts(rawContacts);
    } catch {
      whatsapp_contacts = [];
    }
  }

  return {
    categories,
    subcategories,
    product_types,
    products: [],
    hero_banners,
    whatsapp_contacts,
    categoryCounts,
    totalActiveCount,
    unclassifiedCount,
    mode: "supabase",
  };
}

const getCachedPublicMeta = unstable_cache(
  async () => buildSupabaseMeta(false),
  ["catalogue-meta-public"],
  { revalidate: 120, tags: ["catalogue"] }
);

/**
 * Lightweight catalogue metadata (categories, subcategories, product types,
 * hero banners, and category counts) — avoids transferring thousands of products on navigation.
 */
export async function getCatalogueMeta(options?: {
  includeInactive?: boolean;
}): Promise<CatalogueSnapshot> {
  const includeInactive = options?.includeInactive ?? false;

  if (isSupabaseAdminConfigured()) {
    try {
      return includeInactive
        ? await buildSupabaseMeta(true)
        : await getCachedPublicMeta();
    } catch (err) {
      console.error("Metadata load error:", err);
      return {
        ...createEmptyDb(),
        products: [],
        categoryCounts: {},
        totalActiveCount: 0,
        unclassifiedCount: 0,
        mode: "supabase",
      };
    }
  }

  const db = await readLocalDb();
  const categoryCounts: Record<string, number> = {};
  let totalActiveCount = 0;
  let unclassifiedCount = 0;

  for (const p of db.products) {
    if (p.is_active && !p.is_unclassified) {
      totalActiveCount++;
      if (p.category_id) {
        categoryCounts[p.category_id] = (categoryCounts[p.category_id] ?? 0) + 1;
      }
    }
    if (p.is_unclassified || !p.category_id) {
      unclassifiedCount++;
    }
  }

  return {
    categories: db.categories
      .filter((c) => includeInactive || c.is_active)
      .sort((a, b) => a.sort_order - b.sort_order),
    subcategories: db.subcategories
      .filter((s) => includeInactive || s.is_active)
      .sort((a, b) => a.sort_order - b.sort_order),
    product_types: db.product_types
      .filter((t) => includeInactive || t.is_active)
      .sort((a, b) => a.sort_order - b.sort_order),
    products: [],
    hero_banners: db.hero_banners
      .filter((b) => includeInactive || b.is_active)
      .sort((a, b) => a.sort_order - b.sort_order)
      .map(normalizeBanner),
    whatsapp_contacts: Array.isArray(db.whatsapp_contacts)
      ? db.whatsapp_contacts
      : [],
    categoryCounts,
    totalActiveCount,
    unclassifiedCount,
    mode: "local",
  };
}

export async function getCatalogueSnapshot(options?: {
  includeInactive?: boolean;
}): Promise<CatalogueSnapshot> {
  const meta = await getCatalogueMeta(options);
  const page = await queryProductsPage({
    includeInactive: options?.includeInactive,
    limit: 500,
    offset: 0,
  });
  return {
    ...meta,
    products: page.products,
  };
}

async function buildSupabaseHomeShowcase(): Promise<HomeShowcaseData> {
  const sb = getSupabaseAdminClient()!;

  const [featuredRes, latestRes, poolRes, catsRes, ladiesRes, gentsRes] =
    await Promise.all([
      sb
        .from("products")
        .select("*, product_images(*)")
        .eq("is_active", true)
        .eq("is_unclassified", false)
        .eq("is_featured", true)
        .order("sort_order", { ascending: true })
        .limit(8),
      sb
        .from("products")
        .select("*, product_images(*)")
        .eq("is_active", true)
        .eq("is_unclassified", false)
        .order("created_at", { ascending: false })
        .limit(8),
      sb
        .from("products")
        .select("*, product_images(*)")
        .eq("is_active", true)
        .eq("is_unclassified", false)
        .order("sort_order", { ascending: true })
        .limit(24),
      sb
        .from("categories")
        .select("id, cover_image")
        .eq("is_active", true),
      sb
        .from("products")
        .select("id, product_images(*)")
        .eq("is_active", true)
        .eq("is_unclassified", false)
        .in("gender", ["Ladies", "Both"])
        .limit(1),
      sb
        .from("products")
        .select("id, product_images(*)")
        .eq("is_active", true)
        .eq("is_unclassified", false)
        .in("gender", ["Gents", "Both"])
        .limit(1),
    ]);

  if (featuredRes.error) {
    throw new Error(`Supabase showcase error: ${featuredRes.error.message}`);
  }

  type NestedRow = Omit<Product, "images"> & { product_images?: ProductImage[] };
  const featuredList = ((featuredRes.data ?? []) as unknown as NestedRow[])
    .map(mapNestedProduct)
    .filter((p) => p.images.length > 0);
  const latestArrivals = ((latestRes.data ?? []) as unknown as NestedRow[])
    .map(mapNestedProduct)
    .filter((p) => p.images.length > 0)
    .slice(0, 8);
  const poolList = ((poolRes.data ?? []) as unknown as NestedRow[])
    .map(mapNestedProduct)
    .filter((p) => p.images.length > 0);

  const featuredIds = new Set(featuredList.map((p) => p.id));
  const featuredProducts =
    featuredList.length >= 4
      ? featuredList.slice(0, 8)
      : [
          ...featuredList,
          ...poolList.filter((p) => !featuredIds.has(p.id)),
        ].slice(0, 8);

  const categoryCovers: Record<string, string> = {};
  for (const c of (catsRes.data ?? []) as Array<{ id: string; cover_image: string }>) {
    if (c.cover_image) categoryCovers[c.id] = c.cover_image;
  }
  for (const p of [...poolList, ...latestArrivals]) {
    if (p.category_id && !categoryCovers[p.category_id] && p.images[0]) {
      categoryCovers[p.category_id] =
        p.images[0].thumbnail_url || p.images[0].image_url;
    }
  }

  const ladiesRow = (ladiesRes.data?.[0] as NestedRow | undefined)
    ? mapNestedProduct(ladiesRes.data![0] as unknown as NestedRow)
    : null;
  const gentsRow = (gentsRes.data?.[0] as NestedRow | undefined)
    ? mapNestedProduct(gentsRes.data![0] as unknown as NestedRow)
    : null;

  return {
    featuredProducts,
    latestArrivals,
    popularPool: poolList,
    categoryCovers,
    ladiesPreviewImg: ladiesRow?.images[0]?.image_url || "",
    gentsPreviewImg: gentsRow?.images[0]?.image_url || "",
  };
}

const getCachedHomeShowcase = unstable_cache(
  buildSupabaseHomeShowcase,
  ["home-showcase-data"],
  { revalidate: 120, tags: ["catalogue"] }
);

export async function getHomeShowcaseData(): Promise<HomeShowcaseData> {
  if (isSupabaseAdminConfigured()) {
    try {
      return await getCachedHomeShowcase();
    } catch (err) {
      console.error("Home showcase load error:", err);
      return {
        featuredProducts: [],
        latestArrivals: [],
        popularPool: [],
        categoryCovers: {},
        ladiesPreviewImg: "",
        gentsPreviewImg: "",
      };
    }
  }

  const db = await readLocalDb();
  const active = db.products
    .filter((p) => p.is_active && !p.is_unclassified && p.images.length > 0)
    .map(normalizeProduct);

  const marked = active.filter((p) => p.is_featured);
  const featuredProducts =
    marked.length >= 4
      ? marked.slice(0, 8)
      : [...marked, ...active.filter((p) => !p.is_featured)].slice(0, 8);

  const latestArrivals = [...active]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 8);

  const categoryCovers: Record<string, string> = {};
  for (const c of db.categories) {
    if (c.cover_image) categoryCovers[c.id] = c.cover_image;
  }
  for (const p of active) {
    if (p.category_id && !categoryCovers[p.category_id] && p.images[0]) {
      categoryCovers[p.category_id] =
        p.images[0].thumbnail_url || p.images[0].image_url;
    }
  }

  return {
    featuredProducts,
    latestArrivals,
    popularPool: active.slice(0, 24),
    categoryCovers,
    ladiesPreviewImg:
      active.find((p) => p.gender === "Ladies" || p.gender === "Both")?.images[0]
        ?.image_url || "",
    gentsPreviewImg:
      active.find((p) => p.gender === "Gents" || p.gender === "Both")?.images[0]
        ?.image_url || "",
  };
}

export interface ProductQueryOptions {
  offset?: number;
  limit?: number;
  categorySlug?: string;
  categoryId?: string;
  subcategorySlug?: string;
  subcategoryId?: string;
  productTypeId?: string;
  gender?: string;
  featuredOnly?: boolean;
  q?: string;
  adminFilter?: "all" | "unclassified" | "hidden" | "featured";
  includeInactive?: boolean;
  ids?: string[];
}

async function runQueryProductsPage(
  options: ProductQueryOptions = {}
): Promise<ProductPageResult> {
  const offset = Math.max(0, Number(options.offset || 0));
  const limit = Math.min(100, Math.max(1, Number(options.limit || 20)));
  const includeInactive = options.includeInactive ?? false;
  const q = options.q?.trim() || "";
  const ids = options.ids?.filter(Boolean);

  const meta = await getCatalogueMeta({ includeInactive });

  let categoryId = options.categoryId || "";
  if (!categoryId && options.categorySlug) {
    categoryId =
      meta.categories.find((c) => c.slug === options.categorySlug)?.id || "";
    if (!categoryId) {
      return { products: [], totalCount: 0, hasMore: false, offset, limit };
    }
  }

  let subcategoryId = options.subcategoryId || "";
  if (!subcategoryId && options.subcategorySlug) {
    const matchedSub = meta.subcategories.find(
      (s) =>
        s.slug === options.subcategorySlug &&
        (!categoryId || s.category_id === categoryId)
    );
    if (!matchedSub) {
      return { products: [], totalCount: 0, hasMore: false, offset, limit };
    }
    subcategoryId = matchedSub.id;
  }

  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    type NestedRow = Omit<Product, "images"> & { product_images?: ProductImage[] };

    // Batch ID fetch for Wishlist & Recently Viewed (single round-trip)
    if (ids && ids.length > 0) {
      let query = sb
        .from("products")
        .select("*, product_images(*)")
        .in("id", ids.slice(0, 40));
      if (!includeInactive) {
        query = query.eq("is_active", true);
      }
      const { data, error } = await query;
      if (error || !data) {
        return { products: [], totalCount: 0, hasMore: false, offset: 0, limit };
      }
      const rows = (data as unknown as NestedRow[]).map(mapNestedProduct);
      const byId = new Map(rows.map((p) => [p.id, p]));
      const ordered = ids
        .map((id) => byId.get(id))
        .filter((p): p is Product => Boolean(p));
      return {
        products: ordered,
        totalCount: ordered.length,
        hasMore: false,
        offset: 0,
        limit: ordered.length || limit,
      };
    }

    // Smart Search Path (scores lightweight text metadata only -> fetches images ONLY for sliced page)
    if (q) {
      let searchQuery = sb
        .from("products")
        .select(
          "id, name, category_id, subcategory_id, product_type_id, gender, description, design_code, weight_grams, metal_color, purity, sort_order, is_featured, is_active, is_unclassified, created_at, updated_at"
        )
        .order("sort_order", { ascending: true });

      if (!includeInactive) searchQuery = searchQuery.eq("is_active", true);
      if (categoryId) searchQuery = searchQuery.eq("category_id", categoryId);
      if (subcategoryId)
        searchQuery = searchQuery.eq("subcategory_id", subcategoryId);
      if (options.productTypeId)
        searchQuery = searchQuery.eq("product_type_id", options.productTypeId);
      if (options.featuredOnly) searchQuery = searchQuery.eq("is_featured", true);
      if (options.gender && options.gender !== "All") {
        if (options.gender === "Ladies") {
          searchQuery = searchQuery.in("gender", ["Ladies", "Both"]);
        } else if (options.gender === "Gents") {
          searchQuery = searchQuery.in("gender", ["Gents", "Both"]);
        } else {
          searchQuery = searchQuery.eq("gender", options.gender);
        }
      }

      const { data: textRows, error } = await searchQuery;
      if (error || !textRows) {
        return { products: [], totalCount: 0, hasMore: false, offset, limit };
      }

      const lookup = {
        categories: meta.categories,
        subcategories: meta.subcategories,
        productTypes: meta.product_types,
      };

      const scored: Array<{ row: Product; score: number }> = [];
      for (const r of textRows as Array<Omit<Product, "images">>) {
        if (options.adminFilter === "unclassified" && !r.is_unclassified && r.category_id)
          continue;
        if (options.adminFilter === "hidden" && r.is_active) continue;
        if (options.adminFilter === "featured" && !r.is_featured) continue;

        const candidate = { ...r, images: [] } as Product;
        const score = scoreProductMatch(candidate, q, lookup);
        if (score > 0) {
          scored.push({ row: candidate, score });
        }
      }

      scored.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.row.sort_order - b.row.sort_order;
      });

      const totalCount = scored.length;
      const sliced = scored.slice(offset, offset + limit).map((s) => s.row);
      const imgMap = await fetchImagesForProducts(
        sb,
        sliced.map((p) => p.id),
        true
      );
      const products = sliced.map((p) => ({
        ...p,
        images: imgMap.get(p.id) ?? [],
      }));

      return {
        products,
        totalCount,
        hasMore: offset + products.length < totalCount,
        offset,
        limit,
      };
    }

    // Standard SQL Indexed Range Pagination Path (single nested round-trip)
    let query = sb
      .from("products")
      .select("*, product_images(*)", { count: "exact" });

    if (!includeInactive) {
      query = query.eq("is_active", true).eq("is_unclassified", false);
    }
    if (options.adminFilter === "unclassified") {
      query = query.or("is_unclassified.eq.true,category_id.is.null");
    } else if (options.adminFilter === "hidden") {
      query = query.eq("is_active", false);
    } else if (options.adminFilter === "featured") {
      query = query.eq("is_featured", true);
    }

    if (categoryId) query = query.eq("category_id", categoryId);
    if (subcategoryId) query = query.eq("subcategory_id", subcategoryId);
    if (options.productTypeId)
      query = query.eq("product_type_id", options.productTypeId);
    if (options.featuredOnly) query = query.eq("is_featured", true);

    if (options.gender && options.gender !== "All") {
      if (options.gender === "Ladies") {
        query = query.in("gender", ["Ladies", "Both"]);
      } else if (options.gender === "Gents") {
        query = query.in("gender", ["Gents", "Both"]);
      } else {
        query = query.eq("gender", options.gender);
      }
    }

    const { data, count, error } = await query
      .order("sort_order", { ascending: true })
      .range(offset, offset + limit - 1);

    if (error || !data) {
      return { products: [], totalCount: 0, hasMore: false, offset, limit };
    }

    const products = (data as unknown as NestedRow[]).map(mapNestedProduct);
    const totalCount = count ?? products.length;

    return {
      products,
      totalCount,
      hasMore: offset + products.length < totalCount,
      offset,
      limit,
    };
  }

  // Local fallback path
  const db = await readLocalDb();
  const lookup = {
    categories: meta.categories,
    subcategories: meta.subcategories,
    productTypes: meta.product_types,
  };

  if (ids && ids.length > 0) {
    const map = new Map(db.products.map((p) => [p.id, normalizeProduct(p)]));
    const list = ids
      .map((id) => map.get(id))
      .filter((p): p is Product => Boolean(p && (includeInactive || p.is_active)));
    return {
      products: list,
      totalCount: list.length,
      hasMore: false,
      offset: 0,
      limit: list.length || limit,
    };
  }

  const matched: Array<{ product: Product; score: number }> = [];
  for (const raw of db.products) {
    const p = normalizeProduct(raw);
    if (!includeInactive && (!p.is_active || (p.is_unclassified && !q))) continue;
    if (options.adminFilter === "unclassified" && !p.is_unclassified && p.category_id)
      continue;
    if (options.adminFilter === "hidden" && p.is_active) continue;
    if (options.adminFilter === "featured" && !p.is_featured) continue;
    if (categoryId && p.category_id !== categoryId) continue;
    if (subcategoryId && p.subcategory_id !== subcategoryId) continue;
    if (options.productTypeId && p.product_type_id !== options.productTypeId)
      continue;
    if (options.featuredOnly && !p.is_featured) continue;
    if (options.gender && options.gender !== "All") {
      if (options.gender === "Ladies" && p.gender !== "Ladies" && p.gender !== "Both")
        continue;
      if (options.gender === "Gents" && p.gender !== "Gents" && p.gender !== "Both")
        continue;
      if (
        options.gender !== "Ladies" &&
        options.gender !== "Gents" &&
        p.gender !== options.gender
      )
        continue;
    }

    const score = q ? scoreProductMatch(p, q, lookup) : 1;
    if (score > 0) matched.push({ product: p, score });
  }

  matched.sort((a, b) => {
    if (q && b.score !== a.score) return b.score - a.score;
    return a.product.sort_order - b.product.sort_order;
  });

  const sliced = matched.slice(offset, offset + limit).map((m) => m.product);
  return {
    products: sliced,
    totalCount: matched.length,
    hasMore: offset + sliced.length < matched.length,
    offset,
    limit,
  };
}

const getCachedPublicProductsPage = unstable_cache(
  async (serializedOptions: string) => {
    const opts = JSON.parse(serializedOptions) as ProductQueryOptions;
    return runQueryProductsPage(opts);
  },
  ["products-page-public"],
  { revalidate: 120, tags: ["catalogue"] }
);

export async function queryProductsPage(
  options: ProductQueryOptions = {}
): Promise<ProductPageResult> {
  if (
    isSupabaseAdminConfigured() &&
    !options.includeInactive &&
    !options.q?.trim() &&
    !options.ids?.length
  ) {
    try {
      return await getCachedPublicProductsPage(JSON.stringify(options));
    } catch {
      return runQueryProductsPage(options);
    }
  }
  return runQueryProductsPage(options);
}

export async function getProductById(
  id: string,
  includeInactive = false
): Promise<Product | null> {
  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    let query = sb.from("products").select("*, product_images(*)").eq("id", id);
    if (!includeInactive) {
      query = query.eq("is_active", true);
    }
    const { data, error } = await query.maybeSingle();
    if (error || !data) return null;
    return mapNestedProduct(
      data as unknown as Omit<Product, "images"> & {
        product_images?: ProductImage[];
      }
    );
  }

  const db = await readLocalDb();
  const found = db.products.find(
    (p) => p.id === id && (includeInactive || p.is_active)
  );
  return found ? normalizeProduct(found) : null;
}

async function fetchProductDetailBundleRaw(
  id: string,
  includeInactive = false
): Promise<{ product: Product; relatedProducts: Product[] } | null> {
  const product = await getProductById(id, includeInactive);
  if (!product) return null;

  let candidateList: Product[] = [];
  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    let relQuery = sb
      .from("products")
      .select("*, product_images(*)")
      .eq("is_active", true)
      .eq("is_unclassified", false)
      .neq("id", product.id)
      .order("sort_order", { ascending: true })
      .limit(12);
    if (product.category_id) {
      relQuery = relQuery.eq("category_id", product.category_id);
    }
    const { data } = await relQuery;
    type NestedRow = Omit<Product, "images"> & { product_images?: ProductImage[] };
    candidateList = ((data ?? []) as unknown as NestedRow[]).map(
      mapNestedProduct
    );
  } else {
    const page = product.category_id
      ? await runQueryProductsPage({
          categoryId: product.category_id,
          limit: 12,
          offset: 0,
          includeInactive: false,
        })
      : await runQueryProductsPage({
          limit: 12,
          offset: 0,
          includeInactive: false,
        });
    candidateList = page.products.filter((p) => p.id !== product.id);
  }

  candidateList.sort((a, b) => {
    const scoreOf = (p: Product) => {
      let s = 0;
      if (p.category_id === product.category_id) s += 100;
      if (product.product_type_id && p.product_type_id === product.product_type_id)
        s += 60;
      if (product.subcategory_id && p.subcategory_id === product.subcategory_id)
        s += 40;
      if (p.gender === product.gender) s += 10;
      return s;
    };
    return scoreOf(b) - scoreOf(a);
  });

  return {
    product,
    relatedProducts: candidateList.slice(0, 4),
  };
}

const getCachedPublicProductDetail = unstable_cache(
  async (id: string) => fetchProductDetailBundleRaw(id, false),
  ["product-detail-public"],
  { revalidate: 120, tags: ["catalogue"] }
);

export async function getProductDetailBundle(
  id: string,
  includeInactive = false
): Promise<{ product: Product; relatedProducts: Product[] } | null> {
  if (isSupabaseAdminConfigured() && !includeInactive) {
    try {
      return await getCachedPublicProductDetail(id);
    } catch {
      return fetchProductDetailBundleRaw(id, false);
    }
  }
  return fetchProductDetailBundleRaw(id, includeInactive);
}

export interface UploadedImagePayload {
  image_url: string;
  storage_path: string;
  thumbnail_url?: string;
  media_type?: "image" | "video";
  poster_url?: string;
  width: number;
  height: number;
}

export interface CreateProductInput {
  name: string;
  category_id: string | null;
  subcategory_id?: string | null;
  product_type_id?: string | null;
  gender?: GenderType;
  description?: string;
  design_code?: string;
  weight_grams?: string;
  metal_color?: string;
  purity?: string;
  is_featured?: boolean;
  is_active?: boolean;
  is_unclassified?: boolean;
  images: UploadedImagePayload[];
}

export async function createProduct(
  input: CreateProductInput
): Promise<Product> {
  if (!input.name.trim()) {
    throw new Error("Product name is required.");
  }
  if (!input.images.length) {
    throw new Error("At least one product image is required.");
  }

  const now = nowIso();

  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    const [catRes, maxRes] = await Promise.all([
      input.category_id
        ? sb.from("categories").select("*").eq("id", input.category_id).maybeSingle()
        : Promise.resolve({ data: null }),
      sb
        .from("products")
        .select("sort_order")
        .order("sort_order", { ascending: false })
        .limit(1),
    ]);

    const category = (catRes.data as Category | null) ?? null;
    const resolvedGender = resolveGenderForCategory(category, input.gender);
    const isUnclassified = input.is_unclassified ?? !category;
    const nextOrder =
      ((maxRes.data?.[0]?.sort_order as number | undefined) || 0) + 1;

    const { data: prodRow, error: prodErr } = await sb
      .from("products")
      .insert({
        name: input.name.trim(),
        category_id: category?.id ?? null,
        subcategory_id: input.subcategory_id ?? null,
        product_type_id: input.product_type_id ?? null,
        gender: resolvedGender,
        description: input.description?.trim() ?? "",
        design_code:
          input.design_code?.trim() ||
          `SC-${String(nextOrder).padStart(3, "0")}`,
        weight_grams: input.weight_grams?.trim() ?? "",
        metal_color: input.metal_color?.trim() ?? "",
        purity: input.purity?.trim() ?? "",
        sort_order: nextOrder,
        is_featured: Boolean(input.is_featured),
        is_active: input.is_active ?? true,
        is_unclassified: isUnclassified,
      })
      .select()
      .single();

    if (prodErr || !prodRow) {
      throw new Error(prodErr?.message || "Failed to create product.");
    }

    const imgRows = input.images.map((img, idx) => ({
      product_id: prodRow.id,
      image_url: img.image_url,
      storage_path: img.storage_path,
      thumbnail_url: img.thumbnail_url || img.image_url,
      media_type: img.media_type || "image",
      poster_url: img.poster_url || "",
      width: img.width || 800,
      height: img.height || 800,
      aspect_ratio: img.height ? Number((img.width / img.height).toFixed(3)) : 1,
      orientation: getOrientation(img.width, img.height),
      sort_order: idx + 1,
      is_primary: idx === 0,
    }));

    const { data: insertedImgs, error: imgErr } = await sb
      .from("product_images")
      .insert(imgRows)
      .select();

    if (imgErr) {
      throw new Error(imgErr.message);
    }

    invalidateCatalogueCache();
    return normalizeProduct({
      ...(prodRow as Omit<Product, "images">),
      images: (insertedImgs ?? []) as ProductImage[],
    });
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const category = input.category_id
      ? db.categories.find((c) => c.id === input.category_id) ?? null
      : null;
    const resolvedGender = resolveGenderForCategory(category, input.gender);
    const isUnclassified = input.is_unclassified ?? !category;
    const pid = randomUuid();
    const order =
      db.products.reduce((max, p) => Math.max(max, p.sort_order), 0) + 1;

    const images: ProductImage[] = input.images.map((img, idx) => ({
      id: randomUuid(),
      product_id: pid,
      image_url: img.image_url,
      storage_path: img.storage_path,
      thumbnail_url: img.thumbnail_url || img.image_url,
      media_type: img.media_type || "image",
      poster_url: img.poster_url || "",
      width: img.width || 800,
      height: img.height || 800,
      aspect_ratio: img.height ? Number((img.width / img.height).toFixed(3)) : 1,
      orientation: getOrientation(img.width, img.height),
      sort_order: idx + 1,
      is_primary: idx === 0,
      created_at: now,
    }));

    const product: Product = {
      id: pid,
      name: input.name.trim(),
      category_id: category?.id ?? null,
      subcategory_id: input.subcategory_id ?? null,
      product_type_id: input.product_type_id ?? null,
      gender: resolvedGender,
      description: input.description?.trim() ?? "",
      design_code:
        input.design_code?.trim() || `SC-${String(order).padStart(3, "0")}`,
      weight_grams: input.weight_grams?.trim() ?? "",
      metal_color: input.metal_color?.trim() ?? "",
      purity: input.purity?.trim() ?? "",
      sort_order: order,
      is_featured: Boolean(input.is_featured),
      is_active: input.is_active ?? true,
      is_unclassified: isUnclassified,
      created_at: now,
      updated_at: now,
      images,
    };

    db.products.push(product);
    if (category) {
      const catTarget = db.categories.find((c) => c.id === category.id);
      if (catTarget && !catTarget.cover_image && images[0]) {
        catTarget.cover_image = images[0].thumbnail_url || images[0].image_url;
        catTarget.updated_at = now;
      }
    }

    await writeLocalDb(db);
    invalidateCatalogueCache();
    return normalizeProduct(product);
  });
}

export interface UpdateProductInput {
  name?: string;
  category_id?: string | null;
  subcategory_id?: string | null;
  product_type_id?: string | null;
  gender?: GenderType;
  description?: string;
  design_code?: string;
  weight_grams?: string;
  metal_color?: string;
  purity?: string;
  is_featured?: boolean;
  is_active?: boolean;
  is_unclassified?: boolean;
  images?: UploadedImagePayload[];
}

export async function updateProduct(
  id: string,
  patch: UpdateProductInput
): Promise<Product | null> {
  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    const existing = await getProductById(id, true);
    if (!existing) return null;

    const targetCategoryId =
      patch.category_id !== undefined ? patch.category_id : existing.category_id;
    const category = targetCategoryId
      ? ((
          await sb
            .from("categories")
            .select("*")
            .eq("id", targetCategoryId)
            .maybeSingle()
        ).data as Category | null)
      : null;

    const resolvedGender = resolveGenderForCategory(
      category,
      patch.gender ?? existing.gender
    );
    const isUnclassified =
      patch.is_unclassified !== undefined ? patch.is_unclassified : !category;

    const { data: updated, error } = await sb
      .from("products")
      .update({
        name: patch.name !== undefined ? patch.name.trim() : existing.name,
        category_id: category?.id ?? null,
        subcategory_id:
          patch.subcategory_id !== undefined
            ? patch.subcategory_id
            : existing.subcategory_id,
        product_type_id:
          patch.product_type_id !== undefined
            ? patch.product_type_id
            : existing.product_type_id,
        gender: resolvedGender,
        description:
          patch.description !== undefined
            ? patch.description.trim()
            : existing.description,
        design_code:
          patch.design_code !== undefined
            ? patch.design_code.trim()
            : existing.design_code,
        weight_grams:
          patch.weight_grams !== undefined
            ? patch.weight_grams.trim()
            : existing.weight_grams ?? "",
        metal_color:
          patch.metal_color !== undefined
            ? patch.metal_color.trim()
            : existing.metal_color ?? "",
        purity:
          patch.purity !== undefined
            ? patch.purity.trim()
            : existing.purity ?? "",
        is_featured:
          patch.is_featured !== undefined
            ? patch.is_featured
            : existing.is_featured,
        is_active:
          patch.is_active !== undefined ? patch.is_active : existing.is_active,
        is_unclassified: isUnclassified,
      })
      .eq("id", id)
      .select()
      .single();

    if (error || !updated) {
      throw new Error(error?.message || "Failed to update product.");
    }

    let images = existing.images;
    if (patch.images && patch.images.length > 0) {
      await sb.from("product_images").delete().eq("product_id", id);
      const imgRows = patch.images.map((img, idx) => ({
        product_id: id,
        image_url: img.image_url,
        storage_path: img.storage_path,
        thumbnail_url: img.thumbnail_url || img.image_url,
        media_type: img.media_type || "image",
        poster_url: img.poster_url || "",
        width: img.width || 800,
        height: img.height || 800,
        aspect_ratio: img.height ? Number((img.width / img.height).toFixed(3)) : 1,
        orientation: getOrientation(img.width, img.height),
        sort_order: idx + 1,
        is_primary: idx === 0,
      }));
      const { data: inserted } = await sb
        .from("product_images")
        .insert(imgRows)
        .select();
      images = (inserted ?? []) as ProductImage[];
    }

    invalidateCatalogueCache();
    return normalizeProduct({
      ...(updated as Omit<Product, "images">),
      images,
    });
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const idx = db.products.findIndex((p) => p.id === id);
    if (idx === -1) return null;

    const current = db.products[idx];
    const targetCategoryId =
      patch.category_id !== undefined ? patch.category_id : current.category_id;
    const category = targetCategoryId
      ? db.categories.find((c) => c.id === targetCategoryId) ?? null
      : null;
    const resolvedGender = resolveGenderForCategory(
      category,
      patch.gender ?? current.gender
    );
    const isUnclassified =
      patch.is_unclassified !== undefined ? patch.is_unclassified : !category;
    const now = nowIso();
    const updatedImages: ProductImage[] =
      patch.images && patch.images.length > 0
        ? patch.images.map((img, i) => ({
            id: randomUuid(),
            product_id: id,
            image_url: img.image_url,
            storage_path: img.storage_path,
            thumbnail_url: img.thumbnail_url || img.image_url,
            media_type: img.media_type || "image",
            poster_url: img.poster_url || "",
            width: img.width || 800,
            height: img.height || 800,
            aspect_ratio: img.height
              ? Number((img.width / img.height).toFixed(3))
              : 1,
            orientation: getOrientation(img.width, img.height),
            sort_order: i + 1,
            is_primary: i === 0,
            created_at: now,
          }))
        : current.images;

    const next: Product = {
      ...current,
      name: patch.name !== undefined ? patch.name.trim() : current.name,
      category_id: category?.id ?? null,
      subcategory_id:
        patch.subcategory_id !== undefined
          ? patch.subcategory_id
          : current.subcategory_id,
      product_type_id:
        patch.product_type_id !== undefined
          ? patch.product_type_id
          : current.product_type_id,
      gender: resolvedGender,
      description:
        patch.description !== undefined
          ? patch.description.trim()
          : current.description,
      design_code:
        patch.design_code !== undefined
          ? patch.design_code.trim()
          : current.design_code,
      weight_grams:
        patch.weight_grams !== undefined
          ? patch.weight_grams.trim()
          : current.weight_grams ?? "",
      metal_color:
        patch.metal_color !== undefined
          ? patch.metal_color.trim()
          : current.metal_color ?? "",
      purity:
        patch.purity !== undefined
          ? patch.purity.trim()
          : current.purity ?? "",
      is_featured:
        patch.is_featured !== undefined
          ? patch.is_featured
          : current.is_featured,
      is_active:
        patch.is_active !== undefined ? patch.is_active : current.is_active,
      is_unclassified: isUnclassified,
      updated_at: now,
      images: updatedImages,
    };

    db.products[idx] = next;
    await writeLocalDb(db);
    invalidateCatalogueCache();
    return normalizeProduct(next);
  });
}

export async function deleteProduct(id: string): Promise<boolean> {
  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    const { data: imgs } = await sb
      .from("product_images")
      .select("storage_path, thumbnail_url")
      .eq("product_id", id);

    const { error } = await sb.from("products").delete().eq("id", id);
    if (error) throw new Error(error.message);

    const r2Paths: string[] = [];
    for (const img of (imgs ?? []) as Array<{
      storage_path?: string;
      thumbnail_url?: string;
    }>) {
      if (img.storage_path) r2Paths.push(img.storage_path);
      const tPath = deriveThumbStoragePath(img.thumbnail_url);
      if (tPath) r2Paths.push(tPath);
    }
    await deleteR2Objects(r2Paths);
    invalidateCatalogueCache();
    return true;
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const target = db.products.find((p) => p.id === id);
    if (!target) return false;
    db.products = db.products.filter((p) => p.id !== id);
    await writeLocalDb(db);

    for (const img of target.images) {
      await deleteLocalFileIfPresent(img.image_url);
      if (img.thumbnail_url) await deleteLocalFileIfPresent(img.thumbnail_url);
    }
    invalidateCatalogueCache();
    return true;
  });
}

export async function reorderProducts(orderedIds: string[]): Promise<void> {
  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    const chunkSize = 20;
    for (let i = 0; i < orderedIds.length; i += chunkSize) {
      const chunk = orderedIds.slice(i, i + chunkSize);
      await Promise.all(
        chunk.map((pid, idx) =>
          sb
            .from("products")
            .update({ sort_order: i + idx + 1 })
            .eq("id", pid)
        )
      );
    }
    invalidateCatalogueCache();
    return;
  }

  await withWriteLock(async () => {
    const db = await readLocalDb();
    const rank = new Map<string, number>();
    orderedIds.forEach((pid, idx) => rank.set(pid, idx + 1));
    let tail = orderedIds.length + 1;
    for (const prod of db.products) {
      const r = rank.get(prod.id);
      prod.sort_order = r !== undefined ? r : tail++;
    }
    db.products.sort((a, b) => a.sort_order - b.sort_order);
    await writeLocalDb(db);
    invalidateCatalogueCache();
  });
}

export async function createCategory(input: {
  name: string;
  gender_rule?: "Ladies" | "Gents" | "Both";
  description?: string;
}): Promise<Category> {
  const name = input.name.trim();
  if (!name) throw new Error("Category name is required.");
  const slug = slugify(name);
  if (!slug) throw new Error("Invalid category name.");
  const now = nowIso();
  const rule = input.gender_rule || "Both";
  const allowed_genders: GenderType[] =
    rule === "Ladies"
      ? ["Ladies"]
      : rule === "Gents"
      ? ["Gents"]
      : ["Ladies", "Gents", "Both"];
  const fixed_gender: GenderType | null = rule === "Both" ? null : rule;

  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    const { data: existing } = await sb
      .from("categories")
      .select("sort_order")
      .order("sort_order", { ascending: false })
      .limit(1);
    const nextOrder = ((existing?.[0]?.sort_order as number) || 0) + 1;
    const { data, error } = await sb
      .from("categories")
      .insert({
        slug,
        name,
        allowed_genders,
        fixed_gender,
        description: input.description?.trim() ?? "",
        cover_image: "",
        sort_order: nextOrder,
        is_active: true,
      })
      .select()
      .single();
    if (error || !data)
      throw new Error(error?.message || "Failed to add category.");
    invalidateCatalogueCache();
    return data as Category;
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    if (db.categories.some((c) => c.slug === slug)) {
      throw new Error(`Category "${name}" already exists.`);
    }
    const nextOrder =
      db.categories.reduce((m, c) => Math.max(m, c.sort_order), 0) + 1;
    const cat: Category = {
      id: randomUuid(),
      slug,
      name,
      allowed_genders,
      fixed_gender,
      description: input.description?.trim() ?? "",
      cover_image: "",
      sort_order: nextOrder,
      is_active: true,
      created_at: now,
      updated_at: now,
    };
    db.categories.push(cat);
    await writeLocalDb(db);
    invalidateCatalogueCache();
    return cat;
  });
}

export async function updateCategoryName(
  id: string,
  nameInput: string
): Promise<Category> {
  const name = nameInput.trim();
  if (!name) throw new Error("Category name is required.");
  const slug = slugify(name);
  if (!slug) throw new Error("Invalid category name.");
  const now = nowIso();

  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    const { data: conflict } = await sb
      .from("categories")
      .select("id")
      .eq("slug", slug)
      .neq("id", id)
      .limit(1);
    if (conflict && conflict.length > 0) {
      throw new Error(`Another category named "${name}" already exists.`);
    }
    const { data, error } = await sb
      .from("categories")
      .update({ name, slug, updated_at: now })
      .eq("id", id)
      .select()
      .single();
    if (error || !data) {
      throw new Error(error?.message || "Failed to rename category.");
    }
    invalidateCatalogueCache();
    return data as Category;
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const target = db.categories.find((c) => c.id === id);
    if (!target) throw new Error("Category not found.");
    if (db.categories.some((c) => c.id !== id && c.slug === slug)) {
      throw new Error(`Another category named "${name}" already exists.`);
    }
    target.name = name;
    target.slug = slug;
    target.updated_at = now;
    await writeLocalDb(db);
    invalidateCatalogueCache();
    return target;
  });
}

export async function deleteCategory(id: string): Promise<boolean> {
  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    const { error } = await sb.from("categories").delete().eq("id", id);
    if (error) throw new Error(error.message);
    invalidateCatalogueCache();
    return true;
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const before = db.categories.length;
    db.categories = db.categories.filter((c) => c.id !== id);
    db.subcategories = db.subcategories.filter((s) => s.category_id !== id);
    db.product_types = db.product_types.filter((t) => t.category_id !== id);
    for (const p of db.products) {
      if (p.category_id === id) {
        p.category_id = null;
        p.subcategory_id = null;
        p.product_type_id = null;
        p.is_unclassified = true;
      }
    }
    await writeLocalDb(db);
    invalidateCatalogueCache();
    return db.categories.length < before;
  });
}

export async function createSubcategory(input: {
  category_id: string;
  name: string;
  description?: string;
}): Promise<Subcategory> {
  const name = input.name.trim();
  if (!name) throw new Error("Subcategory name is required.");
  const slug = slugify(name);
  const now = nowIso();

  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    const { data: existing } = await sb
      .from("subcategories")
      .select("sort_order")
      .order("sort_order", { ascending: false })
      .limit(1);
    const nextOrder = ((existing?.[0]?.sort_order as number) || 0) + 1;
    const { data, error } = await sb
      .from("subcategories")
      .insert({
        category_id: input.category_id,
        slug,
        name,
        description: input.description?.trim() ?? "",
        sort_order: nextOrder,
        is_active: true,
      })
      .select()
      .single();
    if (error || !data)
      throw new Error(error?.message || "Failed to add subcategory.");
    invalidateCatalogueCache();
    return data as Subcategory;
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const nextOrder =
      db.subcategories.reduce((m, s) => Math.max(m, s.sort_order), 0) + 1;
    const sub: Subcategory = {
      id: randomUuid(),
      category_id: input.category_id,
      slug,
      name,
      description: input.description?.trim() ?? "",
      sort_order: nextOrder,
      is_active: true,
      created_at: now,
      updated_at: now,
    };
    db.subcategories.push(sub);
    await writeLocalDb(db);
    invalidateCatalogueCache();
    return sub;
  });
}

export async function updateSubcategoryName(
  id: string,
  nameInput: string
): Promise<Subcategory> {
  const name = nameInput.trim();
  if (!name) throw new Error("Subcategory name is required.");
  const slug = slugify(name);
  if (!slug) throw new Error("Invalid subcategory name.");
  const now = nowIso();

  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    const { data: current, error: fetchErr } = await sb
      .from("subcategories")
      .select("category_id")
      .eq("id", id)
      .single();
    if (fetchErr || !current) {
      throw new Error(fetchErr?.message || "Subcategory not found.");
    }
    const { data: conflict } = await sb
      .from("subcategories")
      .select("id")
      .eq("category_id", current.category_id)
      .eq("slug", slug)
      .neq("id", id)
      .limit(1);
    if (conflict && conflict.length > 0) {
      throw new Error(`Subcategory "${name}" already exists in this category.`);
    }
    const { data, error } = await sb
      .from("subcategories")
      .update({ name, slug, updated_at: now })
      .eq("id", id)
      .select()
      .single();
    if (error || !data) {
      throw new Error(error?.message || "Failed to rename subcategory.");
    }
    invalidateCatalogueCache();
    return data as Subcategory;
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const target = db.subcategories.find((s) => s.id === id);
    if (!target) throw new Error("Subcategory not found.");
    if (
      db.subcategories.some(
        (s) =>
          s.id !== id && s.category_id === target.category_id && s.slug === slug
      )
    ) {
      throw new Error(`Subcategory "${name}" already exists in this category.`);
    }
    target.name = name;
    target.slug = slug;
    target.updated_at = now;
    await writeLocalDb(db);
    invalidateCatalogueCache();
    return target;
  });
}

export async function deleteSubcategory(id: string): Promise<boolean> {
  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    const { error } = await sb.from("subcategories").delete().eq("id", id);
    if (error) throw new Error(error.message);
    invalidateCatalogueCache();
    return true;
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const before = db.subcategories.length;
    db.subcategories = db.subcategories.filter((s) => s.id !== id);
    for (const p of db.products) {
      if (p.subcategory_id === id) p.subcategory_id = null;
    }
    await writeLocalDb(db);
    invalidateCatalogueCache();
    return db.subcategories.length < before;
  });
}

export async function createProductType(input: {
  category_id: string;
  subcategory_id?: string | null;
  name: string;
}): Promise<ProductType> {
  const name = input.name.trim();
  if (!name) throw new Error("Product type name is required.");
  const slug = slugify(name);
  const now = nowIso();

  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    const { data: existing } = await sb
      .from("product_types")
      .select("sort_order")
      .order("sort_order", { ascending: false })
      .limit(1);
    const nextOrder = ((existing?.[0]?.sort_order as number) || 0) + 1;
    const { data, error } = await sb
      .from("product_types")
      .insert({
        category_id: input.category_id,
        subcategory_id: input.subcategory_id ?? null,
        slug,
        name,
        sort_order: nextOrder,
        is_active: true,
      })
      .select()
      .single();
    if (error || !data)
      throw new Error(error?.message || "Failed to add product type.");
    invalidateCatalogueCache();
    return data as ProductType;
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const nextOrder =
      db.product_types.reduce((m, t) => Math.max(m, t.sort_order), 0) + 1;
    const pt: ProductType = {
      id: randomUuid(),
      category_id: input.category_id,
      subcategory_id: input.subcategory_id ?? null,
      slug,
      name,
      sort_order: nextOrder,
      is_active: true,
      created_at: now,
    };
    db.product_types.push(pt);
    await writeLocalDb(db);
    invalidateCatalogueCache();
    return pt;
  });
}

export async function updateProductTypeName(
  id: string,
  nameInput: string
): Promise<ProductType> {
  const name = nameInput.trim();
  if (!name) throw new Error("Style name is required.");
  const slug = slugify(name);
  if (!slug) throw new Error("Invalid style name.");

  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    const { data: current, error: fetchErr } = await sb
      .from("product_types")
      .select("category_id")
      .eq("id", id)
      .single();
    if (fetchErr || !current) {
      throw new Error(fetchErr?.message || "Style type not found.");
    }
    const { data: conflict } = await sb
      .from("product_types")
      .select("id")
      .eq("category_id", current.category_id)
      .eq("slug", slug)
      .neq("id", id)
      .limit(1);
    if (conflict && conflict.length > 0) {
      throw new Error(`Style "${name}" already exists in this category.`);
    }
    const { data, error } = await sb
      .from("product_types")
      .update({ name, slug })
      .eq("id", id)
      .select()
      .single();
    if (error || !data) {
      throw new Error(error?.message || "Failed to rename style.");
    }
    invalidateCatalogueCache();
    return data as ProductType;
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const target = db.product_types.find((t) => t.id === id);
    if (!target) throw new Error("Style type not found.");
    if (
      db.product_types.some(
        (t) =>
          t.id !== id && t.category_id === target.category_id && t.slug === slug
      )
    ) {
      throw new Error(`Style "${name}" already exists in this category.`);
    }
    target.name = name;
    target.slug = slug;
    await writeLocalDb(db);
    invalidateCatalogueCache();
    return target;
  });
}

export async function deleteProductType(id: string): Promise<boolean> {
  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    const { error } = await sb.from("product_types").delete().eq("id", id);
    if (error) throw new Error(error.message);
    invalidateCatalogueCache();
    return true;
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const before = db.product_types.length;
    db.product_types = db.product_types.filter((t) => t.id !== id);
    for (const p of db.products) {
      if (p.product_type_id === id) p.product_type_id = null;
    }
    await writeLocalDb(db);
    invalidateCatalogueCache();
    return db.product_types.length < before;
  });
}

export async function createHeroBanner(input: {
  title: string;
  subtitle?: string;
  cta_label?: string;
  link_url?: string;
  image_url: string;
  storage_path: string;
  width: number;
  height: number;
  focal_point?: string;
  is_active?: boolean;
}): Promise<HeroBanner> {
  const now = nowIso();
  const orientation = getOrientation(input.width, input.height);
  const aspect_ratio = input.height
    ? Number((input.width / input.height).toFixed(3))
    : 1.5;

  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    const { data: maxRows } = await sb
      .from("hero_banners")
      .select("sort_order")
      .order("sort_order", { ascending: false })
      .limit(1);
    const nextOrder = ((maxRows?.[0]?.sort_order as number) || 0) + 1;
    const { data, error } = await sb
      .from("hero_banners")
      .insert({
        title: input.title.trim(),
        subtitle: input.subtitle?.trim() ?? "",
        cta_label: input.cta_label?.trim() || "Explore Collection",
        link_url: input.link_url?.trim() || "/catalogue",
        image_url: input.image_url,
        storage_path: input.storage_path,
        width: input.width || 1200,
        height: input.height || 600,
        aspect_ratio,
        orientation,
        focal_point: input.focal_point || "center",
        sort_order: nextOrder,
        is_active: input.is_active ?? true,
      })
      .select()
      .single();
    if (error || !data)
      throw new Error(error?.message || "Failed to create banner.");
    invalidateCatalogueCache();
    return normalizeBanner(data as HeroBanner);
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const nextOrder =
      db.hero_banners.reduce((m, b) => Math.max(m, b.sort_order), 0) + 1;
    const banner: HeroBanner = {
      id: randomUuid(),
      title: input.title.trim(),
      subtitle: input.subtitle?.trim() ?? "",
      cta_label: input.cta_label?.trim() || "Explore Collection",
      link_url: input.link_url?.trim() || "/catalogue",
      image_url: input.image_url,
      storage_path: input.storage_path,
      width: input.width || 1200,
      height: input.height || 600,
      aspect_ratio,
      orientation,
      focal_point: input.focal_point || "center",
      sort_order: nextOrder,
      is_active: input.is_active ?? true,
      created_at: now,
      updated_at: now,
    };
    db.hero_banners.push(banner);
    await writeLocalDb(db);
    invalidateCatalogueCache();
    return normalizeBanner(banner);
  });
}

export async function updateHeroBanner(
  id: string,
  patch: Partial<HeroBanner>
): Promise<HeroBanner | null> {
  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    const { data, error } = await sb
      .from("hero_banners")
      .update({
        ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
        ...(patch.subtitle !== undefined
          ? { subtitle: patch.subtitle.trim() }
          : {}),
        ...(patch.cta_label !== undefined
          ? { cta_label: patch.cta_label.trim() }
          : {}),
        ...(patch.link_url !== undefined
          ? { link_url: patch.link_url.trim() }
          : {}),
        ...(patch.focal_point !== undefined
          ? { focal_point: patch.focal_point }
          : {}),
        ...(patch.is_active !== undefined ? { is_active: patch.is_active } : {}),
        ...(patch.image_url !== undefined ? { image_url: patch.image_url } : {}),
        ...(patch.storage_path !== undefined
          ? { storage_path: patch.storage_path }
          : {}),
      })
      .eq("id", id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    invalidateCatalogueCache();
    return data ? normalizeBanner(data as HeroBanner) : null;
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const idx = db.hero_banners.findIndex((b) => b.id === id);
    if (idx === -1) return null;
    const current = db.hero_banners[idx];
    const updated: HeroBanner = {
      ...current,
      ...patch,
      title: patch.title !== undefined ? patch.title.trim() : current.title,
      subtitle:
        patch.subtitle !== undefined
          ? patch.subtitle.trim()
          : current.subtitle,
      updated_at: nowIso(),
    };
    db.hero_banners[idx] = updated;
    await writeLocalDb(db);
    invalidateCatalogueCache();
    return normalizeBanner(updated);
  });
}

export async function deleteHeroBanner(id: string): Promise<boolean> {
  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    const { data: banner } = await sb
      .from("hero_banners")
      .select("storage_path")
      .eq("id", id)
      .maybeSingle();

    const { error } = await sb.from("hero_banners").delete().eq("id", id);
    if (error) throw new Error(error.message);
    if (banner?.storage_path) {
      await deleteR2Objects([banner.storage_path as string]);
    }
    invalidateCatalogueCache();
    return true;
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const target = db.hero_banners.find((b) => b.id === id);
    if (!target) return false;
    db.hero_banners = db.hero_banners.filter((b) => b.id !== id);
    await writeLocalDb(db);
    await deleteLocalFileIfPresent(target.image_url);
    invalidateCatalogueCache();
    return true;
  });
}

export async function reorderHeroBanners(orderedIds: string[]): Promise<void> {
  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    await Promise.all(
      orderedIds.map((bid, idx) =>
        sb.from("hero_banners").update({ sort_order: idx + 1 }).eq("id", bid)
      )
    );
    invalidateCatalogueCache();
    return;
  }

  await withWriteLock(async () => {
    const db = await readLocalDb();
    const rank = new Map<string, number>();
    orderedIds.forEach((bid, idx) => rank.set(bid, idx + 1));
    let tail = orderedIds.length + 1;
    for (const banner of db.hero_banners) {
      const r = rank.get(banner.id);
      banner.sort_order = r !== undefined ? r : tail++;
    }
    db.hero_banners.sort((a, b) => a.sort_order - b.sort_order);
    await writeLocalDb(db);
    invalidateCatalogueCache();
  });
}

export async function getWhatsAppContacts(): Promise<WhatsAppContact[]> {
  const meta = await getCatalogueMeta();
  return meta.whatsapp_contacts ?? [];
}

export async function updateWhatsAppContacts(
  input: Array<{ id?: string; label?: string; number?: string }>
): Promise<WhatsAppContact[]> {
  const contacts = sanitizeWhatsAppContacts(input);

  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    const { error } = await sb.from("store_settings").upsert(
      {
        id: "default",
        whatsapp_contacts: contacts,
        updated_at: nowIso(),
      },
      { onConflict: "id" }
    );
    if (error) {
      throw new Error(error.message);
    }
    invalidateCatalogueCache();
    return contacts;
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    db.whatsapp_contacts = contacts;
    await writeLocalDb(db);
    invalidateCatalogueCache();
    return contacts;
  });
}

export async function saveUploadedMedia(
  fileBytes: Uint8Array,
  originalName: string,
  contentType: string,
  folder: "products" | "products/thumbs" | "banners"
): Promise<{ image_url: string; storage_path: string }> {
  const lastDot = originalName.lastIndexOf(".");
  const rawBase = lastDot > 0 ? originalName.slice(0, lastDot) : originalName;
  const rawExt = lastDot > 0 ? `.${originalName.slice(lastDot + 1).toLowerCase()}` : "";

  const safeBase =
    rawBase.replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 48) || "jewellery";
  const allowedExts = new Set([
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
    ".avif",
    ".mp4",
    ".webm",
    ".mov",
  ]);
  const isVideo =
    contentType.startsWith("video/") || [".mp4", ".webm", ".mov"].includes(rawExt);
  const finalExt = allowedExts.has(rawExt) ? rawExt : isVideo ? ".mp4" : ".webp";
  const filename = `${Date.now()}-${randomHex(4)}-${safeBase}${finalExt}`;
  const storagePath = `${folder}/${filename}`;

  if (isR2Configured()) {
    return putR2Object({
      storagePath,
      body: fileBytes,
      contentType,
      cacheControl: "public, max-age=31536000, immutable",
    });
  }

  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || "jewellery-media";
    const { error } = await sb.storage
      .from(bucket)
      .upload(storagePath, fileBytes, { contentType, upsert: false });
    if (error) throw new Error(error.message);
    const { data } = sb.storage.from(bucket).getPublicUrl(storagePath);
    return {
      image_url: data.publicUrl,
      storage_path: storagePath,
    };
  }

  try {
    const fs = await import("fs/promises");
    const path = await import("path");
    const destFolder = path.join(process.cwd(), "public", "uploads", folder);
    await fs.mkdir(destFolder, { recursive: true });
    const destPath = path.join(destFolder, filename);
    await fs.writeFile(destPath, fileBytes);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "EROFS" || code === "EACCES" || code === "EPERM") {
      throw new Error(
        "Cloudflare R2 credentials are required for media uploads in production."
      );
    }
    throw err;
  }

  return {
    image_url: `/uploads/${folder}/${filename}`,
    storage_path: storagePath,
  };
}
