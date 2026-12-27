export class ClientError extends Error {
  constructor(message: string, readonly code: string, readonly fields: Record<string, string> = {}) {
    super(message);
  }
}

/** Calls our JSON API from the browser and turns failures into readable errors. */
export async function api<T = unknown>(path: string, method = "GET", body?: unknown): Promise<T> {
  const isForm = body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers: body !== undefined && !isForm ? { "Content-Type": "application/json" } : undefined,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch {
    throw new ClientError("You appear to be offline. Check your connection and try again.", "NETWORK");
  }
  const json = await response.json().catch(() => null);
  if (!response.ok) {
    const error = json?.error;
    throw new ClientError(error?.message ?? "Something went wrong. Try again.", error?.code ?? "UNKNOWN", error?.fields);
  }
  return json as T;
}
