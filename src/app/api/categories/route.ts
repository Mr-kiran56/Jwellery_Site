import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import {
  createProductType,
  createSubcategory,
  deleteProductType,
  deleteSubcategory,
} from "@/lib/data-store";

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      kind: "subcategory" | "product_type";
      category_id: string;
      subcategory_id?: string | null;
      name: string;
      description?: string;
    };

    if (body.kind === "subcategory") {
      const subcategory = await createSubcategory({
        category_id: body.category_id,
        name: body.name,
        description: body.description,
      });
      return NextResponse.json({ subcategory }, { status: 201 });
    }

    if (body.kind === "product_type") {
      const product_type = await createProductType({
        category_id: body.category_id,
        subcategory_id: body.subcategory_id,
        name: body.name,
      });
      return NextResponse.json({ product_type }, { status: 201 });
    }

    return NextResponse.json({ error: "Invalid category kind." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create category item." },
      { status: 400 }
    );
  }
}

export async function DELETE(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const url = new URL(request.url);
    const kind = url.searchParams.get("kind");
    const id = url.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing id." }, { status: 400 });
    }

    if (kind === "subcategory") {
      await deleteSubcategory(id);
      return NextResponse.json({ deleted: true });
    }

    if (kind === "product_type") {
      await deleteProductType(id);
      return NextResponse.json({ deleted: true });
    }

    return NextResponse.json({ error: "Invalid kind." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete item." },
      { status: 400 }
    );
  }
}
