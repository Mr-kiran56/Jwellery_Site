import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import seededDbJson from "../../data/db.json";
import {
  getOrientation,
  PRIMARY_CATEGORY_SPECS,
  resolveGenderForCategory,
  slugify,
} from "./category-rules";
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
  Product,
  ProductImage,
  ProductType,
  Subcategory,
} from "./types";

const DB_PATH = path.join(process.cwd(), "data", "db.json");
const UPLOADS_DIR = path.join(process.cwd(), "public", "uploads");

let writeQueue: Promise<unknown> = Promise.resolve();

function withWriteLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.catch(() => {});
  return next;
}

function nowIso(): string {
  return new Date().toISOString();
}

function createEmptyDb(): DatabaseState {
  const now = nowIso();
  return {
    categories: PRIMARY_CATEGORY_SPECS.map((spec, idx) => ({
      id: crypto.randomUUID(),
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
    const raw = await fs.readFile(DB_PATH, "utf8");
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
    await fs.mkdir(path.dirname(DB_PATH), { recursive: true });
    const tmpPath = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(state, null, 2), "utf8");
    await fs.rename(tmpPath, DB_PATH);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "EROFS" || code === "EACCES" || code === "EPERM") {
      throw new Error(
        "This deployment is running on a read-only filesystem. Add your Supabase environment variables in Vercel Project Settings to save Admin changes."
      );
    }
    throw err;
  }
}

export async function getCatalogueSnapshot(options?: {
  includeInactive?: boolean;
}): Promise<CatalogueSnapshot> {
  const includeInactive = options?.includeInactive ?? false;

  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    const [catsRes, subsRes, typesRes, prodsRes, imgsRes, bannersRes] =
      await Promise.all([
        sb.from("categories").select("*").order("sort_order", { ascending: true }),
        sb.from("subcategories").select("*").order("sort_order", { ascending: true }),
        sb.from("product_types").select("*").order("sort_order", { ascending: true }),
        sb.from("products").select("*").order("sort_order", { ascending: true }),
        sb.from("product_images").select("*").order("sort_order", { ascending: true }),
        sb.from("hero_banners").select("*").order("sort_order", { ascending: true }),
      ]);

    const imgsByProduct = new Map<string, ProductImage[]>();
    for (const img of (imgsRes.data ?? []) as ProductImage[]) {
      const list = imgsByProduct.get(img.product_id) ?? [];
      list.push(img);
      imgsByProduct.set(img.product_id, list);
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
    const products = ((prodsRes.data ?? []) as Omit<Product, "images">[])
      .filter((p) => includeInactive || p.is_active)
      .map((p) => ({
        ...p,
        images: imgsByProduct.get(p.id) ?? [],
      }));
    const hero_banners = ((bannersRes.data ?? []) as HeroBanner[]).filter(
      (b) => includeInactive || b.is_active
    );

    return {
      categories,
      subcategories,
      product_types,
      products,
      hero_banners,
      mode: "supabase",
    };
  }

  const db = await readLocalDb();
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
    products: db.products
      .filter((p) => includeInactive || p.is_active)
      .sort((a, b) => a.sort_order - b.sort_order),
    hero_banners: db.hero_banners
      .filter((b) => includeInactive || b.is_active)
      .sort((a, b) => a.sort_order - b.sort_order),
    mode: "local",
  };
}

