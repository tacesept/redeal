import { desc } from "drizzle-orm";
import { AdminPager, adminPage, adminPageSize } from "@/components/admin";
import { Badge, Empty, PageHeading } from "@/components/ui";
import { db } from "@/db";
import { user } from "@/db/schema";
import { requireViewer } from "@/lib/permissions";
import { formatYangon } from "@/lib/utils";

export default async function AdminUsers({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requireViewer("ADMIN");
  const { page, limit, offset } = adminPage((await searchParams).page);
  const rows = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    })
    .from(user)
    .orderBy(desc(user.createdAt), desc(user.id))
    .limit(limit)
    .offset(offset);
  return (
    <>
      <PageHeading title="User management" />
      {!rows.length ? (
        <Empty title="No users found" />
      ) : (
        <div className="panel table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Registered (Yangon)</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, adminPageSize).map((row) => (
                <tr key={row.id}>
                  <td>{row.name}</td>
                  <td>{row.email}</td>
                  <td>
                    <Badge value={row.role} />
                  </td>
                  <td>{formatYangon(row.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <AdminPager
        path="/admin/users"
        page={page}
        more={rows.length > adminPageSize}
      />
    </>
  );
}
