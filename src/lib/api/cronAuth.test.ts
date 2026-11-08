import { describe, expect, it } from "vitest";
import { cronAuthorized } from "./cronAuth";

function req(auth?: string) {
  return { headers: new Headers(auth ? { authorization: auth } : {}) } as Pick<Request, "headers">;
}

describe("cronAuthorized", () => {
  it("accepts matching bearer secret", () => {
    expect(cronAuthorized(req("Bearer s3cr3t"), "s3cr3t")).toBe(true);
  });
  it("rejects wrong/missing/empty", () => {
    expect(cronAuthorized(req("Bearer nope"), "s3cr3t")).toBe(false);
    expect(cronAuthorized(req(), "s3cr3t")).toBe(false);
    expect(cronAuthorized(req("Bearer s3cr3t"), "")).toBe(false);
  });
});
