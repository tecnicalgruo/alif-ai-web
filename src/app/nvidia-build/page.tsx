"use client";

import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { Children, isValidElement, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

type CodingProvider = "mistral" | "nvidia";
type Message = { role: "user" | "assistant"; content: string; provider?: CodingProvider };
type ProviderStatus = { mistral: boolean; nvidiaBuild: boolean };

function getNodeText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  return Children.toArray(node).map((child) =>
    isValidElement<{ children?: ReactNode }>(child) ? getNodeText(child.props.children) : "",
  ).join("");
}

function CopyablePre({ children }: { children?: ReactNode }) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const code = getNodeText(children);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setCopyError(false);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopyError(true);
    }
  }

  return (
    <div className="my-4 overflow-hidden rounded-xl border border-white/10 bg-[#080b10]">
      <div className="flex items-center justify-between border-b border-white/[.07] bg-white/[.03] px-3 py-2">
        <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">Code</span>
        <button type="button" onClick={() => void copyCode()} className="rounded-md px-2 py-1 text-xs text-slate-300 transition hover:bg-white/10 hover:text-white">
          {copyError ? "Copy failed" : copied ? "Copied" : "Copy code"}
        </button>
      </div>
      <pre className="max-w-full overflow-auto p-4 text-[13px] leading-6 text-cyan-100">{children}</pre>
    </div>
  );
}

const markdownComponents: Components = {
  pre: CopyablePre,
  code({ className, children, ...props }) {
    const block = Boolean(className?.startsWith("language-"));
    return <code className={block ? "whitespace-pre font-mono text-cyan-100" : "rounded bg-violet-300/10 px-1.5 py-0.5 font-mono text-amber-200"} {...props}>{children}</code>;
  },
};

function isApiError(value: unknown): value is { error: string } {
  return typeof value === "object" && value !== null && "error" in value && typeof value.error === "string";
}

