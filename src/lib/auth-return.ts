const reportPath =
  /^\/(products|shops)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function safeReportReturn(value: unknown) {
  return typeof value === "string" &&
    value === value.trim() &&
    reportPath.test(value)
    ? value
    : null;
}

export function authPath(path: string, returnTo: unknown) {
  const safe = safeReportReturn(returnTo);
  if (!safe) return path;
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}${new URLSearchParams({ returnTo: safe })}`;
}
