import type { PostgrestError } from "@supabase/supabase-js";

/** An error whose message is safe to show to the person who made the request. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const notFound = (what = "Resource") => new ApiError(404, "NOT_FOUND", `${what} not found.`);
export const forbidden = (message = "You do not have permission to do this.") => new ApiError(403, "FORBIDDEN", message);

const STATUS: Record<string, number> = { NOT_FOUND: 404, FORBIDDEN: 403, PLAN_LIMIT: 402, FILE_TOO_LARGE: 413 };

/** Unwraps a Supabase result. Business errors raised by our SQL functions carry a code in HINT. */
export function must<T>(result: { data: T; error: PostgrestError | null }): NonNullable<T> {
  if (result.error) {
    const { code, hint, message } = result.error;
    if (code === "P0001" && hint) throw new ApiError(STATUS[hint] ?? 409, hint, message);
    if (code === "23505") throw new ApiError(409, "CONFLICT", "That already exists.");
    throw new Error(`Database error ${code}: ${message}`);
  }
  return result.data as NonNullable<T>;
}

/** Like `must`, for calls whose data does not matter. */
export function check({ error }: { error: PostgrestError | null }): void {
  must({ data: true, error });
}
