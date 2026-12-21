import { deliverImage, photoError, photoTarget } from "@/lib/photo-delivery";
import { uuid } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ kind: string; id: string }> },
) {
  const { kind, id } = await params;
  try {
    if (!uuid.safeParse(id).success) return deliverImage();
    const target = await photoTarget(
      kind,
      id,
      new URL(request.url).searchParams.get("view") === "private",
    );
    return await deliverImage(target.photo, target.admin);
  } catch {
    return photoError();
  }
}
