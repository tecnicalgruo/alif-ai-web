import type { ProviderId } from "./model-router";

type StreamEvent = { error?: string; text?: string } | null;

function parseOpenAICompatiblePayload(json: unknown): StreamEvent {
  if (!json || typeof json !== "object") return null;

  const payload = json as {
    error?: { message?: string } | string;
    choices?: Array<{ delta?: { content?: string | Array<{ text?: string }> } }>;
  };

  if (payload.error) {
    const message = typeof payload.error === "string" ? payload.error : payload.error.message;
    return { error: message || "The provider returned an error." };
  }

  const content = payload.choices?.[0]?.delta?.content;
  const text = typeof content === "string"
    ? content
    : content?.map((part) => part.text ?? "").join("");
  return text ? { text } : null;
}

export function parseOpenAICompatibleEvent(data: string): StreamEvent {
  if (!data || data === "[DONE]") return null;
  return parseOpenAICompatiblePayload(JSON.parse(data));
}

export function parseProviderEvent(provider: ProviderId, data: string) {
  if (!data || data === "[DONE]") return null;

  const json: unknown = JSON.parse(data);
  if (!json || typeof json !== "object") return null;

  if (provider !== "gemini") return parseOpenAICompatiblePayload(json);

  const payload = json as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("");
  return text ? { text } : null;
}

export function normalizeOpenAICompatibleStream(body: ReadableStream<Uint8Array>, providerName: string) {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";
  let failed = false;

  function emitLine(line: string, controller: TransformStreamDefaultController<Uint8Array>) {
    if (failed || !line.startsWith("data:")) return;
    const data = line.slice(5).trim();
    if (!data || data === "[DONE]") return;

    let event: StreamEvent;
    try {
      event = parseOpenAICompatibleEvent(data);
    } catch {
      failed = true;
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: `${providerName} returned an unreadable response.` })}\n\n`));
      return;
    }

    if (event?.error) {
      failed = true;
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: event.error })}\n\n`));
    } else if (event?.text) {
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text: event.text })}\n\n`));
    }
  }

  return body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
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
  }));
}
