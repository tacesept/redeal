import { getAuth } from "@/lib/auth";

export const runtime = "nodejs";

export function GET(request: Request) {
  return getAuth().handler(request);
}

export async function POST(request: Request) {
  const response = await getAuth().handler(request);
  if (
    response.ok &&
    new URL(request.url).pathname.replace(/\/$/, "") ===
      "/api/auth/sign-up/email"
  ) {
    // The client only needs acknowledgement. Better Auth handles duplicates and
    // suppresses auto sign-in. Keep even synthetic and newly created IDs private.
    const headers = new Headers(response.headers);
    headers.delete("content-length");
    headers.set("cache-control", "no-store");
    return Response.json(
      { status: true },
      { status: response.status, headers },
    );
  }
  return response;
}