export default function NvidiaBuildPage() {
  const [selectedProvider, setSelectedProvider] = useState<CodingProvider>("mistral");
  const selectedLabel = selectedProvider === "mistral" ? "Mistral AI" : "NVIDIA Build";
  const [providerStatus, setProviderStatus] = useState<ProviderStatus | null>(null);
  const [statusUnavailable, setStatusUnavailable] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/generation/status")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Could not load coding provider status.");
        if (active) {
          setProviderStatus({
            nvidiaBuild: Boolean(data.nvidiaBuild),
            mistral: Boolean(data.mistral),
          });
        }
      })
      .catch(() => {
        if (active) setStatusUnavailable(true);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = draft.trim();
    const configured = selectedProvider === "mistral"
      ? providerStatus?.mistral
      : providerStatus?.nvidiaBuild;
    if (!content || sending || !configured) return;
    const conversation = [...messages, { role: "user" as const, content }];
    setMessages(conversation);
    setDraft("");
    setError("");
    setSending(true);

    try {
      const response = await fetch(selectedProvider === "mistral" ? "/api/mistral" : "/api/nvidia-build", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: conversation }),
      });
      if (!response.ok) {
        const data: unknown = await response.json();
        throw new Error(isApiError(data) ? data.error : `${selectedLabel} request failed.`);
      }
      if (!response.body) throw new Error(`${selectedLabel} returned no response stream.`);

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let answer = "";
      let streamError = "";
      const consumeLine = (line: string) => {
        if (!line.startsWith("data:")) return;
        const data = line.slice(5).trim();
        if (!data || data === "[DONE]") return;
        let event: unknown;
        try {
          event = JSON.parse(data);
        } catch {
          streamError = `${selectedLabel} returned an unreadable response.`;
          return;
        }
        if (isApiError(event)) {
          streamError = event.error;
          return;
        }
        if (typeof event === "object" && event !== null && "text" in event && typeof event.text === "string") {
          answer += event.text;
          setMessages([...conversation, { role: "assistant", content: answer, provider: selectedProvider }]);
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? "";
        for (const line of lines) consumeLine(line);
        if (streamError) {
          await reader.cancel();
          throw new Error(streamError);
        }
      }
      buffer += decoder.decode();
      if (buffer.trim()) consumeLine(buffer);
      if (streamError) throw new Error(streamError);
      if (!answer) throw new Error(`${selectedLabel} returned an empty answer. Please try again.`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : `Could not connect to ${selectedLabel}.`);
      setMessages(conversation);
    } finally {
      setSending(false);
    }
  }

  const selectedConfigured = selectedProvider === "mistral"
    ? providerStatus?.mistral
    : providerStatus?.nvidiaBuild;
  const statusText = statusUnavailable
    ? "Could not check provider configuration."
    : providerStatus === null
      ? "Checking provider configuration…"
      : selectedConfigured
        ? `${selectedLabel} API key configured.`
        : `${selectedLabel} setup required.`;

  return (
    <main className="generation-workspace min-h-full bg-[#090a0d] px-4 py-8 text-white sm:px-7 lg:px-10">
      <div className="mx-auto max-w-5xl">
        <Link href="/" className="text-sm text-slate-400 transition hover:text-white">← Your workspace</Link>
        <div className="mt-7 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-semibold tracking-[.18em] text-lime-300">AI CODING WORKSPACE</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">AI Coding Workspace</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">Ask for code, debugging help, refactors, or explanations. Responses stream from your selected provider; code is displayed for review and is never executed here.</p>
          </div>
          <span role="status" className={`rounded-full border px-3 py-1.5 text-xs ${selectedConfigured ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-200" : statusUnavailable || providerStatus !== null ? "border-amber-400/20 bg-amber-400/10 text-amber-200" : "border-white/10 bg-white/[.04] text-slate-300"}`}>
            {statusText}
          </span>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-2" role="group" aria-label="Choose coding provider">
          <span className="mr-1 text-xs font-medium text-slate-400">Provider</span>
          <button type="button" aria-pressed={selectedProvider === "mistral"} onClick={() => setSelectedProvider("mistral")} className={`rounded-lg border px-3 py-2 text-sm transition ${selectedProvider === "mistral" ? "border-orange-300/40 bg-orange-300/10 text-orange-100" : "border-white/10 bg-white/[.03] text-slate-300 hover:bg-white/[.07]"}`}>Mistral AI</button>
          <button type="button" aria-pressed={selectedProvider === "nvidia"} onClick={() => setSelectedProvider("nvidia")} className={`rounded-lg border px-3 py-2 text-sm transition ${selectedProvider === "nvidia" ? "border-lime-300/40 bg-lime-300/10 text-lime-100" : "border-white/10 bg-white/[.03] text-slate-300 hover:bg-white/[.07]"}`}>NVIDIA Build</button>
        </div>

        {providerStatus !== null && !selectedConfigured && <p className="mt-4 rounded-xl border border-amber-300/15 bg-amber-300/[.06] p-4 text-sm leading-6 text-amber-100">Add <code>{selectedProvider === "mistral" ? "MISTRAL_API_KEY" : "NVIDIA_API_KEY"}</code> to Vercel Environment Variables, then redeploy to enable this provider.</p>}

        <section aria-label="Coding conversation" className="generation-panel mt-6 min-h-[360px] rounded-2xl border border-white/10 bg-[#10141b] p-4 sm:p-6">
          {messages.length === 0
            ? <div className="grid min-h-[320px] place-items-center text-center">
              <div className="max-w-xl">
                <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-lime-300/20 bg-lime-300/[.08] text-lime-200">
                  <svg aria-hidden="true" viewBox="0 0 32 32" fill="none" className="h-7 w-7"><path d="m11 9-7 7 7 7M21 9l7 7-7 7M19 6l-6 20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </div>
                <h2 className="mt-5 text-xl font-semibold">What are you building?</h2>
                <p className="mt-2 text-sm leading-6 text-slate-400">Describe a feature, share an error, or paste a code snippet. The assistant will help without running or changing your files.</p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {["Explain this error", "Write a TypeScript helper", "Review a code snippet"].map((suggestion) => <button key={suggestion} type="button" onClick={() => setDraft(suggestion)} className="rounded-full border border-white/10 px-3 py-2 text-xs text-slate-300 transition hover:border-lime-300/30 hover:bg-lime-300/[.06]">{suggestion}</button>)}
                </div>
              </div>
            </div>
            : <div className="space-y-6">
              {messages.map((message, index) => <article key={`${index}-${message.role}`} className={message.role === "user" ? "nvidia-user-message ml-auto max-w-[90%] rounded-2xl bg-white/[.06] px-4 py-3 text-sm leading-6 text-slate-100 sm:max-w-[80%]" : "max-w-full text-sm leading-7 text-slate-200"}>
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">{message.role === "user" ? "You" : message.provider === "mistral" ? "Mistral AI" : message.provider === "nvidia" ? "NVIDIA Build" : selectedLabel}</p>
                {message.role === "user"
                  ? <p className="whitespace-pre-wrap break-words">{message.content}</p>
                  : <div className="nvidia-build-markdown"><ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>{message.content || (sending ? "Thinking…" : "")}</ReactMarkdown></div>}
              </article>)}
              <div ref={bottomRef} />
            </div>}
        </section>

        {error && <p role="alert" className="mt-4 rounded-lg border border-red-400/20 bg-red-400/[.06] p-3 text-sm text-red-200">{error}</p>}

        <form onSubmit={sendMessage} className="generation-panel mt-4 rounded-2xl border border-white/10 bg-[#10141b] p-3 sm:p-4">
          <label htmlFor="nvidia-code-prompt" className="sr-only">Message {selectedLabel}</label>
          <textarea
            id="nvidia-code-prompt"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={12000}
            rows={3}
            placeholder="Describe what you want to code or paste an error to debug…"
            className="generation-textarea w-full resize-y bg-transparent p-2 text-sm leading-6 text-white outline-none placeholder:text-slate-600"
          />
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[.07] pt-3">
            <span className="text-xs text-slate-500">{draft.length}/12000 · 12 requests per minute</span>
            <button type="submit" disabled={!draft.trim() || sending || !selectedConfigured} className="rounded-xl bg-lime-300 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-lime-200 disabled:cursor-not-allowed disabled:opacity-45">
              {sending ? "Generating…" : `Send to ${selectedLabel}`}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
