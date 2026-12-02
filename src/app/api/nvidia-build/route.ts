import { z } from "zod";
import {
  consumeDistributedRateLimit,
  rateLimitHeaders,
  rateLimitResponse,
  rateLimitUnavailableResponse,
} from "@/lib/security/rate-limit";
import { nvidiaBuildRequestSchema } from "@/lib/validation";

const defaultModel = "nvidia/nemotron-3-ultra-550b-a55b";
const providerChunkSchema = z.object({
  choices: z.array(z.object({
    delta: z.object({
      content: z.union([
        z.string(),
        z.array(z.object({ text: z.string().optional() })),
        z.null(),
      ]).optional(),
    }).optional(),
  })).optional(),
  error: z.union([z.string(), z.object({ message: z.string().optional() })]).optional(),
});

const streamHeaders = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  "X-Accel-Buffering": "no",
};

function createTextStream(body: ReadableStream<Uint8Array>) {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";
  let failed = false;

  function emitLine(line: string, controller: TransformStreamDefaultController<Uint8Array>) {
    if (failed || !line.startsWith("data:")) return;
    const data = line.slice(5).trim();
    if (!data || data === "[DONE]") return;

    let json: unknown;
    try {
      json = JSON.parse(data);
    } catch {
      failed = true;
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: "NVIDIA Build returned an unreadable response." })}\n\n`));
      return;
    }

    const parsed = providerChunkSchema.safeParse(json);
    if (!parsed.success) {
      failed = true;
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: "NVIDIA Build returned an unexpected response." })}\n\n`));
      return;
    }

    if (parsed.data.error) {
      failed = true;
      const message = typeof parsed.data.error === "string" ? parsed.data.error : parsed.data.error.message;
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: message || "NVIDIA Build returned an error." })}\n\n`));
      return;
    }

    const content = parsed.data.choices?.[0]?.delta?.content;
    const text = typeof content === "string"
      ? content
      : Array.isArray(content) ? content.map((part) => part.text ?? "").join("") : "";
    if (text) controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text })}\n\n`));
  }

  const transform = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      buffer += decoder.decode(chunk, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      for (const line of lines) emitLine(line, controller);
    },
    flush(controller) {
      buffer += decoder.decode();
      if (buffer.trim()) emitLine(buffer, controller);
    },
  });

  return body.pipeThrough(transform);
}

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

  const parsed = nvidiaBuildRequestSchema.safeParse(body);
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

    return new Response(createTextStream(upstream.body), {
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
