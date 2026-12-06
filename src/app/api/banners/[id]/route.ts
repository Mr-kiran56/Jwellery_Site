import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { deleteHeroBanner, updateHeroBanner } from "@/lib/data-store";
import type { HeroBanner } from "@/lib/types";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const patch = (await request.json()) as Partial<HeroBanner>;
    const banner = await updateHeroBanner(id, patch);
    if (!banner) {
      return NextResponse.json({ error: "Banner not found." }, { status: 404 });
    }
    return NextResponse.json({ banner });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update banner." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const removed = await deleteHeroBanner(id);
    if (!removed) {
      return NextResponse.json({ error: "Banner not found." }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete banner." },
      { status: 400 }
    );
  }
}
