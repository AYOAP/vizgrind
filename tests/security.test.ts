import { describe, expect, it, beforeEach } from "vitest";
import { ApiRequestError, readJsonBody } from "@/lib/security/api";
import { checkRateLimit, resetRateLimitsForTests } from "@/lib/security/rate-limit";

describe("security rate limits", () => {
  beforeEach(() => {
    resetRateLimitsForTests();
  });

  it("blocks requests after the fixed-window limit is reached", () => {
    expect(checkRateLimit({ key: "test:user", limit: 2, windowMs: 60_000, now: 1000 }).ok).toBe(true);
    expect(checkRateLimit({ key: "test:user", limit: 2, windowMs: 60_000, now: 1001 }).ok).toBe(true);

    const blocked = checkRateLimit({ key: "test:user", limit: 2, windowMs: 60_000, now: 1002 });

    expect(blocked.ok).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(60);
  });

  it("allows the key again after the window resets", () => {
    expect(checkRateLimit({ key: "test:reset", limit: 1, windowMs: 1_000, now: 1000 }).ok).toBe(true);
    expect(checkRateLimit({ key: "test:reset", limit: 1, windowMs: 1_000, now: 1001 }).ok).toBe(false);
    expect(checkRateLimit({ key: "test:reset", limit: 1, windowMs: 1_000, now: 2001 }).ok).toBe(true);
  });
});

describe("secure JSON body parsing", () => {
  it("rejects oversized bodies before parsing", async () => {
    const request = new Request("https://vizgrind.test/api", {
      method: "POST",
      headers: { "content-length": "100" },
      body: JSON.stringify({ ok: true }),
    });

    await expect(readJsonBody(request, 10)).rejects.toMatchObject<ApiRequestError>({ status: 413 });
  });

  it("rejects malformed JSON", async () => {
    const request = new Request("https://vizgrind.test/api", {
      method: "POST",
      body: "{nope",
    });

    await expect(readJsonBody(request, 100)).rejects.toMatchObject<ApiRequestError>({ status: 400 });
  });
});
