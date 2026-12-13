import { NextResponse } from "next/server";
import { getR2ObjectResponse, isR2Configured } from "@/lib/r2";

export async function GET(
  request: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  if (!isR2Configured()) {
    return NextResponse.json({ error: "Media storage unavailable." }, { status: 404 });
  }

  const { path: segments } = await context.params;
  if (!Array.isArray(segments) || segments.length < 2) {
    return NextResponse.json({ error: "Invalid media path." }, { status: 400 });
  }

  // Strictly permit only products/* and banners/* with no traversal
  if (segments[0] !== "products" && segments[0] !== "banners") {
    return NextResponse.json({ error: "Forbidden media path." }, { status: 403 });
  }
  if (segments.some((s) => !s || s === "." || s === ".." || s.includes("\\"))) {
    return NextResponse.json({ error: "Invalid path segment." }, { status: 400 });
  }

  const key = segments.join("/");
  const range = request.headers.get("range");
  const upstream = await getR2ObjectResponse(key, range);

  if (!upstream.ok && upstream.status !== 206) {
    return NextResponse.json({ error: "Media not found." }, { status: 404 });
  }

  const headers = new Headers();
  const contentType = upstream.headers.get("content-type");
  const contentLength = upstream.headers.get("content-length");
  const contentRange = upstream.headers.get("content-range");
  const acceptRanges = upstream.headers.get("accept-ranges");
  const etag = upstream.headers.get("etag");

  if (contentType) headers.set("Content-Type", contentType);
  if (contentLength) headers.set("Content-Length", contentLength);
  if (contentRange) headers.set("Content-Range", contentRange);
  if (acceptRanges) headers.set("Accept-Ranges", acceptRanges);
  if (etag) headers.set("ETag", etag);
  headers.set("Cache-Control", "public, max-age=31536000, immutable");

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers,
  });
}
