import sharp from "sharp";

export const maxImageBytes = 2 * 1024 * 1024;
export class ImageInputError extends Error {}

export async function prepareImage(file: FormDataEntryValue | null) {
  if (!(file instanceof File) || !file.size) return null;
  if (file.size > maxImageBytes)
    throw new ImageInputError("Choose an image no larger than 2 MB.");

  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), {
      limitInputPixels: 20_000_000,
      failOn: "warning",
    });
    const { format, pages } = await image.metadata();
    if (
      !format ||
      !["jpeg", "png", "webp"].includes(format) ||
      (pages ?? 1) > 1
    ) {
      throw new Error("Unsupported image");
    }
    return await image
      .rotate()
      .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer();
  } catch {
    throw new ImageInputError(
      "Choose a valid JPEG, PNG, or WebP photo without animation.",
    );
  }
}
