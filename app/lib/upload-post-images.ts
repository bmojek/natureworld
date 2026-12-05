import { PostImage } from "@/app/components/ImageUploader/post-types";

export async function uploadPostImagesToR2(
  images: PostImage[],
): Promise<string[]> {
  // Posts may contain only a video or text. Do not send an empty form to the
  // upload endpoint, which correctly rejects requests without files.
  if (images.length === 0) return [];

  const formData = new FormData();

  images.forEach((img) => {
    formData.append("files", img.file);
  });

  const res = await fetch("/api/upload-images", {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    throw new Error("Upload failed");
  }

  const data = await res.json();

  return data.files as string[];
}
