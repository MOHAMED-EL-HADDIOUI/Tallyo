/** Business-layer error with an HTTP-ish status for the API layer to map. */
export class ServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ServiceError";
    this.status = status;
    this.code = code;
  }
}

export const badRequest = (msg: string) => new ServiceError(400, "bad_request", msg);
export const unauthorized = (msg = "Unauthorized") => new ServiceError(401, "unauthorized", msg);
export const forbidden = (msg = "Forbidden") => new ServiceError(403, "forbidden", msg);
export const notFound = (msg = "Not found") => new ServiceError(404, "not_found", msg);
export const conflict = (msg: string) => new ServiceError(409, "conflict", msg);
export const tooManyRequests = (msg: string) => new ServiceError(429, "rate_limited", msg);
export const upstream = (msg: string) => new ServiceError(502, "upstream_failed", msg);
