export async function createVideoThumbnail(file: File): Promise<File> {
  const sourceUrl = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "metadata";

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("Nie można odczytać filmu. Dodaj ręcznie zdjęcie miniatury."));
      video.src = sourceUrl;
    });

    if (!video.videoWidth || !video.videoHeight) throw new Error("Film nie zawiera obrazu do utworzenia miniatury.");
    const targetTime = Number.isFinite(video.duration) ? Math.min(0.5, video.duration / 2) : 0;
    if (targetTime > 0) {
      await new Promise<void>((resolve, reject) => {
        video.onseeked = () => resolve();
        video.onerror = () => reject(new Error("Nie można odczytać klatki filmu. Dodaj ręcznie zdjęcie miniatury."));
        video.currentTime = targetTime;
      });
    }

    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1280 / video.videoWidth, 720 / video.videoHeight);
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Nie można utworzyć miniatury filmu.");
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => result ? resolve(result) : reject(new Error("Nie można zapisać miniatury filmu.")), "image/webp", 0.84);
    });
    return new File([blob], `video-thumbnail-${crypto.randomUUID()}.webp`, { type: "image/webp" });
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(sourceUrl);
  }
}
