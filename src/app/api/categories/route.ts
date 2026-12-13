import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import {
  createCategory,
  createProductType,
  createSubcategory,
  deleteCategory,
  deleteProductType,
  deleteSubcategory,
  updateCategoryName,
  updateProductTypeName,
  updateSubcategoryName,
} from "@/lib/data-store";

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      kind: "category" | "subcategory" | "product_type";
      category_id?: string;
      subcategory_id?: string | null;
      name: string;
      description?: string;
      gender_rule?: "Ladies" | "Gents" | "Both";
    };

    if (body.kind === "category") {
      const category = await createCategory({
        name: body.name,
        gender_rule: body.gender_rule,
        description: body.description,
      });
      return NextResponse.json({ category }, { status: 201 });
    }

    if (body.kind === "subcategory") {
      if (!body.category_id) {
        return NextResponse.json(
          { error: "category_id is required." },
          { status: 400 }
        );
      }
      const subcategory = await createSubcategory({
        category_id: body.category_id,
        name: body.name,
        description: body.description,
      });
      return NextResponse.json({ subcategory }, { status: 201 });
    }

    if (body.kind === "product_type") {
      if (!body.category_id) {
        return NextResponse.json(
          { error: "category_id is required." },
          { status: 400 }
        );
      }
      const product_type = await createProductType({
        category_id: body.category_id,
        subcategory_id: body.subcategory_id,
        name: body.name,
      });
      return NextResponse.json({ product_type }, { status: 201 });
    }

    return NextResponse.json(
      { error: "Invalid category kind." },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to create category item.",
      },
      { status: 400 }
    );
  }
}

export async function PATCH(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      kind: "category" | "subcategory" | "product_type";
      id: string;
      name: string;
    };

    if (!body.id || !body.name?.trim()) {
      return NextResponse.json(
        { error: "Both id and name are required." },
        { status: 400 }
      );
    }

    if (body.kind === "category") {
      const category = await updateCategoryName(body.id, body.name);
      return NextResponse.json({ category });
    }

    if (body.kind === "subcategory") {
      const subcategory = await updateSubcategoryName(body.id, body.name);
      return NextResponse.json({ subcategory });
    }

    if (body.kind === "product_type") {
      const product_type = await updateProductTypeName(body.id, body.name);
      return NextResponse.json({ product_type });
    }

    return NextResponse.json(
      { error: "Invalid category kind." },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to rename item.",
      },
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

    if (kind === "category") {
      await deleteCategory(id);
      return NextResponse.json({ deleted: true });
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
