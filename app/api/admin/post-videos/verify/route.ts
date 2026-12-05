import { NextResponse } from "next/server";
import { GetObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { requireAdmin } from "@/app/lib/admin-auth";
import { AdminAuthError } from "@/app/lib/admin-auth-core";
import { MAX_POST_VIDEO_BYTES, MAX_POST_VIDEO_COUNT, normalizeR2VideoKey } from "@/app/lib/post-video-upload";
import { r2 } from "@/app/lib/r2";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    await requireAdmin(request);
  } catch (error) {
    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: "ADMIN_AUTH_REQUIRED" }, { status: error.status, headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.json({ error: "VIDEO_VERIFICATION_FAILED" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 4_000) return NextResponse.json({ error: "INVALID_VIDEO_KEYS" }, { status: 413, headers: { "Cache-Control": "no-store" } });

  let body: { keys?: unknown };
  try {
    const raw = await request.text();
    if (raw.length > 4_000) return NextResponse.json({ error: "INVALID_VIDEO_KEYS" }, { status: 413, headers: { "Cache-Control": "no-store" } });
    body = JSON.parse(raw) as { keys?: unknown };
  } catch {
    return NextResponse.json({ error: "INVALID_VIDEO_KEYS" }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  if (!Array.isArray(body.keys) || body.keys.length < 1 || body.keys.length > MAX_POST_VIDEO_COUNT || body.keys.some((key) => typeof key !== "string")) {
    return NextResponse.json({ error: "INVALID_VIDEO_KEYS" }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  const keys = [...new Set((body.keys as string[]).map(normalizeR2VideoKey))];
  if (keys.length !== body.keys.length || keys.some((key) => key === null)) {
    return NextResponse.json({ error: "INVALID_VIDEO_KEYS" }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  try {
    await Promise.all(keys.map(async (key) => {
      const result = await r2.send(new HeadObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key! }));
      const expectedType = key!.toLowerCase().endsWith(".mp4") ? "video/mp4" : "video/webm";
      const contentType = result.ContentType?.split(";")[0].trim().toLowerCase();
      if (
        !Number.isSafeInteger(result.ContentLength) ||
        Number(result.ContentLength) <= 0 ||
        Number(result.ContentLength) > MAX_POST_VIDEO_BYTES ||
        (contentType && contentType !== expectedType && contentType !== "application/octet-stream")
      ) {
        throw new Error("Invalid video object.");
      }

      const sample = await r2.send(new GetObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key!, Range: "bytes=0-31" }));
      const bytes = sample.Body ? await sample.Body.transformToByteArray() : new Uint8Array();
      const isMp4 = expectedType === "video/mp4" && bytes.length >= 8 && String.fromCharCode(...bytes.slice(4, 8)) === "ftyp";
      const isWebm = expectedType === "video/webm" && bytes.length >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
      if (!isMp4 && !isWebm) throw new Error("Video signature does not match its filename.");
    }));
    return NextResponse.json({ keys }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "VIDEO_NOT_FOUND_OR_UNSUPPORTED" }, { status: 422, headers: { "Cache-Control": "no-store" } });
  }
}
