export function photoPath(
  kind: "product" | "shop" | "correction" | "report" | "file",
  id: string,
  privateView = false,
) {
  return `/api/photos/${kind}/${id}${privateView ? "?view=private" : ""}`;
}
