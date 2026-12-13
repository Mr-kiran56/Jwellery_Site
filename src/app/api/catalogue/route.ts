import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { getCatalogueMeta } from "@/lib/data-store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const wantsAdmin = url.searchParams.get("admin") === "1";
    const isAdmin = wantsAdmin ? await isAdminAuthenticated() : false;
    const snapshot = await getCatalogueMeta({ includeInactive: isAdmin });
    return NextResponse.json(snapshot);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load catalogue." },
      { status: 500 }
    );
  }
}
