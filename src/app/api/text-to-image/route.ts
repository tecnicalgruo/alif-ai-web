import { z } from "zod";
import {
  consumeDistributedRateLimit,
  rateLimitHeaders,
  rateLimitResponse,
  rateLimitUnavailableResponse,
} from "@/lib/security/rate-limit";
import { textToImageRequestSchema } from "@/lib/validation";

const cloudflareImageResponseSchema = z.object({
  result: z.object({ image: z.string().min(1) }).optional(),
  image: z.string().min(1).optional(),
});

function decodeImagePayload(payload: unknown): ArrayBuffer | null {
  const parsed = cloudflareImageResponseSchema.safeParse(payload);
  const encoded = parsed.success ? parsed.data.result?.image ?? parsed.data.image : undefined;
  if (!encoded) return null;
  const base64 = encoded.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return null;
  const bytes = Buffer.from(base64, "base64");
  if (bytes.length === 0 || bytes.length > 20 * 1024 * 1024) return null;
  const image = new ArrayBuffer(bytes.length);
  new Uint8Array(image).set(bytes);
  return image;
}

export async function POST(request: Request) {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !apiToken) {
    return Response.json({ error: "Text-to-image is not configured. Add the Cloudflare Workers AI environment variables." }, { status: 503 });
  }

  const rateLimit = await consumeDistributedRateLimit(request, "text-to-image", 3, 60_000);
  if (rateLimit.unavailable) return rateLimitUnavailableResponse();
  if (!rateLimit.allowed) return rateLimitResponse(rateLimit.retryAfterSeconds);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON request." }, { status: 400 });
  }

  const parsed = textToImageRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Enter an image prompt of 1–2048 characters." }, { status: 400 });
  }

  try {
    const upstream = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prompt: parsed.data.prompt }),
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(50_000)]),
      },
    );

    if (!upstream.ok) {
      const detail = (await upstream.text()).slice(0, 500);
      console.error(`Cloudflare Workers AI image generation failed (${upstream.status}): ${detail}`);
      return Response.json({ error: `Cloudflare Workers AI could not generate the image (HTTP ${upstream.status}).` }, { status: 502 });
    }

    const contentType = upstream.headers.get("content-type") ?? "";
    const headers = {
      ...rateLimitHeaders(rateLimit.distributed, rateLimit.degraded),
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    };

    if (contentType.includes("application/json")) {
      const image = decodeImagePayload(await upstream.json());
      if (!image) {
        console.error("Cloudflare Workers AI returned an invalid image payload.");
        return Response.json({ error: "Cloudflare Workers AI returned an invalid image." }, { status: 502 });
      }
      return new Response(image, { headers: { ...headers, "Content-Type": "image/jpeg" } });
    }

    if (!contentType.startsWith("image/") || !upstream.body) {
      console.error(`Cloudflare Workers AI returned an unsupported image response (${contentType || "unknown content type"}).`);
      return Response.json({ error: "Cloudflare Workers AI returned an unsupported image response." }, { status: 502 });
    }

    return new Response(upstream.body, {
      headers: { ...headers, "Content-Type": contentType },
    });
  } catch (error) {
    if (request.signal.aborted) {
      return Response.json({ error: "Image generation was cancelled." }, { status: 499 });
    }
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    console.error("Cloudflare Workers AI image generation request failed:", error);
    return Response.json(
      { error: timedOut ? "Image generation timed out. Please try again." : "Could not connect to Cloudflare Workers AI." },
      { status: 502 },
    );
  }
}
