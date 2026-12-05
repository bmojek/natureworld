import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { requireAdmin } from "@/app/lib/admin-auth";
import { AdminAuthError } from "@/app/lib/admin-auth-core";
import { MAX_POST_VIDEO_BYTES, MAX_POST_VIDEO_COUNT } from "@/app/lib/post-video-upload";
import { r2 } from "@/app/lib/r2";

export const runtime = "nodejs";

type UploadRequest = { files?: unknown };

export async function POST(request: Request) {
  try {
    await requireAdmin(request);
  } catch (error) {
    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: "ADMIN_AUTH_REQUIRED" }, { status: error.status, headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.json({ error: "UPLOAD_UNAVAILABLE" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 16_000) {
    return NextResponse.json({ error: "INVALID_UPLOAD_REQUEST" }, { status: 413, headers: { "Cache-Control": "no-store" } });
  }

  let body: UploadRequest;
  try {
    const rawBody = await request.text();
    if (rawBody.length > 16_000) {
      return NextResponse.json({ error: "INVALID_UPLOAD_REQUEST" }, { status: 413, headers: { "Cache-Control": "no-store" } });
    }
    body = JSON.parse(rawBody) as UploadRequest;
  } catch {
    return NextResponse.json({ error: "INVALID_UPLOAD_REQUEST" }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  if (!Array.isArray(body.files) || body.files.length < 1 || body.files.length > MAX_POST_VIDEO_COUNT) {
    return NextResponse.json({ error: "INVALID_VIDEO_COUNT" }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  const files: Array<{ size: number; contentType: "video/mp4" | "video/webm" }> = [];
  for (const candidate of body.files) {
    if (!candidate || typeof candidate !== "object") {
      return NextResponse.json({ error: "INVALID_VIDEO" }, { status: 400, headers: { "Cache-Control": "no-store" } });
    }
    const file = candidate as Record<string, unknown>;
    if (!Number.isSafeInteger(file.size) || Number(file.size) <= 0 || Number(file.size) > MAX_POST_VIDEO_BYTES) {
      return NextResponse.json({ error: "INVALID_VIDEO_SIZE" }, { status: 400, headers: { "Cache-Control": "no-store" } });
    }
    if (file.contentType !== "video/mp4" && file.contentType !== "video/webm") {
      return NextResponse.json({ error: "INVALID_VIDEO_TYPE" }, { status: 400, headers: { "Cache-Control": "no-store" } });
    }
    files.push({ size: Number(file.size), contentType: file.contentType });
  }

  const bucket = process.env.R2_BUCKET;
  if (!bucket) return NextResponse.json({ error: "UPLOAD_UNAVAILABLE" }, { status: 503, headers: { "Cache-Control": "no-store" } });

  try {
    const uploads = await Promise.all(files.map(async (file) => {
      const extension = file.contentType === "video/mp4" ? "mp4" : "webm";
      const key = `post-video-${randomUUID()}.${extension}`;
      const command = new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        ContentType: file.contentType,
        ContentLength: file.size,
      });
      const uploadUrl = await getSignedUrl(r2, command, {
        expiresIn: 300,
        signableHeaders: new Set(["content-type"]),
      });
      return { key, uploadUrl, contentType: file.contentType };
    }));

    return NextResponse.json({ uploads }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "UPLOAD_UNAVAILABLE" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
