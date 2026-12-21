"use server";

import { eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { photoFiles } from "@/db/schema";
import { type ActionState, invalidInput } from "@/lib/action-state";
import { requireViewer } from "@/lib/permissions";
import { photoIsReferenced } from "@/lib/photo-references";
import { deleteManagedImage, knownPhotoReference } from "@/lib/storage";
import { moderationNote, uuid } from "@/lib/validation";

export async function withdrawPhoto(
  reference: string,
  _state: ActionState,
  form: FormData,
): Promise<ActionState> {
  const admin = await requireViewer("ADMIN");
  if (!knownPhotoReference(reference))
    return { error: "Choose a known photo." };
  const note = moderationNote.safeParse(form.get("note"));
  if (!note.success) return invalidInput(note.error);
  if (!note.data) return { error: "Enter a reason for withdrawing the photo." };

  try {
    const [known] = await db
      .select({ referenced: photoIsReferenced(reference) })
      .from(sql`(values (1)) as source(check_id)`);
    if (!known.referenced)
      return { error: "This photo is no longer attached to a record." };
    await db
      .insert(photoFiles)
      .values({
        reference,
        withdrawnAt: new Date(),
        withdrawnBy: admin.id,
        withdrawalReason: note.data,
      })
      .onConflictDoUpdate({
        target: photoFiles.reference,
        set: {
          withdrawnAt: new Date(),
          withdrawnBy: admin.id,
          withdrawalReason: note.data,
        },
        setWhere: isNull(photoFiles.withdrawnAt),
      });
  } catch {
    return { error: "Could not withdraw the photo. Try again." };
  }
  revalidatePath("/admin", "layout");
  return {
    success:
      "Public photo delivery withdrawn. Admin evidence has been retained.",
  };
}

export async function deleteUnusedPhoto(
  id: string,
  _state: ActionState,
): Promise<ActionState> {
  await requireViewer("ADMIN");
  if (!uuid.safeParse(id).success) return { error: "Choose a managed photo." };
  try {
    const deleted = await db.transaction(async (tx) => {
      const [file] = await tx
        .select()
        .from(photoFiles)
        .where(eq(photoFiles.id, id))
        .for("update");
      if (!file?.managed || file.deletedAt) return false;
      const [row] = await tx
        .select({ referenced: photoIsReferenced(file.reference) })
        .from(sql`(values (1)) as source(check_id)`);
      if (row.referenced) return false;
      await deleteManagedImage(file.reference);
      await tx
        .update(photoFiles)
        .set({ deletedAt: new Date() })
        .where(eq(photoFiles.id, id));
      return true;
    });
    if (!deleted)
      return { error: "Only unreferenced managed photos can be removed." };
  } catch {
    return { error: "Storage removal could not be confirmed. Try again." };
  }
  revalidatePath("/admin/photos");
  return { success: "Unreferenced photo removed." };
}
