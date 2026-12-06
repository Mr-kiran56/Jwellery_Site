import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { createHeroBanner } from "@/lib/data-store";

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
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
    };

    if (!body.title?.trim() || !body.image_url) {
      return NextResponse.json(
        { error: "Banner title and image are required." },
        { status: 400 }
      );
    }

    const banner = await createHeroBanner(body);
    return NextResponse.json({ banner }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create banner." },
      { status: 400 }
    );
  }
}
