export const MiB = 1024 ** 2;
export const MAX_IMAGE_INPUT = 10 * MiB;
export const ATTACHMENT_LIMITS = {
  "image/webp": 2 * MiB,
  "application/pdf": 5 * MiB,
  "video/webm": 10 * MiB,
  "video/mp4": 10 * MiB,
};

export const INLINE_MEDIA_TYPES = new Set(["image/webp", "video/webm", "video/mp4"]);
