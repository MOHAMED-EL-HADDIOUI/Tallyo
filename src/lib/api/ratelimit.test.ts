import { afterEach, describe, expect, it, vi } from "vitest";
import { __clearBucketsForTests, assertWithinLimit, RateLimitError } from "./ratelimit";

afterEach(() => {
  vi.useRealTimers();
  __clearBucketsForTests();
});

describe("assertWithinLimit", () => {
  it("allows up to the limit, then throws 429, and resets after the window", () => {
    vi.useFakeTimers();
    for (let i = 0; i < 3; i++) assertWithinLimit("t", "k", 3, 60_000);
    expect(() => assertWithinLimit("t", "k", 3, 60_000)).toThrow(RateLimitError);
    expect(() => assertWithinLimit("t", "k", 3, 60_000)).toThrow(RateLimitError);
    vi.setSystemTime(Date.now() + 61_000);
    expect(() => assertWithinLimit("t", "k", 3, 60_000)).not.toThrow();
  });

  it("tracks scopes and keys independently", () => {
    vi.useFakeTimers();
    assertWithinLimit("a", "k", 1, 60_000);
    expect(() => assertWithinLimit("a", "k", 1, 60_000)).toThrow(RateLimitError);
    expect(() => assertWithinLimit("b", "k", 1, 60_000)).not.toThrow();
    expect(() => assertWithinLimit("a", "other", 1, 60_000)).not.toThrow();
  });
});
