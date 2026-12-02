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
  return new Request("http://localhost/api/mistral", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Mistral coding route", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubEnv("MISTRAL_API_KEY", "test-mistral-key");
    vi.stubEnv("MISTRAL_MODEL", "");
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("requires a server-side Mistral API key", async () => {
    vi.stubEnv("MISTRAL_API_KEY", "");
    const response = await POST(makeRequest({ messages: [{ role: "user", content: "Write a helper." }] }));

    expect(response.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects invalid conversations before contacting Mistral", async () => {
    const response = await POST(makeRequest({
      messages: [{ role: "assistant", content: "The next turn is expected." }],
    }));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("streams normalized text using the Mistral endpoint and server credentials", async () => {
    const encoder = new TextEncoder();
    const responseText = [
      `data: ${JSON.stringify({ choices: [{ delta: { content: "Mistral stream works." } }] })}\n\n`,
      "data: [DONE]\n\n",
    ].join("");
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(responseText));
        controller.close();
      },
    });
    fetchMock.mockResolvedValue(new Response(stream, {
      status: 200,
      headers: { "Content-Type": "text/event-stream" },
    }));

    const response = await POST(makeRequest({ messages: [{ role: "user", content: "Write a helper." }] }));
    const streamedText = await response.text();
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    const requestBody = JSON.parse(String(init?.body)) as { model: string; messages: Array<{ role: string; content: string }> };

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/event-stream");
    expect(streamedText).toContain(JSON.stringify({ text: "Mistral stream works." }));
    expect(url).toBe("https://api.mistral.ai/v1/chat/completions");
    expect(requestBody.model).toBe("mistral-large-latest");
    expect(requestBody.messages[0]?.role).toBe("system");
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer test-mistral-key");
  });

  it("identifies an unauthorized Mistral API key", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ detail: "Invalid API Key" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    }));

    const response = await POST(makeRequest({ messages: [{ role: "user", content: "Write a helper." }] }));
    const body = await response.json();

    expect(response.status).toBe(502);
    expect(body.error).toContain("HTTP 401");
    expect(body.error).toContain("MISTRAL_API_KEY");
  });

  it("distinguishes forbidden account or model access from an invalid key", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ detail: "Forbidden" }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    }));

    const response = await POST(makeRequest({ messages: [{ role: "user", content: "Write a helper." }] }));
    const body = await response.json();

    expect(response.status).toBe(502);
    expect(body.error).toContain("HTTP 403");
    expect(body.error).toContain("model");
  });
});
