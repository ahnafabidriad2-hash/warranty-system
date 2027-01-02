import {
  ApiError,
  readResponse,
  toQueryString,
  type Query,
} from "./api-types";

type Options = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  query?: Query;
  body?: unknown; 
};

export async function api<T>(
  path: string,
  { method = "GET", query, body }: Options = {},
): Promise<T> {
  const isForm = body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(`/api/backend${path}${toQueryString(query)}`, {
      method,
      headers:
        body === undefined || isForm
          ? undefined
          : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "No connection. Check your internet and try again.");
  }
  return readResponse<T>(response);
}