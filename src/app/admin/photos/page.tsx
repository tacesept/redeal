import { desc } from "drizzle-orm";
import { db } from "@/db";
import { photoFiles } from "@/db/schema";
import { requireViewer } from "@/lib/permissions";
import { photoIsReferenced } from "@/lib/photo-references";
import { photoPath } from "@/lib/photo-path";
import { formatYangon } from "@/lib/utils";
import { ActionForm } from "@/components/action-form";
import { AdminPager, adminPage, adminPageSize } from "@/components/admin";
import { Badge, Empty, PageHeading, Photo } from "@/components/ui";
import { deleteUnusedPhoto } from "../photo-actions";

export default async function AdminPhotos({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requireViewer("ADMIN");
  const { page, limit, offset } = adminPage((await searchParams).page);
  const rows = await db
    .select({
      file: photoFiles,
      referenced: photoIsReferenced(photoFiles.reference),
    })
    .from(photoFiles)
    .orderBy(desc(photoFiles.createdAt), desc(photoFiles.id))
    .limit(limit)
    .offset(offset);

  return (
    <>
      <PageHeading
        title="Photo moderation"
        description="Remove unused managed uploads individually. Photos attached to listings, shops, or reports are retained."
      />
      {rows.length ? (
        <div className="panel table-wrap">
          <table>
            <thead>
              <tr>
                <th>Photo</th>
                <th>Status</th>
                <th>Moderation</th>
                <th>Cleanup</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, adminPageSize).map(({ file, referenced }) => (
                <tr key={file.id}>
                  <td>
                    {!file.deletedAt && (
                      <Photo
                        src={photoPath("file", file.id, true)}
                        alt="Managed photo"
                        className="form-photo"
                      />
                    )}
                  </td>
                  <td>
                    <Badge
                      value={
                        file.deletedAt
                          ? "REMOVED"
                          : file.withdrawnAt
                            ? "WITHDRAWN"
                            : referenced
                              ? "IN_USE"
                              : "UNREFERENCED"
                      }
                    />
                  </td>
                  <td>
                    {file.withdrawnAt && (
                      <>
                        <p>{file.withdrawalReason}</p>
                        <small>
                          {file.withdrawnBy} · {formatYangon(file.withdrawnAt)}
                        </small>
                      </>
                    )}
                  </td>
                  <td>
                    {file.managed && !referenced && !file.deletedAt && (
                      <ActionForm
                        action={deleteUnusedPhoto.bind(null, file.id)}
                        label="Remove unused photo"
                        confirm="Permanently remove this unreferenced managed photo?"
                        secondary
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title="No managed or withdrawn photos" />
      )}
      <AdminPager
        path="/admin/photos"
        page={page}
        more={rows.length > adminPageSize}
      />
    </>
  );
}
