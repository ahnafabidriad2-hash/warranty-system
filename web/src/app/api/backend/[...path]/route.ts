import type { NextRequest } from "next/server";
import { API_URL, TOKEN_COOKIE } from "@/lib/api-server";

async function forward(
  request: NextRequest,
  { params }: RouteContext<"/api/backend/[...path]">,
) {
  const { path } = await params;

  const url = new URL(path.map(encodeURIComponent).join("/"), `${API_URL}/`);
  url.search = request.nextUrl.search;

  if (/^\/auth\/login\/*$/i.test(url.pathname)) {
    return Response.json(
      { statusCode: 404, message: "Use the login page", error: "Not Found" },
      { status: 404 },
    );
  }

  const headers = new Headers();
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("Content-Type", contentType);
  const token = request.cookies.get(TOKEN_COOKIE)?.value;
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const hasBody = request.method !== "GET" && request.method !== "HEAD";

  try {
    const response = await fetch(url, {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      cache: "no-store",
    });
    return new Response(response.body, {
      status: response.status,
      headers: {
        "Content-Type":
          response.headers.get("content-type") ?? "application/json",
      },
    });
  } catch {
    return Response.json(
      {
        statusCode: 502,
        message: "The server is not answering. Please try again.",
        error: "Bad Gateway",
      },
      { status: 502 },
    );
  }
}

export {
  forward as GET,
  forward as POST,
  forward as PUT,
  forward as PATCH,
  forward as DELETE,
};