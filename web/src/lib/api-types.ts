// The shapes that every backend endpoint uses.Every list endpoint returns this.
export type Paginated<T> = {
  data: T[];
  meta: { total: number; page: number; limit: number; totalPages: number };
};

//....//
// Every backend error has this shape. Validation errors (400) send a list of messages.
export type ApiErrorBody = {
  statusCode: number;
  message: string | string[];
  error: string;
};

export class ApiError extends Error {
  readonly status: number;
  readonly messages: string[];

  constructor(status: number, message: string | string[]) {
    const messages = Array.isArray(message) ? message : [message];
    super(messages.join(", "));
    this.name = "ApiError";
    this.status = status;
    this.messages = messages;
  }
}

//...//
// Turns a response into data, or throws an ApiError.
export async function readResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
  }
  if (!response.ok) {
    const error = body as Partial<ApiErrorBody> | null;
    throw new ApiError(
      response.status,
      error?.message ?? "Something went wrong. Please try again.",
    );
  }
  return body as T;
}

export type Query = Record<string, string | number | boolean | null | undefined>;

//...//
// { search: "abc", role: "" } becomes "?search=abc". Empty values are left out.
export function toQueryString(query: Query = {}): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}