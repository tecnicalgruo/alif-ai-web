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
  return new Request("http://localhost/api/nvidia-build", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("OpenRouter coding route", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubEnv("OPENROUTER_API_KEY", "test-openrouter-key");
    vi.stubEnv("OPENROUTER_CODING_MODEL", "");
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("requires server-side OpenRouter configuration", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "");
    const response = await POST(makeRequest({ messages: [{ role: "user", content: "Write a helper." }] }));
    expect(response.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("streams normalized text through OpenRouter using the currently free NVIDIA model by default", async () => {
    const encoder = new TextEncoder();
    const responseText = [
      `data: ${JSON.stringify({ choices: [{ delta: { content: "Use a typed helper." } }] })}\n\n`,
      "data: [DONE]\n\n",
    ].join("");
    const splitAt = 18;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(responseText.slice(0, splitAt)));
        controller.enqueue(encoder.encode(responseText.slice(splitAt)));
        controller.close();
      },
    });
    fetchMock.mockResolvedValue(new Response(stream, {
      status: 200,
      headers: { "Content-Type": "text/event-stream" },
    }));

    const response = await POST(makeRequest({
      messages: [{ role: "user", content: "Write a typed helper." }],
    }));
    const streamedText = await response.text();
    const init = fetchMock.mock.calls[0]?.[1];
    const requestBody = JSON.parse(String(init?.body)) as { model: string; messages: Array<{ role: string; content: string }> };

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/event-stream");
    expect(streamedText).toContain(JSON.stringify({ text: "Use a typed helper." }));
    expect(requestBody.model).toBe("nvidia/nemotron-3-ultra-550b-a55b:free");
    expect(requestBody.messages[0]?.role).toBe("system");
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer test-openrouter-key");
  });

  it("allows configuring another OpenRouter coding model", async () => {
    vi.stubEnv("OPENROUTER_CODING_MODEL", "meta-llama/llama-3.3-70b-instruct:free");
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: "Ready." } }] })}\n\n`));
        controller.close();
      },
    });
    fetchMock.mockResolvedValue(new Response(stream, {
      status: 200,
      headers: { "Content-Type": "text/event-stream" },
    }));

    await POST(makeRequest({ messages: [{ role: "user", content: "Hello." }] }));
    const requestBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as { model: string };
    expect(requestBody.model).toBe("meta-llama/llama-3.3-70b-instruct:free");
  });

  it("explains how to recover when OpenRouter rejects a model", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockResolvedValue(new Response(JSON.stringify({
      error: { message: "Model not found" },
    }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    }));

    const response = await POST(makeRequest({
      messages: [{ role: "user", content: "Write a typed helper." }],
    }));
    const body = await response.json();

    expect(response.status).toBe(502);
    expect(body.error).toContain("OPENROUTER_CODING_MODEL");
    expect(body.error).toContain("nvidia/nemotron-3-ultra-550b-a55b:free");
  });

  it("rejects conversations that end with an assistant message", async () => {
    const response = await POST(makeRequest({
      messages: [{ role: "assistant", content: "The next turn is expected." }],
    }));
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
