import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import {
  createProduct,
  queryProductsPage,
  type CreateProductInput,
} from "@/lib/data-store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const wantsAdmin = url.searchParams.get("admin") === "1";
    const isAdmin = wantsAdmin ? await isAdminAuthenticated() : false;

    const offset = Math.max(0, Number(url.searchParams.get("offset") || 0));
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") || 20)));
    const idsParam = url.searchParams.get("ids");
    const ids = idsParam
      ? idsParam
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : undefined;

    const filterParam = url.searchParams.get("filter") as
      | "all"
      | "unclassified"
      | "hidden"
      | "featured"
      | null;

    const result = await queryProductsPage({
      offset,
      limit,
      categorySlug: url.searchParams.get("category") || undefined,
      categoryId: url.searchParams.get("category_id") || undefined,
      subcategorySlug: url.searchParams.get("sub") || undefined,
      subcategoryId: url.searchParams.get("subcategory_id") || undefined,
      productTypeId: url.searchParams.get("type") || undefined,
      gender: url.searchParams.get("gender") || undefined,
      featuredOnly: url.searchParams.get("featured") === "1",
      q: url.searchParams.get("q") || undefined,
      adminFilter: isAdmin ? filterParam || "all" : undefined,
      includeInactive: isAdmin,
      ids,
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load products." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as CreateProductInput;
    const created = await createProduct(body);
    return NextResponse.json({ product: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create product." },
      { status: 400 }
    );
  }
}
