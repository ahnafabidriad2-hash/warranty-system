import "server-only";
import { cookies } from "next/headers";
import {
  ApiError,
  readResponse,
  toQueryString,
  type Query,
} from "./api-types";

export const API_URL = process.env.API_URL ?? "http://localhost:3000";
//...//
// httpOnly cookie that holds the login token. JavaScript in the browser cannot read it.
export const TOKEN_COOKIE = "token";

export async function serverApi<T>(path: string, query?: Query): Promise<T> {
  const token = (await cookies()).get(TOKEN_COOKIE)?.value;
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}${toQueryString(query)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
  } catch {
    throw new ApiError(502, "The server is not answering. Please try again.");
  }
  return readResponse<T>(response);
}