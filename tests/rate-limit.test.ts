import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/status/route";
import { prisma } from "@/lib/db";
import { RateLimiter, STATUS_LOOKUP_LIMIT, clientIp, statusLookupLimiter } from "@/lib/rate-limit";
import { seed } from "@/lib/seed";

describe("RateLimiter", () => {
  it("allows up to the limit, then blocks until the window resets", () => {
    let now = 0;
    const limiter = new RateLimiter(3, 60_000, () => now);
    expect([1, 2, 3].map(() => limiter.check("ip").allowed)).toEqual([true, true, true]);
    const blocked = limiter.check("ip");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(60);

    now = 59_000;
    expect(limiter.check("ip").retryAfterSeconds).toBe(1);
    now = 60_000;
    expect(limiter.check("ip").allowed).toBe(true);
  });

  it("counts each caller separately", () => {
    const limiter = new RateLimiter(1, 60_000, () => 0);
    expect(limiter.check("a").allowed).toBe(true);
    expect(limiter.check("a").allowed).toBe(false);
    expect(limiter.check("b").allowed).toBe(true);
  });

  it("reads the client IP from proxy headers", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
    expect(clientIp(new Headers({ "x-real-ip": "198.51.100.2" }))).toBe("198.51.100.2");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});

describe("POST /api/status rate limiting", () => {
  beforeEach(async () => {
    statusLookupLimiter.reset();
    await seed(prisma);
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  const lookup = (ip: string, email = "wrong@example.com") =>
    POST(
      new Request("http://localhost/api/status", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
        body: JSON.stringify({ reference: "PT-1003", email }),
      }),
    );

  it(`returns 429 with Retry-After after ${STATUS_LOOKUP_LIMIT} tries from one IP`, async () => {
    for (let i = 0; i < STATUS_LOOKUP_LIMIT; i++) expect((await lookup("203.0.113.9")).status).toBe(404);
    const res = await lookup("203.0.113.9", "mei.tanaka@example.com"); // even the right email is refused now
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);
  });

  it("doesn't block other people", async () => {
    for (let i = 0; i <= STATUS_LOOKUP_LIMIT; i++) await lookup("203.0.113.9");
    expect((await lookup("198.51.100.4", "mei.tanaka@example.com")).status).toBe(200);
  });
});
