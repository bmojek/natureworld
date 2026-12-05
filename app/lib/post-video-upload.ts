export const MAX_POST_VIDEO_BYTES = 100 * 1024 * 1024;
export const MAX_POST_VIDEO_COUNT = 6;

export type PostVideoFile = {
  id: string;
  file: File;
  previewUrl: string;
};

export function getPostVideoContentType(file: Pick<File, "name" | "type">) {
  const extension = file.name.split(".").pop()?.toLowerCase();
  const expectedType = extension === "mp4" ? "video/mp4" : extension === "webm" ? "video/webm" : null;
  if (!expectedType || (file.type && file.type !== expectedType)) return null;
  return expectedType;
}
