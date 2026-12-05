"use client";

import { auth } from "@/app/lib/firebase";
import { getPostVideoContentType, type PostVideoFile } from "@/app/lib/post-video-upload";

type SignedUpload = { key: string; uploadUrl: string; contentType: string };

export async function uploadPostVideosToR2(
  videos: PostVideoFile[],
  onProgress?: (percentage: number) => void,
): Promise<string[]> {
  if (!videos.length) return [];

  const user = auth.currentUser;
  if (!user) throw new Error("An administrator session is required to upload videos.");
  const files = videos.map((video) => {
    const contentType = getPostVideoContentType(video.file);
    if (!contentType) throw new Error("Unsupported video format.");
    return { size: video.file.size, contentType };
  });

  const response = await fetch("/api/admin/post-videos", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${await user.getIdToken()}`,
    },
    body: JSON.stringify({ files }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Could not prepare video upload.");

  const data = await response.json() as { uploads?: SignedUpload[] };
  if (!Array.isArray(data.uploads) || data.uploads.length !== videos.length) {
    throw new Error("Invalid video upload response.");
  }

  const totalBytes = videos.reduce((sum, video) => sum + video.file.size, 0);
  let uploadedBytes = 0;
  onProgress?.(0);

  for (const [index, upload] of data.uploads.entries()) {
    const video = videos[index];
    await new Promise<void>((resolve, reject) => {
      const request = new XMLHttpRequest();
      request.open("PUT", upload.uploadUrl);
      request.setRequestHeader("Content-Type", upload.contentType);
      request.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const percentage = Math.round(((uploadedBytes + event.loaded) / totalBytes) * 100);
          onProgress?.(percentage);
        }
      };
      request.onload = () => {
        if (request.status >= 200 && request.status < 300) resolve();
        else reject(new Error("Video upload failed."));
      };
      request.onerror = () => reject(new Error("Video upload failed."));
      request.onabort = () => reject(new Error("Video upload was cancelled."));
      request.send(video.file);
    });
    uploadedBytes += video.file.size;
    onProgress?.(Math.round((uploadedBytes / totalBytes) * 100));
  }

  return data.uploads.map((upload) => upload.key);
}

export async function verifyPostVideoKeysInR2(keys: string[]): Promise<string[]> {
  if (!keys.length) return [];
  const user = auth.currentUser;
  if (!user) throw new Error("An administrator session is required to verify videos.");

  const response = await fetch("/api/admin/post-videos/verify", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${await user.getIdToken()}`,
    },
    body: JSON.stringify({ keys }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("A video file could not be found in R2 or is unsupported.");

  const data = await response.json() as { keys?: unknown };
  if (!Array.isArray(data.keys) || data.keys.length !== keys.length || data.keys.some((key) => typeof key !== "string")) {
    throw new Error("Invalid video verification response.");
  }
  return data.keys as string[];
}
