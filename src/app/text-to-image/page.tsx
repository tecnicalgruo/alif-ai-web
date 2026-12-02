"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState, type FormEvent } from "react";

type ServiceStatus = "checking" | "ready" | "setup-required" | "unavailable";

export default function TextToImagePage() {
  const [status, setStatus] = useState<ServiceStatus>("checking");
  const [prompt, setPrompt] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [error, setError] = useState("");
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/generation/status")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Could not load Cloudflare status.");
        if (active) setStatus(data.textToImage ? "ready" : "setup-required");
      })
      .catch(() => {
        if (active) setStatus("unavailable");
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [imageUrl]);

  async function generateImage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = prompt.trim();
    if (!text || generating || status !== "ready") return;
    setGenerating(true);
    setError("");

    try {
      const response = await fetch("/api/text-to-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: text }),
      });
      if (!response.ok) {
        const data: unknown = await response.json();
        const message = typeof data === "object" && data !== null && "error" in data && typeof data.error === "string"
          ? data.error
          : "Image generation failed.";
        throw new Error(message);
      }

      const image = await response.blob();
      if (!image.type.startsWith("image/")) throw new Error("Cloudflare returned an unsupported image format.");
      setImageUrl(URL.createObjectURL(image));
    } catch (generationError) {
      setError(generationError instanceof Error ? generationError.message : "Could not generate an image.");
    } finally {
      setGenerating(false);
    }
  }

  const statusText = {
    checking: "Checking Cloudflare configuration…",
    ready: "Cloudflare Workers AI is connected.",
    "setup-required": "Cloudflare Workers AI setup required.",
    unavailable: "Could not check the Cloudflare configuration.",
  }[status];

  return (
    <main className="generation-workspace min-h-full bg-[#090a0d] px-4 py-8 text-white sm:px-7 lg:px-10">
      <div className="mx-auto max-w-4xl">
        <Link href="/" className="text-sm text-slate-400 transition hover:text-white">← Your workspace</Link>
        <div className="mt-7 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-semibold tracking-[.18em] text-cyan-300">CLOUDFLARE WORKERS AI</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Text to Image</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">Describe a scene and generate an image with FLUX.1 Schnell. Your prompt is sent to Cloudflare Workers AI; the image stays in this browser session.</p>
          </div>
          <span role="status" className={`rounded-full border px-3 py-1.5 text-xs ${status === "ready" ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-200" : status === "setup-required" || status === "unavailable" ? "border-amber-400/20 bg-amber-400/10 text-amber-200" : "border-white/10 bg-white/[.04] text-slate-300"}`}>
            {statusText}
          </span>
        </div>

        <form onSubmit={generateImage} className="generation-panel mt-8 rounded-2xl border border-white/10 bg-[#10141b] p-4 shadow-xl shadow-black/20 sm:p-6">
          <label htmlFor="image-prompt" className="text-sm font-medium text-slate-200">Image prompt</label>
          <textarea
            id="image-prompt"
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            maxLength={2048}
            rows={4}
            placeholder="A quiet cabin beside a mountain lake at sunrise, soft watercolor illustration…"
            className="generation-textarea mt-3 w-full resize-y rounded-xl border border-white/10 bg-[#090c11] p-4 text-sm leading-6 text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-300/50"
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">{prompt.length}/2048 characters · 3 generations per minute</span>
            <button type="submit" disabled={!prompt.trim() || generating || status !== "ready"} className="rounded-xl bg-cyan-300 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:opacity-45">
              {generating ? "Generating image…" : "Generate image"}
            </button>
          </div>
          {status === "setup-required" && <p className="mt-4 rounded-lg border border-amber-300/15 bg-amber-300/[.06] p-3 text-xs leading-5 text-amber-100">Add <code>CLOUDFLARE_ACCOUNT_ID</code> and <code>CLOUDFLARE_API_TOKEN</code> to Vercel Environment Variables, then redeploy.</p>}
          {error && <p role="alert" className="mt-4 rounded-lg border border-red-400/20 bg-red-400/[.06] p-3 text-sm text-red-200">{error}</p>}
        </form>

        {imageUrl && <section aria-label="Generated image" className="generation-panel mt-6 overflow-hidden rounded-2xl border border-white/10 bg-[#10141b]">
          <Image src={imageUrl} alt={`Generated image: ${prompt}`} width={1024} height={1024} unoptimized className="mx-auto max-h-[75vh] w-full object-contain" />
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[.07] px-4 py-3">
            <p className="max-w-2xl text-xs text-slate-400">{prompt}</p>
            <a href={imageUrl} download="alif-ai-generated-image.jpg" className="rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/[.06]">Download image</a>
          </div>
        </section>}
      </div>
    </main>
  );
}
