import {
  consumeDistributedRateLimit,
  rateLimitHeaders,
  rateLimitResponse,
  rateLimitUnavailableResponse,
} from "@/lib/security/rate-limit";
import { normalizeOpenAICompatibleStream } from "@/lib/ai/provider-stream";
import { codingAssistantRequestSchema } from "@/lib/validation";

const defaultModel = "nvidia/nemotron-3-ultra-550b-a55b:free";

const streamHeaders = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  "X-Accel-Buffering": "no",
};

export async function POST(request: Request) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "NVIDIA coding via OpenRouter is not configured. Add OPENROUTER_API_KEY to the server environment." }, { status: 503 });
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

  const model = process.env.OPENROUTER_CODING_MODEL || defaultModel;

  try {
    const upstream = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "text/event-stream",
        "HTTP-Referer": process.env.APP_URL ?? "https://alif-ai-web.vercel.app",
        "X-Title": "ALIF AI",
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content: "You are ALIF AI, a careful coding assistant. Help users design, write, debug, and explain software. Reply in the user's language. Put code in correctly labeled Markdown fences. Never claim you ran code or tests, and never execute code.",
          },
          ...parsed.data.messages,
        ],
        stream: true,
        max_tokens: 4096,
      }),
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(50_000)]),
    });

    if (!upstream.ok) {
      const detail = (await upstream.text()).slice(0, 500);
      console.error(`OpenRouter coding request failed (${upstream.status}): ${detail}`);
      if (upstream.status === 401) {
        return Response.json({
          error: "OpenRouter rejected OPENROUTER_API_KEY. Check the key and its account status in OpenRouter.",
        }, { status: 502 });
      }
      if (upstream.status === 403) {
        return Response.json({
          error: "OpenRouter denied this coding request. Check model access and account limits.",
        }, { status: 502 });
      }
      if (upstream.status === 404) {
        return Response.json({
          error: `OpenRouter cannot find or route "${model}". The free model may no longer be available; set OPENROUTER_CODING_MODEL to a currently free model. The default is ${defaultModel}.`,
        }, { status: 502 });
      }
      if (upstream.status === 429 || upstream.status === 402) {
        return Response.json({ error: `OpenRouter free model limit or credits reached (HTTP ${upstream.status}). Try again later or choose another model.` }, { status: upstream.status });
      }
      return Response.json({ error: `OpenRouter could not complete the coding request (HTTP ${upstream.status}).` }, { status: 502 });
    }
    if (!upstream.body) {
      console.error("OpenRouter returned no response stream for coding.");
      return Response.json({ error: "OpenRouter returned no response stream." }, { status: 502 });
    }

    return new Response(normalizeOpenAICompatibleStream(upstream.body, "OpenRouter"), {
      headers: { ...streamHeaders, ...rateLimitHeaders(rateLimit.distributed, rateLimit.degraded) },
    });
  } catch (error) {
    if (request.signal.aborted) {
      return Response.json({ error: "The coding request was cancelled." }, { status: 499 });
    }
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    console.error("OpenRouter coding request failed:", error);
    return Response.json(
      { error: timedOut ? "OpenRouter coding request timed out. Please try again." : "Could not connect to OpenRouter." },
      { status: 502 },
    );
  }
}
