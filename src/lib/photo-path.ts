export function photoPath(
  kind: "product" | "shop" | "correction" | "report" | "file",
  id: string,
  privateView = false,
  updatedAt?: Date,
) {
  const query = new URLSearchParams();
  if (privateView) query.set("view", "private");
  if (updatedAt) query.set("v", String(updatedAt.getTime()));
  return `/api/photos/${kind}/${id}${query.size ? `?${query}` : ""}`;
}
