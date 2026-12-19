import { ApiError } from "./api-error";
import { API_URL } from "./config";
import { readErrorMessage } from "./http";
import { tokenStorage } from "./token";

// POST a JSON body and read the answer as newline-delimited JSON events
export async function httpStream<E>(
  path: string,
  json: unknown,
  onEvent: (event: E) => void,
  signal?: AbortSignal,
): Promise<void> {
  const headers = new Headers({ "Content-Type": "application/json" });
  const token = tokenStorage.get();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(json),
      signal,
    });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new ApiError(0, "Cannot reach the API. Is it running on port 4000?");
  }

  if (!res.ok) throw new ApiError(res.status, await readErrorMessage(res));
  if (!res.body) throw new ApiError(0, "The server sent no data");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let newline: number;
    while ((newline = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (line) onEvent(JSON.parse(line) as E);
    }
  }
}
