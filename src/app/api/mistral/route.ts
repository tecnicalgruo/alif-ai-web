import {
  consumeDistributedRateLimit,
  rateLimitHeaders,
  rateLimitResponse,
  rateLimitUnavailableResponse,
} from "@/lib/security/rate-limit";
import { normalizeOpenAICompatibleStream } from "@/lib/ai/provider-stream";
import { codingAssistantRequestSchema } from "@/lib/validation";

const defaultModel = "mistral-large-latest";

const streamHeaders = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  "X-Accel-Buffering": "no",
};

export async function POST(request: Request) {
  const apiKey = process.env.MISTRAL_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "Mistral AI is not configured. Add MISTRAL_API_KEY to the server environment." }, { status: 503 });
  }

  const rateLimit = await consumeDistributedRateLimit(request, "mistral-coding", 12, 60_000);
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
    const upstream = await fetch("https://api.mistral.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify({
        model: process.env.MISTRAL_MODEL || defaultModel,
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
      console.error(`Mistral request failed (${upstream.status}): ${detail}`);
      if (upstream.status === 401) {
        return Response.json({
          error: "Mistral returned HTTP 401 (unauthorized). The API key used by this deployment was not accepted. Verify MISTRAL_API_KEY in the active Vercel environment and redeploy.",
        }, { status: 502 });
      }
      if (upstream.status === 403) {
        return Response.json({
          error: "Mistral returned HTTP 403 (forbidden). Check API access, account status, and whether the selected model is available to this key.",
        }, { status: 502 });
      }
      if (upstream.status === 410) {
        return Response.json({
          error: "The configured Mistral model is no longer available. Set MISTRAL_MODEL to a current Mistral model, then redeploy.",
        }, { status: 502 });
      }
      if (upstream.status === 429) {
        return Response.json({ error: "Mistral rate limit or usage quota reached. Please try again later." }, { status: 429 });
      }
      return Response.json({ error: `Mistral could not complete the request (HTTP ${upstream.status}).` }, { status: 502 });
    }
    if (!upstream.body) {
      console.error("Mistral returned no response stream.");
      return Response.json({ error: "Mistral returned no response stream." }, { status: 502 });
    }

    return new Response(normalizeOpenAICompatibleStream(upstream.body, "Mistral"), {
      headers: { ...streamHeaders, ...rateLimitHeaders(rateLimit.distributed, rateLimit.degraded) },
    });
  } catch (error) {
    if (request.signal.aborted) {
      return Response.json({ error: "The coding request was cancelled." }, { status: 499 });
    }
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    console.error("Mistral request failed:", error);
    return Response.json(
      { error: timedOut ? "Mistral timed out. Please try again." : "Could not connect to Mistral." },
      { status: 502 },
    );
  }
}
