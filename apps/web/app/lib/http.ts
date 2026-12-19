import { API_URL } from "./config";
import { ApiError } from "./api-error";
import { tokenStorage } from "./token";

type HttpOptions = Omit<RequestInit, "body"> & {
  json?: unknown; // sent as a JSON body
  body?: BodyInit | null; // e.g. FormData
};

export async function readErrorMessage(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { message?: string | string[] };
    if (Array.isArray(body.message)) return body.message.join(", ");
    if (body.message) return body.message;
  } catch {
    // the response was not JSON
  }
  return res.statusText || "Request failed";
}

export async function http<T>(
  path: string,
  { json, ...init }: HttpOptions = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  const token = tokenStorage.get();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (json !== undefined) headers.set("Content-Type", "application/json");

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers,
      body: json !== undefined ? JSON.stringify(json) : init.body,
    });
  } catch {
    throw new ApiError(0, "Cannot reach the API. Is it running on port 4000?");
  }

  if (!res.ok) throw new ApiError(res.status, await readErrorMessage(res));
  return (await res.json()) as T;
}
