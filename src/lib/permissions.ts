import { cache } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getAuth } from "./auth";
import type { Role } from "../data/options";

export const getViewer = cache(async () => {
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  return session?.user.emailVerified ? session.user : null;
});

export async function requireViewer(role?: Role) {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (role && viewer.role !== role) notFound();
  return viewer;
}
