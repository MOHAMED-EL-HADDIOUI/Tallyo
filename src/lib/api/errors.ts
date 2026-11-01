import { ServiceError } from "@/lib/services/errors";
import { DalError } from "@/lib/dal/errors";
import { RateLimitError } from "./ratelimit";

/** API-layer error with an HTTP status. */
export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export const unauthorized = () => new ApiError(401, "Unauthorized");

/** Maps any layer error to an HTTP response. Never leaks internals. */
export function toErrorResponse(e: unknown): Response {
  if (e instanceof ApiError || e instanceof ServiceError || e instanceof RateLimitError) {
    return Response.json({ error: e.message }, { status: e.status });
  }
  if (e instanceof DalError) {
    console.error("[dal]", e.message, e.code);
    return Response.json({ error: "Internal error" }, { status: 500 });
  }
  console.error("[api]", e);
  return Response.json({ error: "Internal error" }, { status: 500 });
}
