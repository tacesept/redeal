import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { del, put } from "@vercel/blob";

const directory = join(process.cwd(), ".uploads");
const localPrefix = "/api/images/";
const validFilename =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/;

export function storageDriver() {
  const selected =
    process.env.IMAGE_STORAGE_DRIVER || (process.env.VERCEL ? "blob" : "local");
  if (selected !== "local" && selected !== "blob")
    throw new Error("Invalid image storage driver.");
  if (process.env.VERCEL && selected !== "blob")
    throw new Error("Vercel requires Blob image storage.");
  return selected;
}

export async function storeImage(image: Buffer) {
  const filename = `${randomUUID()}.webp`;
  if (storageDriver() === "blob") {
    const blob = await put(`photos/${filename}`, image, {
      access: "public",
      contentType: "image/webp",
    });
    return blob.url;
  }
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, filename), image, { flag: "wx" });
  return localPrefix + filename;
}

export async function readLocalImage(filename: string) {
  if (storageDriver() !== "local" || !validFilename.test(filename)) return null;
  try {
    return await readFile(join(directory, filename));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

export async function discardNewImage(reference: string) {
  try {
    if (reference.startsWith(localPrefix)) {
      const filename = reference.slice(localPrefix.length);
      if (validFilename.test(filename)) await unlink(join(directory, filename));
    } else {
      await del(reference);
    }
  } catch {
    console.warn("Unable to clean up an unused image.");
  }
}
