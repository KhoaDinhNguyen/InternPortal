import type { DmAttachment } from "../types";

/** Photos per message */
export const MAX_IMAGES = 4;
/** Files (documents, PDFs, …) per message */
export const MAX_FILES = 4;
/** Largest file accepted (kept as a data URL in the mock, so smaller than photos) */
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
/** Largest photo accepted before resizing (10 MB) */
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
/** Voice messages stop recording on their own after this long */
export const MAX_VOICE_SECONDS = 120;
/** Longest side of a photo once resized, in px */
const MAX_IMAGE_SIDE = 1600;

export const newAttachmentId = () => `att-${crypto.randomUUID()}`;

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * Splits picked files into the photos to add and the reason any were skipped.
 * `room` is how many more photos the message can take.
 */
export function checkImageFiles(files: File[], room: number): { accepted: File[]; problem: string } {
  const images = files.filter((f) => f.type.startsWith("image/"));
  const small = images.filter((f) => f.size <= MAX_IMAGE_BYTES);
  const accepted = small.slice(0, Math.max(0, room));

  let problem = "";
  if (images.length < files.length) problem = "Only image files can be attached.";
  else if (small.length < images.length) problem = "Photos must be 10 MB or smaller.";
  else if (accepted.length < small.length) problem = `You can send up to ${MAX_IMAGES} photos at a time.`;

  return { accepted, problem };
}

/**
 * Splits picked files (any type) into the ones to add and the reason any were skipped.
 * `room` is how many more files the message can take.
 */
export function checkFiles(files: File[], room: number): { accepted: File[]; problem: string } {
  const small = files.filter((f) => f.size <= MAX_FILE_BYTES);
  const accepted = small.slice(0, Math.max(0, room));

  let problem = "";
  if (small.length < files.length) problem = "Files must be 5 MB or smaller.";
  else if (accepted.length < small.length) problem = `You can send up to ${MAX_FILES} files at a time.`;

  return { accepted, problem };
}

/** Reads any file into a data URL, keeping its name and size */
export async function fileToAttachment(file: File): Promise<DmAttachment> {
  return { id: newAttachmentId(), kind: "file", name: file.name, size: file.size, url: await blobToDataUrl(file) };
}

/** "820 KB", "1.4 MB" */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Reads a photo into a data URL, shrinking anything larger than MAX_IMAGE_SIDE so
 * messages stay light. GIFs are kept as they are so they still animate.
 */
export async function imageToAttachment(file: File): Promise<DmAttachment> {
  const original = await blobToDataUrl(file);
  const base = { id: newAttachmentId(), kind: "image" as const, name: file.name };
  if (file.type === "image/gif") return { ...base, url: original };

  const img = await loadImage(original);
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  if (scale === 1) return { ...base, url: original };

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return { ...base, url: original };

  // JPEG has no transparency: paint white behind see-through PNGs instead of black
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return { ...base, url: canvas.toDataURL("image/jpeg", 0.85) };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Couldn't read that image"));
    img.src = src;
  });
}