export async function getProductById(
  id: string,
  includeInactive = false
): Promise<Product | null> {
  const snap = await getCatalogueSnapshot({ includeInactive });
  return snap.products.find((p) => p.id === id) ?? null;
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
  const snap = await getCatalogueSnapshot({ includeInactive: true });
  const category = input.category_id
    ? snap.categories.find((c) => c.id === input.category_id) ?? null
    : null;
  const resolvedGender = resolveGenderForCategory(category, input.gender);
  const isUnclassified = input.is_unclassified ?? !category;
  const nextOrder =
    snap.products.reduce((max, p) => Math.max(max, p.sort_order), 0) + 1;

  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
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
          `SW-${String(nextOrder).padStart(3, "0")}`,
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

    return {
      ...(prodRow as Omit<Product, "images">),
      images: (insertedImgs ?? []) as ProductImage[],
    };
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const pid = crypto.randomUUID();
    const order =
      db.products.reduce((max, p) => Math.max(max, p.sort_order), 0) + 1;

    const images: ProductImage[] = input.images.map((img, idx) => ({
      id: crypto.randomUUID(),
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
        input.design_code?.trim() || `SW-${String(order).padStart(3, "0")}`,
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

    // Update category cover_image automatically if empty
    if (category) {
      const catTarget = db.categories.find((c) => c.id === category.id);
      if (catTarget && !catTarget.cover_image && images[0]) {
        catTarget.cover_image = images[0].image_url;
        catTarget.updated_at = now;
      }
    }

    await writeLocalDb(db);
    return product;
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
  const snap = await getCatalogueSnapshot({ includeInactive: true });
  const existing = snap.products.find((p) => p.id === id);
  if (!existing) return null;

  const targetCategoryId =
    patch.category_id !== undefined ? patch.category_id : existing.category_id;
  const category = targetCategoryId
    ? snap.categories.find((c) => c.id === targetCategoryId) ?? null
    : null;
  const resolvedGender = resolveGenderForCategory(
    category,
    patch.gender ?? existing.gender
  );
  const isUnclassified =
    patch.is_unclassified !== undefined
      ? patch.is_unclassified
      : !category;

  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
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

    return {
      ...(updated as Omit<Product, "images">),
      images,
    };
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const idx = db.products.findIndex((p) => p.id === id);
    if (idx === -1) return null;

    const current = db.products[idx];
    const now = nowIso();
    const updatedImages: ProductImage[] =
      patch.images && patch.images.length > 0
        ? patch.images.map((img, i) => ({
            id: crypto.randomUUID(),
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
    return next;
  });
}

export async function deleteProduct(id: string): Promise<boolean> {
  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    const { error } = await sb.from("products").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return true;
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const target = db.products.find((p) => p.id === id);
    if (!target) return false;
    db.products = db.products.filter((p) => p.id !== id);
    await writeLocalDb(db);

    for (const img of target.images) {
      if (img.image_url.startsWith("/uploads/")) {
        const filePath = path.join(process.cwd(), "public", img.image_url);
        await fs.unlink(filePath).catch(() => {});
      }
    }
    return true;
  });
}

export async function reorderProducts(orderedIds: string[]): Promise<void> {
  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    await Promise.all(
      orderedIds.map((pid, idx) =>
        sb.from("products").update({ sort_order: idx + 1 }).eq("id", pid)
      )
    );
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
      id: crypto.randomUUID(),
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
    return target;
  });
}

export async function deleteCategory(id: string): Promise<boolean> {
  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    const { error } = await sb.from("categories").delete().eq("id", id);
    if (error) throw new Error(error.message);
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
    if (error || !data) throw new Error(error?.message || "Failed to add subcategory.");
    return data as Subcategory;
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const nextOrder =
      db.subcategories.reduce((m, s) => Math.max(m, s.sort_order), 0) + 1;
    const sub: Subcategory = {
      id: crypto.randomUUID(),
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
    return data as Subcategory;
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const target = db.subcategories.find((s) => s.id === id);
    if (!target) throw new Error("Subcategory not found.");
    if (
      db.subcategories.some(
        (s) =>
          s.id !== id &&
          s.category_id === target.category_id &&
          s.slug === slug
      )
    ) {
      throw new Error(`Subcategory "${name}" already exists in this category.`);
    }
    target.name = name;
    target.slug = slug;
    target.updated_at = now;
    await writeLocalDb(db);
    return target;
  });
}

export async function deleteSubcategory(id: string): Promise<boolean> {
  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    const { error } = await sb.from("subcategories").delete().eq("id", id);
    if (error) throw new Error(error.message);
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
    if (error || !data) throw new Error(error?.message || "Failed to add product type.");
    return data as ProductType;
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const nextOrder =
      db.product_types.reduce((m, t) => Math.max(m, t.sort_order), 0) + 1;
    const pt: ProductType = {
      id: crypto.randomUUID(),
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
    return data as ProductType;
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const target = db.product_types.find((t) => t.id === id);
    if (!target) throw new Error("Style type not found.");
    if (
      db.product_types.some(
        (t) =>
          t.id !== id &&
          t.category_id === target.category_id &&
          t.slug === slug
      )
    ) {
      throw new Error(`Style "${name}" already exists in this category.`);
    }
    target.name = name;
    target.slug = slug;
    await writeLocalDb(db);
    return target;
  });
}

