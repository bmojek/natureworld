import { NextRequest, NextResponse } from "next/server";
import { getSignedObjectUrl } from "@/app/lib/r2";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ key: string }> }
) {
  const { key } = await context.params;

  if (!key) {
    return NextResponse.json({ error: "Missing key" }, { status: 400 });
  }

  try {
    const signedUrl = await getSignedObjectUrl(key);
    const range = req.headers.get("range");
    const response = await fetch(signedUrl, {
      ...(range ? { headers: { Range: range } } : {}),
      cache: "no-store",
    });

    if (response.status === 404) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    if (![200, 206, 416].includes(response.status)) {
      return NextResponse.json({ error: "Failed to fetch file" }, { status: 502 });
    }

    const headers = new Headers({ "Cache-Control": "public, max-age=3600" });
    for (const name of ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified"]) {
      const value = response.headers.get(name);
      if (value) headers.set(name, value);
    }
    const videoType = key.toLowerCase().endsWith(".mp4")
      ? "video/mp4"
      : key.toLowerCase().endsWith(".webm")
        ? "video/webm"
        : null;
    if (videoType && (!headers.has("content-type") || headers.get("content-type") === "application/octet-stream")) {
      headers.set("content-type", videoType);
    }

    return new NextResponse(response.body, { status: response.status, headers });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "Failed to fetch image" },
      { status: 500 }
    );
  }
}
