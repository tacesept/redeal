import { cache } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "./auth";
import type { Role } from "../data/options";

export const getViewer = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
});

export async function requireViewer(role?: Role) {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (role && viewer.role !== role) notFound();
  return viewer;
}
