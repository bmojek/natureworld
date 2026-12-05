import { parsePostVideoUrl } from "@/app/lib/post-videos";
import { normalizeR2VideoKey } from "@/app/lib/post-video-upload";

export default function PostVideos({ videos, title }: { videos: string[]; title: string }) {
  const sources = videos.flatMap((value) => {
    const external = parsePostVideoUrl(value);
    if (external) return [external];
    const r2Key = normalizeR2VideoKey(value);
    if (r2Key) {
      return [{ kind: "mp4" as const, src: `/api/image/${encodeURIComponent(r2Key)}` }];
    }
    return [];
  });

  if (!sources.length) return null;

  return (
    <div className="mt-6 grid min-w-0 gap-4">
      {sources.map((source, index) => (
        <div key={`${source.src}-${index}`} className="relative aspect-video min-w-0 overflow-hidden rounded-2xl bg-black shadow-sm ring-1 ring-black/10">
          {source.kind === "mp4" ? (
            <video
              src={source.src}
              controls
              playsInline
              preload="metadata"
              className="absolute inset-0 h-full w-full object-contain"
              aria-label={`${title} — film ${index + 1}`}
            />
          ) : (
            <iframe
              src={source.src}
              title={`${title} — film ${index + 1}`}
              className="absolute inset-0 h-full w-full border-0"
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          )}
        </div>
      ))}
    </div>
  );
}
