/**
 * Shared helpers to ensure downloaded image attachments always save with a
 * valid image extension and in standard JPG format (converting WebP/PNG/etc.
 * images to JPEG so every OS/app opens them reliably).
 */

const MIME_TO_EXT = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/pjpeg": "jpg",
  "image/png": "png",
  "image/x-png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/bmp": "bmp",
  "image/avif": "avif",
  "image/heic": "heic",
  "image/heif": "heif",
  "application/pdf": "pdf",
};

const detectMimeFromBytes = async (blob) => {
  try {
    const buf = await blob.slice(0, 12).arrayBuffer();
    const b = new Uint8Array(buf);
    if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
      return "image/jpeg";
    }
    if (b.length >= 4 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
      return "image/png";
    }
    if (b.length >= 4 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) {
      return "image/gif";
    }
    if (
      b.length >= 12 &&
      b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
      b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
    ) {
      return "image/webp";
    }
    if (b.length >= 2 && b[0] === 0x42 && b[1] === 0x4d) {
      return "image/bmp";
    }
    if (b.length >= 4 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) {
      return "application/pdf";
    }
  } catch {
    // ignore magic-byte inspection errors
  }
  return "";
};

const ensureFilenameExtension = (filename, ext) => {
  const cleanName = (filename || "attachment")
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "-") || "attachment";
  const baseName = cleanName.replace(/\.[^/.]+$/, "") || "attachment";
  return ext ? `${baseName}.${ext}` : cleanName;
};

const convertImageBlobToJpeg = (blob) =>
  new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext("2d", { alpha: false });
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error("Canvas 2D context unavailable"));
          return;
        }
        // Paint white background so transparent PNG/WebP areas don't turn black in JPG
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        canvas.toBlob(
          (jpegBlob) => {
            URL.revokeObjectURL(objectUrl);
            if (jpegBlob) resolve(jpegBlob);
            else reject(new Error("Failed to encode JPEG"));
          },
          "image/jpeg",
          0.92
        );
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Failed to decode image"));
    };
    img.src = objectUrl;
  });

const triggerBlobDownload = (blob, filename) => {
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
};

/**
 * Download a Blob, converting any image format (WebP/PNG/GIF/BMP/etc.) into a
 * `.jpg` file so downloaded attachments always have a valid JPG image format.
 */
export const downloadBlobAsJpg = async (blob, filename = "attachment") => {
  const declaredType = (blob.type || "").split(";")[0].trim().toLowerCase();
  const detectedType = await detectMimeFromBytes(blob);
  const mimeType =
    declaredType && declaredType !== "application/octet-stream"
      ? declaredType
      : detectedType || declaredType;

  const isImage = mimeType.startsWith("image/");

  if (isImage) {
    if (mimeType === "image/jpeg" || mimeType === "image/jpg" || mimeType === "image/pjpeg") {
      const jpgBlob =
        blob.type === "image/jpeg" ? blob : new Blob([blob], { type: "image/jpeg" });
      triggerBlobDownload(jpgBlob, ensureFilenameExtension(filename, "jpg"));
      return;
    }

    try {
      const typedBlob = blob.type === mimeType ? blob : new Blob([blob], { type: mimeType });
      const jpegBlob = await convertImageBlobToJpeg(typedBlob);
      triggerBlobDownload(jpegBlob, ensureFilenameExtension(filename, "jpg"));
      return;
    } catch {
      const fallbackExt = MIME_TO_EXT[mimeType] || "jpg";
      triggerBlobDownload(blob, ensureFilenameExtension(filename, fallbackExt));
      return;
    }
  }

  const ext = MIME_TO_EXT[mimeType] || "";
  const finalName = filename && /\.[^/.]+$/.test(filename)
    ? filename
    : ensureFilenameExtension(filename, ext);
  triggerBlobDownload(blob, finalName);
};

/**
 * Fetch an attachment URL (e.g. `/user/transaction/:id/attachment`) and
 * download it as a `.jpg` image (preserving non-image files with extension).
 */
export const downloadAttachmentUrlAsJpg = async (url, fallbackFilename = "attachment") => {
  if (!url) return;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error("download failed");
    const rawBlob = await res.blob();
    const headerType = (res.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
    const blob =
      rawBlob.type || !headerType
        ? rawBlob
        : new Blob([rawBlob], { type: headerType });

    const cd = res.headers.get("Content-Disposition") || "";
    const match = cd.match(/filename\*?=(?:UTF-8''|"?)([^";]+)/i);
    const serverName = match
      ? decodeURIComponent(match[1].replace(/"/g, "").trim())
      : "";
    const filename = serverName || fallbackFilename || "attachment";

    await downloadBlobAsJpg(blob, filename);
  } catch {
    window.open(url, "_blank", "noopener,noreferrer");
  }
};
