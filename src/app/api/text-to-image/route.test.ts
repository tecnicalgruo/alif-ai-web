import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

vi.mock("@/lib/security/rate-limit", () => ({
  consumeDistributedRateLimit: vi.fn(async () => ({
    allowed: true,
    retryAfterSeconds: 0,
    distributed: false,
    unavailable: false,
    degraded: false,
  })),
  rateLimitHeaders: vi.fn(() => ({})),
  rateLimitResponse: vi.fn(() => Response.json({ error: "Rate limited" }, { status: 429 })),
  rateLimitUnavailableResponse: vi.fn(() => Response.json({ error: "Unavailable" }, { status: 503 })),
}));

function makeRequest(body: unknown) {
  return new Request("http://localhost/api/text-to-image", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("text-to-image route", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", "test-account");
    vi.stubEnv("CLOUDFLARE_API_TOKEN", "test-cloudflare-token");
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("reports missing Cloudflare configuration without calling upstream", async () => {
    vi.stubEnv("CLOUDFLARE_API_TOKEN", "");
    const response = await POST(makeRequest({ prompt: "A mountain lake" }));
    expect(response.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects invalid prompts before making a provider request", async () => {
    const response = await POST(makeRequest({ prompt: " " }));
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps the Cloudflare token server-side and returns generated image bytes", async () => {
    const expectedImage = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
    fetchMock.mockResolvedValue(new Response(expectedImage, {
      status: 200,
      headers: { "Content-Type": "image/jpeg" },
    }));

    const response = await POST(makeRequest({ prompt: "A small cabin in the snow" }));
    const request = fetchMock.mock.calls[0]?.[1];

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/jpeg");
    expect(Array.from(new Uint8Array(await response.arrayBuffer()))).toEqual(Array.from(expectedImage));
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/accounts/test-account/ai/run/");
    expect(new Headers(request?.headers).get("Authorization")).toBe("Bearer test-cloudflare-token");
  });
});
