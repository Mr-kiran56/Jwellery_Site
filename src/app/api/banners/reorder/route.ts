import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { reorderHeroBanners } from "@/lib/data-store";

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { orderedIds?: string[] };
    if (!Array.isArray(body.orderedIds)) {
      return NextResponse.json(
        { error: "orderedIds array is required." },
        { status: 400 }
      );
    }
    await reorderHeroBanners(body.orderedIds);
    return NextResponse.json({ reordered: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to reorder banners." },
      { status: 400 }
    );
  }
}
