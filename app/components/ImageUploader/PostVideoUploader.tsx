"use client";

import { useState } from "react";
import { MAX_POST_VIDEO_BYTES, MAX_POST_VIDEO_COUNT, getPostVideoContentType, type PostVideoFile } from "@/app/lib/post-video-upload";

export default function PostVideoUploader({ videos, onChange }: { videos: PostVideoFile[]; onChange: (videos: PostVideoFile[]) => void }) {
  const [error, setError] = useState("");

  function addFiles(fileList: FileList | null) {
    if (!fileList) return;
    const selected = Array.from(fileList);
    const remaining = MAX_POST_VIDEO_COUNT - videos.length;
    if (selected.length > remaining) {
      setError(`Możesz dodać maksymalnie ${MAX_POST_VIDEO_COUNT} filmy do jednego posta.`);
      return;
    }

    const invalidType = selected.find((file) => !getPostVideoContentType(file));
    if (invalidType) {
      setError("Obsługiwane formaty filmów to MP4 i WebM.");
      return;
    }
    const oversized = selected.find((file) => file.size <= 0 || file.size > MAX_POST_VIDEO_BYTES);
    if (oversized) {
      setError("Każdy film może mieć maksymalnie 100 MB.");
      return;
    }

    const additions = selected.map((file) => ({
      id: crypto.randomUUID(),
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    onChange([...videos, ...additions]);
    setError("");
  }

  function removeVideo(video: PostVideoFile) {
    URL.revokeObjectURL(video.previewUrl);
    onChange(videos.filter((item) => item.id !== video.id));
  }

  return (
    <div className="space-y-3 rounded-2xl border border-black/10 bg-white p-4">
      <div>
        <h3 className="font-semibold text-[#173d2b]">Filmy w poście</h3>
        <p className="mt-1 text-sm text-text-secondary">Wybierz pliki MP4 lub WebM. Każdy może mieć do 100 MB; filmy wgrywają się bezpośrednio do R2.</p>
      </div>

      {videos.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {videos.map((video) => (
            <div key={video.id} className="min-w-0 overflow-hidden rounded-xl border border-black/10 bg-[#f7f9f5]">
              <video src={video.previewUrl} controls preload="metadata" className="aspect-video w-full bg-black object-contain" aria-label={`Podgląd filmu ${video.file.name}`} />
              <div className="flex min-w-0 items-center justify-between gap-3 p-3">
                <span className="min-w-0 truncate text-xs text-text-secondary" title={video.file.name}>{video.file.name}</span>
                <button type="button" onClick={() => removeVideo(video)} className="shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50">Usuń</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {videos.length < MAX_POST_VIDEO_COUNT && (
        <label className="inline-flex min-h-11 cursor-pointer items-center rounded-full bg-[#edf3e9] px-4 text-sm font-semibold text-[#24532d] hover:bg-[#e2ecdb]">
          Dodaj filmy
          <input type="file" accept="video/mp4,video/webm,.mp4,.webm" multiple className="sr-only" onChange={(event) => { addFiles(event.target.files); event.currentTarget.value = ""; }} />
        </label>
      )}

      {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
    </div>
  );
}
