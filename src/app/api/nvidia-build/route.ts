import {
  consumeDistributedRateLimit,
  rateLimitHeaders,
  rateLimitResponse,
  rateLimitUnavailableResponse,
} from "@/lib/security/rate-limit";
import { normalizeOpenAICompatibleStream } from "@/lib/ai/provider-stream";
import { codingAssistantRequestSchema } from "@/lib/validation";

const defaultModel = "nvidia/nemotron-3-ultra-550b-a55b";

const streamHeaders = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  "X-Accel-Buffering": "no",
};

export async function POST(request: Request) {
  const apiKey = process.env.NVIDIA_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "NVIDIA Build is not configured. Add NVIDIA_API_KEY to the server environment." }, { status: 503 });
  }

  const rateLimit = await consumeDistributedRateLimit(request, "nvidia-build", 12, 60_000);
  if (rateLimit.unavailable) return rateLimitUnavailableResponse();
  if (!rateLimit.allowed) return rateLimitResponse(rateLimit.retryAfterSeconds);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON request." }, { status: 400 });
  }

  const parsed = codingAssistantRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Provide up to 20 non-empty coding messages, ending with a user message." }, { status: 400 });
  }

  try {
    const upstream = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify({
        model: process.env.NVIDIA_BUILD_MODEL || defaultModel,
        messages: [
          {
            role: "system",
            content: "You are ALIF AI, a careful coding assistant. Help users design, write, debug, and explain software. Reply in the user's language. Put code in correctly labeled Markdown fences. Never claim you ran code or tests, and never execute code.",
          },
          ...parsed.data.messages,
        ],
        stream: true,
        max_tokens: 4096,
        chat_template_kwargs: { enable_thinking: false },
      }),
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(50_000)]),
    });

    if (!upstream.ok) {
      const detail = (await upstream.text()).slice(0, 500);
      console.error(`NVIDIA Build request failed (${upstream.status}): ${detail}`);
      if (upstream.status === 401 || upstream.status === 403) {
        return Response.json({
          error: "NVIDIA rejected this API key. Use a valid NVIDIA Build key in NVIDIA_API_KEY; Mistral keys belong in MISTRAL_API_KEY.",
        }, { status: 502 });
      }
      if (upstream.status === 410) {
        return Response.json({
          error: "The configured NVIDIA model is no longer available. Set NVIDIA_BUILD_MODEL to a current NVIDIA Build model, then redeploy.",
        }, { status: 502 });
      }
      return Response.json({ error: `NVIDIA Build could not complete the request (HTTP ${upstream.status}).` }, { status: 502 });
    }
    if (!upstream.body) {
      console.error("NVIDIA Build returned no response stream.");
      return Response.json({ error: "NVIDIA Build returned no response stream." }, { status: 502 });
    }

    return new Response(normalizeOpenAICompatibleStream(upstream.body, "NVIDIA Build"), {
      headers: { ...streamHeaders, ...rateLimitHeaders(rateLimit.distributed, rateLimit.degraded) },
    });
  } catch (error) {
    if (request.signal.aborted) {
      return Response.json({ error: "The coding request was cancelled." }, { status: 499 });
    }
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    console.error("NVIDIA Build request failed:", error);
    return Response.json(
      { error: timedOut ? "NVIDIA Build timed out. Please try again." : "Could not connect to NVIDIA Build." },
      { status: 502 },
    );
  }
}
