import "server-only";

/** Persistence-layer error. Repositories translate driver errors into this. */
export class DalError extends Error {
  readonly code?: string;

  constructor(message: string, code?: string, cause?: unknown) {
    super(message);
    this.name = "DalError";
    this.code = code;
    if (cause !== undefined) {
      (this as { cause?: unknown }).cause = cause;
    }
  }
}

export function dalError(prefix: string, error: { message: string; code?: string }): DalError {
  return new DalError(`${prefix}: ${error.message}`, error.code, error);
}
