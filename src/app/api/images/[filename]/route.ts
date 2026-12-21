import {
  deliverImage,
  photoError,
  publicImageReference,
} from "@/lib/photo-delivery";
import { knownPhotoReference } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ filename: string }> },
) {
  const reference = `/api/images/${(await params).filename}`;
  try {
    return await deliverImage(
      knownPhotoReference(reference)
        ? await publicImageReference(reference)
        : undefined,
    );
  } catch {
    return photoError();
  }
}
