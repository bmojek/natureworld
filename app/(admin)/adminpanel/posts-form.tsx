"use client";

import { useState } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "@/app/lib/firebase";
import { uploadPostImagesToR2 } from "@/app/lib/upload-post-images";
import PostImageUploader from "@/app/components/ImageUploader/PostImageUploader";
import { PostImage } from "@/app/components/ImageUploader/post-types";
import PostVideoUploader from "@/app/components/ImageUploader/PostVideoUploader";
import type { PostVideoFile } from "@/app/lib/post-video-upload";
import { uploadPostVideosToR2, verifyPostVideoKeysInR2 } from "@/app/lib/upload-post-videos";
import { createVideoThumbnail } from "@/app/lib/video-thumbnail";
function slugify(text: string) {
  const map: Record<string, string> = {
    ą: "a",
    ć: "c",
    ę: "e",
    ł: "l",
    ń: "n",
    ó: "o",
    ś: "s",
    ż: "z",
    ź: "z",
  };

  return text
    .toLowerCase()
    .trim()
    .split("")
    .map((c) => map[c] ?? c)
    .join("")
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+/, "") // ← usuń z początku
    .replace(/-+$/, ""); // ← usuń z końca
}
export default function PostsForm() {
  const [title, setTitle] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [content, setContent] = useState("");

  const [type, setType] = useState<"news" | "article">("news");

  const [images, setImages] = useState<PostImage[]>([]);
  const [videos, setVideos] = useState<PostVideoFile[]>([]);
  const [manualVideoKeys, setManualVideoKeys] = useState<string[]>([]);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  const [published, setPublished] = useState(true);

  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (loading) return;
    if (!title.trim()) {
      alert("Podaj tytuł");
      return;
    }

    setLoading(true);

    const slug = slugify(title);

    try {
      const coverImages = images.length === 0 && videos.length > 0
        ? [{ id: crypto.randomUUID(), file: await createVideoThumbnail(videos[0].file), previewUrl: "" }]
        : [];
      const uploadedVideos = await uploadPostVideosToR2(videos, setUploadProgress);
      const verifiedManualKeys = await verifyPostVideoKeysInR2(manualVideoKeys);
      const uploaded = await uploadPostImagesToR2([...coverImages, ...images]);

      await addDoc(collection(db, "posts"), {
        title: title.trim(),
        slug,
        excerpt,
        content,
        type,
        images: uploaded,
        videos: [...uploadedVideos, ...verifiedManualKeys],
        isPublished: published,
        createdAt: serverTimestamp(),
        publishedAt: serverTimestamp(),
      });

      setTitle("");
      setExcerpt("");
      setContent("");
      setImages([]);
      videos.forEach((video) => URL.revokeObjectURL(video.previewUrl));
      setVideos([]);
      setManualVideoKeys([]);

      alert("Post dodany");
    } catch {
      alert("Nie udało się zapisać posta. Sprawdź połączenie i spróbuj ponownie.");
    } finally {
      setUploadProgress(null);
      setLoading(false);
    }
  };

  return (
    <section className="max-w-3xl space-y-6">
      <h2 className="text-xl font-semibold">Dodaj post</h2>

      {/* TYPE */}

      <select
        value={type}
        onChange={(e) => setType(e.target.value as "news" | "article")}
        className="border p-3"
      >
        <option value="news">Aktualność</option>

        <option value="article">Artykuł / poradnik</option>
      </select>

      {/* TITLE */}

      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Tytuł"
        className="border p-3 w-full"
      />

      {/* EXCERPT */}

      <textarea
        value={excerpt}
        onChange={(e) => setExcerpt(e.target.value)}
        placeholder="Krótki opis"
        rows={2}
        className="border p-3 w-full"
      />

      {/* CONTENT */}

      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Treść"
        rows={8}
        className="border p-3 w-full"
      />

      <PostVideoUploader videos={videos} onChange={setVideos} manualKeys={manualVideoKeys} onManualKeysChange={setManualVideoKeys} />

      {/* IMAGES */}

      <div className="space-y-2">
        <p className="text-sm text-text-secondary">Pierwsze zdjęcie jest okładką wpisu. Jeśli dodajesz film z pliku i nie wybierzesz zdjęcia, miniatura zostanie utworzona automatycznie z jego pierwszej klatki. Przy filmie wskazanym nazwą z R2 dodaj zdjęcie ręcznie.</p>
        <PostImageUploader slug={slugify(title)} onChange={setImages} />
      </div>

      {/* PUBLISHED */}

      <label className="flex gap-2">
        <input
          type="checkbox"
          checked={published}
          onChange={() => setPublished(!published)}
        />
        Opublikowany
      </label>

      <button
        onClick={submit}
        disabled={loading}
        className="bg-primary text-white px-6 py-3 rounded-xl"
      >
        {loading ? uploadProgress === null ? "Zapisywanie..." : `Wysyłanie filmu: ${uploadProgress}%` : "Dodaj post"}
      </button>
    </section>
  );
}