export async function deleteProductType(id: string): Promise<boolean> {
  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    const { error } = await sb.from("product_types").delete().eq("id", id);
    if (error) throw new Error(error.message);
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
    if (error || !data) throw new Error(error?.message || "Failed to create banner.");
    return data as HeroBanner;
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const nextOrder =
      db.hero_banners.reduce((m, b) => Math.max(m, b.sort_order), 0) + 1;
    const banner: HeroBanner = {
      id: crypto.randomUUID(),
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
    return banner;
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
        ...(patch.subtitle !== undefined ? { subtitle: patch.subtitle.trim() } : {}),
        ...(patch.cta_label !== undefined ? { cta_label: patch.cta_label.trim() } : {}),
        ...(patch.link_url !== undefined ? { link_url: patch.link_url.trim() } : {}),
        ...(patch.focal_point !== undefined ? { focal_point: patch.focal_point } : {}),
        ...(patch.is_active !== undefined ? { is_active: patch.is_active } : {}),
        ...(patch.image_url !== undefined ? { image_url: patch.image_url } : {}),
        ...(patch.storage_path !== undefined ? { storage_path: patch.storage_path } : {}),
      })
      .eq("id", id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return (data as HeroBanner) ?? null;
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
        patch.subtitle !== undefined ? patch.subtitle.trim() : current.subtitle,
      updated_at: nowIso(),
    };
    db.hero_banners[idx] = updated;
    await writeLocalDb(db);
    return updated;
  });
}

export async function deleteHeroBanner(id: string): Promise<boolean> {
  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    const { error } = await sb.from("hero_banners").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return true;
  }

  return withWriteLock(async () => {
    const db = await readLocalDb();
    const target = db.hero_banners.find((b) => b.id === id);
    if (!target) return false;
    db.hero_banners = db.hero_banners.filter((b) => b.id !== id);
    await writeLocalDb(db);
    if (target.image_url.startsWith("/uploads/")) {
      const filePath = path.join(process.cwd(), "public", target.image_url);
      await fs.unlink(filePath).catch(() => {});
    }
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
  });
}

export async function saveUploadedMedia(
  fileBuffer: Buffer,
  originalName: string,
  contentType: string,
  folder: "products" | "banners"
): Promise<{ image_url: string; storage_path: string }> {
  const safeBase = path
    .basename(originalName, path.extname(originalName))
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .slice(0, 48) || "jewellery";
  const ext = path.extname(originalName).toLowerCase() || ".webp";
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
  const isVideo = contentType.startsWith("video/") || [".mp4", ".webm", ".mov"].includes(ext);
  const finalExt = allowedExts.has(ext) ? ext : isVideo ? ".mp4" : ".webp";
  const filename = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}-${safeBase}${finalExt}`;
  const storagePath = `${folder}/${filename}`;

  if (isSupabaseAdminConfigured()) {
    const sb = getSupabaseAdminClient()!;
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || "jewellery-media";
    const { error } = await sb.storage
      .from(bucket)
      .upload(storagePath, fileBuffer, { contentType, upsert: false });
    if (error) throw new Error(error.message);
    const { data } = sb.storage.from(bucket).getPublicUrl(storagePath);
    return {
      image_url: data.publicUrl,
      storage_path: storagePath,
    };
  }

  try {
    const destFolder = path.join(UPLOADS_DIR, folder);
    await fs.mkdir(destFolder, { recursive: true });
    const destPath = path.join(destFolder, filename);
    await fs.writeFile(destPath, fileBuffer);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "EROFS" || code === "EACCES" || code === "EPERM") {
      throw new Error(
        "Image uploads on Vercel require Supabase Storage. Add NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel Environment Variables."
      );
    }
    throw err;
  }

  return {
    image_url: `/uploads/${folder}/${filename}`,
    storage_path: storagePath,
  };
}
