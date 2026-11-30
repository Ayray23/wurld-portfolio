const maxBytes = 1024 * 1024;
export async function prepareArtwork(file) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || !file.size || file.size > 25 * maxBytes)
    throw new Error("Choose a JPEG, PNG or WebP image up to 25 MB.");
  const url = URL.createObjectURL(file);
  const photo = new Image();
  try {
    photo.src = url;
    await photo.decode().catch(() => { throw new Error("This image could not be opened. Try exporting it as JPEG."); });
    let edge = Math.min(2048, Math.max(photo.naturalWidth, photo.naturalHeight));
    const canvas = document.createElement("canvas");
    while (edge >= 1) {
      const scale = edge / Math.max(photo.naturalWidth, photo.naturalHeight);
      canvas.width = Math.max(1, Math.round(photo.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(photo.naturalHeight * scale));
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(photo, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", 0.86));
      if (!blob) throw new Error("Unable to prepare this image. Try a smaller photo.");
      if (blob.size <= maxBytes) return blob;
      edge = Math.floor(edge * 0.8);
    }
    throw new Error("Unable to compress this photo.");
  } finally { URL.revokeObjectURL(url); }
}

export async function uploadArtwork(blob, user) {
  const auth = await fetch("/api/artwork-upload", {
    method: "POST", headers: { Authorization: "Bearer " + await user.getIdToken() }
  });
  if (!auth.ok) throw new Error((await auth.json().catch(() => ({}))).error || "Upload authorization failed.");
  const { cloud, params } = await auth.json();
  const form = new FormData();
  for (const [key, value] of Object.entries(params)) form.append(key, value);
  form.append("file", blob, blob.type === "image/webp" ? "painting.webp" : "painting.png");
  const uploaded = await fetch("https://api.cloudinary.com/v1_1/" + cloud + "/image/upload", { method: "POST", body: form });
  const result = await uploaded.json();
  if (!uploaded.ok || !result.secure_url) throw new Error(result.error?.message || "Upload failed. Please retry.");
  return result.secure_url;
}

export function setGalleryImage(img, url) {
  img.src = url;
  if (!/^https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\/v\d+\/wurld\/artworks\//.test(url)) return;
  img.srcset = [320, 640, 960].map(width =>
    url.replace("/image/upload/", "/image/upload/c_limit,w_" + width + ",f_auto,q_auto/") + " " + width + "w"
  ).join(", ");
  img.sizes = "(max-width: 650px) 95vw, (max-width: 1000px) 50vw, 33vw";
}
