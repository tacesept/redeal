import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { del, get, put } from "@vercel/blob";

const directory =
  process.env.IMAGE_STORAGE_DIRECTORY || join(process.cwd(), ".uploads");
const filenamePattern =
  "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const localReference = new RegExp(`^/api/images/(${filenamePattern}\\.webp)$`);
const privateReference = new RegExp(
  `^blob:(photos/${filenamePattern}\\.webp)$`,
);
const legacyPublicReference = new RegExp(
  `^https://[a-z0-9]+\\.public\\.blob\\.vercel-storage\\.com/photos/${filenamePattern}(?:-[a-zA-Z0-9]+)?\\.webp$`,
);
const demoReference = /^\/demo\/([a-z-]+\.jpg)$/;

export function storageDriver() {
  const selected =
    process.env.IMAGE_STORAGE_DRIVER || (process.env.VERCEL ? "blob" : "local");
  if (selected !== "local" && selected !== "blob")
    throw new Error("Invalid image storage driver.");
  if (process.env.VERCEL && selected !== "blob")
    throw new Error("Vercel requires Blob image storage.");
  return selected;
}

export function knownPhotoReference(reference: string) {
  return (
    localReference.test(reference) ||
    privateReference.test(reference) ||
    legacyPublicReference.test(reference) ||
    demoReference.test(reference)
  );
}

export async function storeImage(image: Buffer) {
  const filename = `${randomUUID()}.webp`;
  if (storageDriver() === "blob") {
    const pathname = `photos/${filename}`;
    await put(pathname, image, {
      access: "private",
      contentType: "image/webp",
    });
    return `blob:${pathname}`;
  }
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, filename), image, { flag: "wx" });
  return `/api/images/${filename}`;
}

async function readDiskImage(path: string) {
  try {
    return new Uint8Array(await readFile(path));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

export async function readImage(reference: string) {
  const local = localReference.exec(reference);
  if (local) {
    if (process.env.VERCEL) return null;
    const body = await readDiskImage(
      join(/* turbopackIgnore: true */ directory, local[1]),
    );
    return body && { body, contentType: "image/webp" };
  }

  const privateBlob = privateReference.exec(reference);
  if (privateBlob) {
    const result = await get(privateBlob[1], {
      access: "private",
      useCache: false,
    });
    return result?.stream
      ? { body: result.stream, contentType: "image/webp" }
      : null;
  }

  const demo = demoReference.exec(reference);
  if (demo) {
    const body = await readDiskImage(
      join(process.cwd(), "public", "demo", demo[1]),
    );
    return body && { body, contentType: "image/jpeg" };
  }

  if (!legacyPublicReference.test(reference)) return null;
  const result = await fetch(reference, {
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  if (result.status === 404 || result.status === 410) return null;
  if (!result.ok || result.headers.get("content-type") !== "image/webp")
    throw new Error("Legacy image unavailable.");
  return result.body && { body: result.body, contentType: "image/webp" };
}

export async function deleteManagedImage(reference: string) {
  const local = localReference.exec(reference);
  if (local) {
    if (process.env.VERCEL)
      throw new Error("Local photo storage is unavailable on Vercel.");
    try {
      await unlink(join(/* turbopackIgnore: true */ directory, local[1]));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    return;
  }
  const privateBlob = privateReference.exec(reference);
  if (!privateBlob) throw new Error("This image is outside managed storage.");
  await del(privateBlob[1]);
}

export async function discardNewImage(reference: string) {
  try {
    await deleteManagedImage(reference);
  } catch {
    console.warn("Unable to clean up an unused image.");
  }
}
