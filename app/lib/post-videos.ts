export type PostVideoSource =
  | { kind: "youtube" | "vimeo"; src: string }
  | { kind: "mp4"; src: string };

const YOUTUBE_ID = /^[a-zA-Z0-9_-]{11}$/;

/** Accept only HTTPS YouTube, Vimeo, or direct MP4 URLs before saving/rendering. */
export function parsePostVideoUrl(value: string): PostVideoSource | null {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;

  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (["youtube.com", "m.youtube.com", "youtube-nocookie.com", "youtu.be"].includes(host)) {
    const segments = url.pathname.split("/").filter(Boolean);
    const id = host === "youtu.be"
      ? segments[0]
      : url.searchParams.get("v") ?? segments.find((segment, index) => ["embed", "shorts", "live"].includes(segments[index - 1] ?? ""));
    if (!id || !YOUTUBE_ID.test(id)) return null;
    return { kind: "youtube", src: `https://www.youtube-nocookie.com/embed/${id}` };
  }

  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const segments = url.pathname.split("/").filter(Boolean);
    const videoIndex = segments[0] === "video" ? 1 : 0;
    const id = segments[videoIndex];
    if (!id || !/^\d{5,12}$/.test(id)) return null;
    const secret = url.searchParams.get("h") ?? segments[videoIndex + 1];
    const suffix = secret && /^[a-zA-Z0-9]+$/.test(secret) ? `?h=${encodeURIComponent(secret)}` : "";
    return { kind: "vimeo", src: `https://player.vimeo.com/video/${id}${suffix}` };
  }

  if (/\.mp4$/i.test(url.pathname)) return { kind: "mp4", src: url.toString() };
  return null;
}
