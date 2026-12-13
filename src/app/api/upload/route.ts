import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { saveUploadedMedia } from "@/lib/data-store";

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const rawFolder = formData.get("folder");
    const folder =
      rawFolder === "banners"
        ? "banners"
        : rawFolder === "products/thumbs"
        ? "products/thumbs"
        : "products";

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Missing media file." }, { status: 400 });
    }

    const isImage = file.type.startsWith("image/");
    const isVideo =
      file.type === "video/mp4" ||
      file.type === "video/webm" ||
      file.type === "video/quicktime" ||
      /\.(mp4|webm|mov)$/i.test(file.name);

    if (!isImage && !isVideo) {
      return NextResponse.json(
        { error: "Only image or MP4/WebM/MOV video files are allowed." },
        { status: 400 }
      );
    }

    const maxBytes = isVideo ? 120 * 1024 * 1024 : 15 * 1024 * 1024;
    if (file.size > maxBytes) {
      return NextResponse.json(
        {
          error: isVideo
            ? "Video must be smaller than 120 MB."
            : "Image must be smaller than 15 MB.",
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const saved = await saveUploadedMedia(
      new Uint8Array(arrayBuffer),
      file.name,
      file.type || (isVideo ? "video/mp4" : "image/webp"),
      folder
    );

    return NextResponse.json(
      { ...saved, media_type: isVideo ? "video" : "image" },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed." },
      { status: 500 }
    );
  }
}
