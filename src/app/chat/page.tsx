"use client";

import { Children, isValidElement, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  getActiveConversationId,
  readLocalConversations,
  saveLocalConversation,
  setActiveConversationId,
  writeLocalConversations,
  type ChatMessage,
  type ConversationRecord,
} from "@/lib/chat-storage";
import {
  defaultAccountPreferences,
  readLocalAccountPreferences,
  saveLocalAccountPreferences,
} from "@/lib/account-preferences";

type ProviderStatus = { id: string; name: string; model: string; configured: boolean };
type ProviderId = "gemini" | "grok" | "openrouter";
type SessionStatus = { authenticated: boolean; databaseConfigured: boolean };
type ChatAttachment = { name: string; text: string; fileId?: string };
type IconName = "menu" | "plus" | "home" | "chat" | "history" | "agent" | "plugins" | "settings" | "paperclip" | "mic" | "send" | "stop" | "sparkles" | "code" | "lightbulb" | "globe" | "close" | "chevron";

function isProviderId(value: string | null): value is ProviderId {
  return value === "gemini" || value === "grok" || value === "openrouter";
}

const starterPrompts = [
  { icon: "lightbulb" as const, title: "Explain a tricky idea", prompt: "Explain a complex idea in simple terms with an example." },
  { icon: "code" as const, title: "Help me write code", prompt: "Help me write a clean, well-structured function for " },
  { icon: "sparkles" as const, title: "Brainstorm something new", prompt: "Help me brainstorm creative ideas for " },
  { icon: "globe" as const, title: "Explore a topic", prompt: "Give me a balanced overview of " },
];

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  const paths: Record<IconName, ReactNode> = {
    menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
    chat: <><path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8.7 8.7 0 0 1-3.5-.7L4 20l1.2-3.5A7.2 7.2 0 0 1 4 12c0-4.1 3.6-7.5 8-7.5s8 3.1 8 7Z" /></>,
    history: <><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8" /><path d="M3 3v5h5M12 7v5l3 2" /></>,
    agent: <><path d="M12 3 4.5 7v5c0 4.2 3.2 7.5 7.5 9 4.3-1.5 7.5-4.8 7.5-9V7L12 3Z" /><path d="m9 12 2 2 4-4" /></>,
    plugins: <><path d="M8 3v4M16 3v4M4 9h16M5 5h14a1 1 0 0 1 1 1v13H4V6a1 1 0 0 1 1-1Z" /><path d="M9 13h6" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.1 1.9-1.8 3.1-2.2-.5a8 8 0 0 1-1.7 1L14.5 23h-5l-.4-2.4a8 8 0 0 1-1.7-1l-2.2.5-1.8-3.1 1.1-1.9A8 8 0 0 1 4.4 13l-2-1v-3l2-1a8 8 0 0 1 .1-1.1l-1.1-1.9 1.8-3.1 2.2.5a8 8 0 0 1 1.7-1L9.5 0h5l.4 2.4a8 8 0 0 1 1.7 1l2.2-.5 1.8 3.1-1.1 1.9a8 8 0 0 1 .1 1.1l2 1v3l-2 1a8 8 0 0 1-.2 1Z" transform="translate(1 1) scale(.9)" /></>,
    paperclip: <><path d="m8 12.5 6.8-6.8a3.5 3.5 0 0 1 5 5l-8.5 8.5a5 5 0 0 1-7.1-7.1l8.4-8.4" /></>,
    mic: <><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" /></>,
    send: <><path d="m21 3-7.5 18-3.8-7.7L2 9.5 21 3Z" /><path d="M9.7 13.3 14 9" /></>,
    stop: <><rect x="5" y="5" width="14" height="14" rx="3" /></>,
    sparkles: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" /><path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14ZM5 3l.7 1.8L7.5 5.5l-1.8.7L5 8l-.7-1.8-1.8-.7 1.8-.7L5 3Z" /></>,
    code: <><path d="m8 8-4 4 4 4M16 8l4 4-4 4M14 5l-4 14" /></>,
    lightbulb: <><path d="M9 18h6M10 22h4M8 14a6 6 0 1 1 8 0c-.8.7-1 1.2-1 2H9c0-.8-.2-1.3-1-2Z" /></>,
    globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    chevron: <><path d="m9 18 6-6-6-6" /></>,
  };
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" {...common}>{paths[name]}</svg>;
}

function getPlainText(children: ReactNode): string {
  if (typeof children === "string" || typeof children === "number" || typeof children === "bigint") {
    return String(children);
  }
  return Children.toArray(children).map((child) => {
    if (typeof child === "string" || typeof child === "number" || typeof child === "bigint") return String(child);
    return isValidElement<{ children?: ReactNode }>(child) ? getPlainText(child.props.children) : "";
  }).join("");
}

function createSafeHtmlPreview(source: string): string {
  const policy = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'none\'; connect-src \'none\'; img-src data: blob:; style-src \'unsafe-inline\'; font-src data:; media-src data: blob:; frame-src \'none\'; object-src \'none\'; base-uri \'none\'; form-action \'none\'">';
  const head = /<head(?:\s[^>]*)?>/i;
  if (head.test(source)) return source.replace(head, (openingHead) => `${openingHead}${policy}`);
  return `<!doctype html><html><head><meta charset="utf-8">${policy}</head><body>${source}</body></html>`;
}

function ProviderBackdrop({ provider }: { provider: ProviderId }) {
  const glowId = `provider-glow-${provider}`;

  return (
    <div aria-hidden="true" className={`chat-provider-art chat-provider-art-${provider}`}>
      <svg viewBox="0 0 640 440" className="chat-provider-scene">
        <defs>
          <radialGradient id={glowId}>
            <stop offset="0" stopColor="currentColor" stopOpacity=".75" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="430" cy="210" r="205" fill={`url(#${glowId})`} />
        {provider === "gemini" && <>
          <ellipse cx="432" cy="212" rx="165" ry="64" transform="rotate(-25 432 212)" />
          <ellipse cx="432" cy="212" rx="118" ry="47" transform="rotate(32 432 212)" />
          <path d="M434 94c14 51 31 68 82 88-51 20-68 37-82 88-14-51-31-68-82-88 51-20 68-37 82-88Z" fill="currentColor" />
        </>}
        {provider === "grok" && <>
          <circle cx="432" cy="208" r="89" />
          <ellipse cx="432" cy="208" rx="164" ry="47" transform="rotate(-23 432 208)" />
          <path d="M357 237c43-63 110-71 151-51M360 249c45 13 103 3 143-35" />
        </>}
        {provider === "openrouter" && <>
          <path d="m334 119 98 57 99-69M334 119l43 135 154-78M377 254l154 62M432 176l99 140M531 107v209" />
          <circle cx="334" cy="119" r="10" fill="currentColor" /><circle cx="432" cy="176" r="13" fill="currentColor" />
          <circle cx="531" cy="107" r="8" fill="currentColor" /><circle cx="377" cy="254" r="9" fill="currentColor" />
          <circle cx="531" cy="316" r="11" fill="currentColor" />
        </>}
      </svg>
      <svg viewBox="0 0 32 32" className="chat-provider-watermark">
        {provider === "gemini" && <path d="M16 3.5c1.7 6.1 4.1 8.5 12.5 12.5C20.1 20 17.7 22.4 16 28.5 14.3 22.4 11.9 20 3.5 16 11.9 12 14.3 9.6 16 3.5Z" fill="currentColor" />}
        {provider === "grok" && <path d="m7 7 18 18M25 7 7 25M21.5 7H25v3.5M7 21.5V25h3.5M10.5 7H7v3.5M25 21.5V25h-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
        {provider === "openrouter" && <><circle cx="10" cy="10" r="4" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="22" cy="22" r="4" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M13 13c4.5 0 6 1.5 6 6M19 13h5v-5M13 19H8v5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></>}
      </svg>
    </div>
  );
}

export default function ChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [provider, setProvider] = useState<ProviderId>("openrouter");
  const [language, setLanguage] = useState(defaultAccountPreferences.language);
  const [autoRead, setAutoRead] = useState(defaultAccountPreferences.autoRead);
  const [attachment, setAttachment] = useState<ChatAttachment | null>(null);
  const [providers, setProviders] = useState<ProviderStatus[]>([]);
  const [session, setSession] = useState<SessionStatus>({ authenticated: false, databaseConfigured: false });
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [previewedHtml, setPreviewedHtml] = useState<string | null>(null);
  const providerSelectionRef = useRef<ProviderId | null>(null);
  const requestedProviderRef = useRef<ProviderId | null>(null);
  const querySyncStartedRef = useRef(false);
  const controller = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const conversationId = useRef<string | null>(null);
  const changeProvider = useCallback(async (value: string, fromQuery = false) => {
    if (!isProviderId(value)) return;
    providerSelectionRef.current = value;
    if (!fromQuery) {
      requestedProviderRef.current = null;
      const query = new URLSearchParams(window.location.search);
      query.set("provider", value);
      window.history.replaceState(null, "", `${window.location.pathname}?${query.toString()}`);
    }
    const updated = {
      ...readLocalAccountPreferences(),
      preferredProvider: value,
    };
    setProvider(value);
    saveLocalAccountPreferences(updated);
    if (session.authenticated && session.databaseConfigured) {
      try {
        const response = await fetch("/api/preferences", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(updated),
        });
        if (!response.ok) {
          const data = await response.json();
          setNotice(data.error ?? "Could not sync provider preference.");
        }
      } catch {
        setNotice("Provider preference saved locally; account sync failed.");
      }
    }
  }, [session.authenticated, session.databaseConfigured]);
  const markdownComponents = {
    pre: ({ children }: { children?: ReactNode }) => {
      const codeElement = Children.toArray(children).find(isValidElement);
      const codeProps = isValidElement<{ className?: string; children?: ReactNode }>(codeElement)
        ? codeElement.props
        : undefined;
      const language = codeProps?.className?.match(/language-([\w+#.-]+)/)?.[1] ?? "code";
      const codeText = getPlainText(codeProps?.children ?? children).replace(/\n$/, "");
      const isHtml = ["html", "htm", "xhtml"].includes(language.toLowerCase());
      const isPreviewing = isHtml && previewedHtml === codeText;

      return (
        <div className="my-4 min-w-0 overflow-hidden rounded-xl border border-cyan-300/20 bg-[#081725] shadow-lg shadow-black/20">
          <div className="flex items-center justify-between gap-3 border-b border-cyan-200/10 bg-[#10263a] px-3 py-2">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-200">{language}</span>
            <div className="flex items-center gap-1">
              {isHtml && <button type="button" aria-pressed={isPreviewing} onClick={() => setPreviewedHtml(isPreviewing ? null : codeText)} className="rounded-md px-2 py-1 text-xs text-slate-300 hover:bg-white/10 hover:text-white">{isPreviewing ? "Show code" : "Preview"}</button>}
              <button type="button" onClick={() => void copyMessage(codeText)} className="rounded-md px-2 py-1 text-xs text-slate-300 hover:bg-white/10 hover:text-white">Copy code</button>
            </div>
          </div>
          {isPreviewing
            ? <iframe title="HTML code preview; scripts and external requests are disabled" sandbox="" srcDoc={createSafeHtmlPreview(codeText)} className="h-72 w-full bg-white" />
            : <pre tabIndex={0} aria-label={`${language} code; scroll to view all code`} className="chat-code-scroll max-w-full p-4 text-[13px] leading-6 text-cyan-100">{children}</pre>}
        </div>
      );
    },
    code: ({ className, children, ...props }: { className?: string; children?: ReactNode } & React.HTMLAttributes<HTMLElement>) => {
      const isCodeBlock = Boolean(className?.startsWith("language-"));
      return (
        <code
          className={isCodeBlock
            ? "whitespace-pre font-mono text-cyan-100"
            : "rounded bg-violet-300/10 px-1.5 py-0.5 font-mono text-amber-200"}
          {...props}
        >
          {children}
        </code>
      );
    },
  };

  useEffect(() => {
    let active = true;
    const requestedProvider = new URLSearchParams(window.location.search).get("provider");
    if (isProviderId(requestedProvider)) {
      providerSelectionRef.current = requestedProvider;
      requestedProviderRef.current = requestedProvider;
    }
    Promise.resolve().then(() => {
      if (!active) return;
      const localPreferences = readLocalAccountPreferences();
      setProvider(providerSelectionRef.current ?? localPreferences.preferredProvider);
      setLanguage(localPreferences.language);
      setAutoRead(localPreferences.autoRead);
    });
    Promise.resolve().then(() => {
      try {
        const conversations = readLocalConversations();
        const currentId = getActiveConversationId();
        const current = conversations.find((item) => item.id === currentId) ?? conversations[0];
        if (current && active) {
          conversationId.current = current.id;
          setMessages(current.messages);
        }
      } catch (error) {
        if (active) setNotice(error instanceof Error ? error.message : "Could not read local chat history.");
      }
    });
    Promise.all([
      fetch("/api/status").then((response) => response.json()),
      fetch("/api/session").then((response) => response.json()),
    ]).then(([providerStatus, sessionStatus]) => {
      if (!active) return;
      setProviders(providerStatus.providers ?? []);
      setSession({
        authenticated: Boolean(sessionStatus.authenticated),
        databaseConfigured: Boolean(sessionStatus.databaseConfigured),
      });
    }).catch(() => {
      if (active) setNotice("Could not load account or model status.");
    });
    fetch("/api/preferences").then((response) => {
      if (!response.ok) throw new Error("Could not load account preferences.");
      return response.json();
    }).then((preferenceStatus) => {
      if (!active) return;
      if (preferenceStatus.synced) {
        const preferences = {
          ...preferenceStatus.preferences,
          preferredProvider: providerSelectionRef.current ?? preferenceStatus.preferences.preferredProvider,
        };
        setProvider(preferences.preferredProvider);
        setLanguage(preferenceStatus.preferences.language);
        setAutoRead(preferenceStatus.preferences.autoRead);
        saveLocalAccountPreferences(preferences);
      }
    }).catch(() => {
      if (active) setNotice("Using browser-saved preferences; account preferences could not be loaded.");
    });

    return () => { active = false; };
  }, []);

  useEffect(() => {
    const requestedProvider = requestedProviderRef.current;
    if (!requestedProvider || querySyncStartedRef.current || !session.authenticated || !session.databaseConfigured) return;
    querySyncStartedRef.current = true;
    void changeProvider(requestedProvider, true);
  }, [changeProvider, provider, session.authenticated, session.databaseConfigured]);

  useEffect(() => {
    const endElement = endRef.current;
    if (endElement) {
      endElement.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      });
    }
  }, [messages, loading]);

  async function persistConversation(updatedMessages: ChatMessage[]) {
    const userMessage = updatedMessages.find((message) => message.role === "user");
    const record: ConversationRecord = {
      id: conversationId.current ?? crypto.randomUUID(),
      title: (userMessage?.content ?? "New conversation").slice(0, 60),
      messages: updatedMessages,
      updatedAt: new Date().toISOString(),
    };
    conversationId.current = record.id;
    try {
      saveLocalConversation(record);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save chat in this browser.");
      return;
    }

    if (!session.authenticated || !session.databaseConfigured) {
      setNotice("Saved in this browser. Sign in and configure PostgreSQL for synced history.");
      return;
    }

    try {
      const response = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: record.id, title: record.title, messages: updatedMessages }),
      });
      if (!response.ok) {
        setNotice("Saved in this browser; cloud sync failed.");
        return;
      }
      const result = await response.json();
      const savedId = result.conversation?.id as string | undefined;
      if (savedId && savedId !== record.id) {
        const syncedRecord = { ...record, id: savedId };
        conversationId.current = savedId;
        const existing = readLocalConversations();
        writeLocalConversations(existing.filter((item) => item.id !== record.id));
        saveLocalConversation(syncedRecord);
      }
      setNotice("Conversation saved to your account.");
    } catch {
      setNotice("Saved in this browser; cloud sync is unavailable.");
    }
  }

  async function send() {
    const typedText = input.trim();
    const currentAttachment = attachment;
    const text = currentAttachment
      ? `${typedText || "Please analyze this document."}\n\n[Attached document: ${currentAttachment.name}]\n${currentAttachment.text}`
      : typedText;
    if (!text || loading) return;
    const next: ChatMessage[] = [...messages, { role: "user", content: text }];
    setMessages([...next, { role: "assistant", content: "" }]);
    setInput("");
    setAttachment(null);
    setLoading(true);
    setNotice("");
    controller.current = new AbortController();
    let assistantText = "";
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next, provider, language }),
        signal: controller.current.signal,
      });
      if (!response.ok) throw new Error(`Chat request failed (${response.status}).`);
      if (!response.body) throw new Error("The server returned no response stream.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let pendingText = "";
      let frame = 0;
      const flushText = () => {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        pendingText = "";
        setMessages((current) => {
          const copy = [...current];
          copy[copy.length - 1] = { role: "assistant", content: assistantText };
          return copy;
        });
      };
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const event = JSON.parse(line.slice(5).trim()) as { text?: string; error?: string; notice?: string };
          if (event.error) throw new Error(event.error);
          if (event.notice) setNotice(event.notice);
          if (event.text) {
            assistantText += event.text;
            pendingText += event.text;
            if (!frame) frame = requestAnimationFrame(flushText);
          }
        }
      }
      if (buffer.startsWith("data:")) {
        const event = JSON.parse(buffer.slice(5).trim()) as { text?: string; error?: string; notice?: string };
        if (event.error) throw new Error(event.error);
        if (event.notice) setNotice(event.notice);
        if (event.text) assistantText += event.text;
      }
      if (pendingText || assistantText) flushText();
      if (assistantText) {
        await persistConversation([...next, { role: "assistant", content: assistantText }]);
        if (currentAttachment?.fileId && session.authenticated && session.databaseConfigured && conversationId.current) {
          try {
            const linkResponse = await fetch("/api/files", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ fileId: currentAttachment.fileId, conversationId: conversationId.current }),
            });
            if (!linkResponse.ok) setNotice("Chat saved, but the document could not be linked to it.");
          } catch {
            setNotice("Chat saved, but document linking is unavailable.");
          }
        }
        if (autoRead && "speechSynthesis" in window) {
          window.speechSynthesis.cancel();
          const speech = new SpeechSynthesisUtterance(assistantText);
          speech.lang = language === "bn" ? "bn-BD" : "en-US";
          window.speechSynthesis.speak(speech);
        }
      }
    } catch (error) {
      if ((error as Error).name !== "AbortError") {
        const message = error instanceof Error ? error.message : "Chat request failed.";
        setMessages((current) => [...current.slice(0, -1), { role: "assistant", content: `Error: ${message}` }]);
        setNotice(message);
      }
    } finally {
      setLoading(false);
    }
  }

  async function copyMessage(content: string) {
    try {
      await navigator.clipboard.writeText(content);
    } catch {
      const textArea = document.createElement("textarea");
      textArea.value = content;
      textArea.readOnly = true;
      textArea.style.position = "fixed";
      textArea.style.opacity = "0";
      try {
        document.body.appendChild(textArea);
        textArea.select();
        if (!document.execCommand("copy")) {
          setNotice("Clipboard access is unavailable in this browser.");
          return;
        }
      } catch {
        setNotice("Clipboard access is unavailable in this browser.");
        return;
      } finally {
        textArea.remove();
      }
    }
    setNotice("Copied to clipboard.");
  }

  function startVoiceInput() {
    type Recognition = {
      lang: string;
      continuous: boolean;
      interimResults: boolean;
      start: () => void;
      onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
    };
    const browser = window as Window & {
      SpeechRecognition?: new () => Recognition;
      webkitSpeechRecognition?: new () => Recognition;
    };
    const SpeechRecognition = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setNotice("Speech input is not supported by this browser.");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = "bn-BD";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      setInput((current) => `${current} ${event.results[0][0].transcript}`.trim());
    };
    recognition.onerror = () => setNotice("Microphone permission or speech recognition failed.");
    recognition.start();
  }

  function speakMessage(content: string) {
    if (!("speechSynthesis" in window)) {
      setNotice("Voice playback is not supported by this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(content);
    utterance.lang = /[\u0980-\u09FF]/.test(content) ? "bn-BD" : "en-US";
    window.speechSynthesis.speak(utterance);
  }

  function stopVoice() {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }

  const newChat = useCallback(() => {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    controller.current?.abort();
    conversationId.current = null;
    setAttachment(null);
    setInput("");
    setActiveConversationId("");
    setMessages([]);
    setNotice("");
  }, []);

  useEffect(() => {
    function handleChatShortcuts(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        newChat();
        setSidebarOpen(false);
      } else if (event.key === "Escape") {
        setSidebarOpen(false);
      }
    }

    window.addEventListener("keydown", handleChatShortcuts);
    return () => window.removeEventListener("keydown", handleChatShortcuts);
  }, [newChat]);

  async function attachFile(file: File) {
    if (file.size > 4 * 1024 * 1024) {
      setNotice("File exceeds the 4 MB upload limit.");
      return;
    }
    setNotice("Extracting document text...");
    const form = new FormData();
    form.set("file", file);
    try {
      const response = await fetch("/api/files", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not read this document.");
      setAttachment({
        name: data.name,
        text: String(data.text).slice(0, 20_000),
        ...(data.file?.id ? { fileId: data.file.id } : {}),
      });
      setNotice(data.stored ? "Document ready and saved to your account." : "Document ready for this chat only.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not read this document.");
    }
  }

  const navigationItems: { label: string; href: string; icon: IconName }[] = [
    { label: "Home", href: "/", icon: "home" },
    { label: "AI chat", href: "/chat", icon: "chat" },
    { label: "Chat history", href: "/history", icon: "history" },
    { label: "Agent workspace", href: "/agent", icon: "agent" },
    { label: "Plugins", href: "/plugins", icon: "plugins" },
    { label: "Settings", href: "/settings", icon: "settings" },
  ];

  return (
    <main className={`alif-chat-shell chat-theme-${provider} min-h-[100dvh] text-white`}>
      <div aria-hidden="true" className="chat-ambient">
        <span className="chat-ambient-orb chat-ambient-orb-one" />
        <span className="chat-ambient-orb chat-ambient-orb-two" />
        <ProviderBackdrop provider={provider} />
      </div>

      {sidebarOpen && <button aria-label="Close navigation" className="chat-sidebar-backdrop lg:hidden" onClick={() => setSidebarOpen(false)} />}
      <aside id="chat-navigation" className={`chat-sidebar ${sidebarOpen ? "chat-sidebar-open" : ""}`}>
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3" onClick={() => setSidebarOpen(false)}>
            <span className="chat-brand-mark"><Icon name="sparkles" size={20} /></span>
            <span><b className="block text-[15px] tracking-wide">ALIF AI</b><span className="text-[11px] text-slate-500">Your AI workspace</span></span>
          </Link>
          <button aria-label="Close navigation" className="chat-icon-button lg:hidden" onClick={() => setSidebarOpen(false)}><Icon name="close" /></button>
        </div>

        <button className="chat-new-button" onClick={() => { newChat(); setSidebarOpen(false); }}>
          <Icon name="plus" size={17} /><span>New chat</span><kbd>⌘ / Ctrl K</kbd>
        </button>

        <p className="chat-nav-label">WORKSPACE</p>
        <nav className="chat-nav-list" aria-label="Main navigation">
          {navigationItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.href === "/chat" ? "page" : undefined}
              onClick={() => setSidebarOpen(false)}
              className={`chat-nav-link ${item.href === "/chat" ? "chat-nav-link-active" : ""}`}
            >
              <Icon name={item.icon} size={17} /><span>{item.label}</span>
              {item.href === "/chat" && <span className="chat-nav-indicator" />}
            </Link>
          ))}
        </nav>

        <div className="mt-auto">
          <div className="chat-sidebar-tip">
            <span className="mb-2 inline-flex items-center gap-2 text-xs font-medium text-slate-200"><Icon name="sparkles" size={15} /> Built for ideas</span>
            <p className="text-[11px] leading-5 text-slate-500">Ask, explore, and create with your choice of AI model.</p>
          </div>
          <Link href={session.authenticated ? "/settings" : "/login"} className="chat-account-link">
            <span className="chat-account-avatar">{session.authenticated ? "U" : "?"}</span>
            <span className="min-w-0 flex-1 truncate text-sm">{session.authenticated ? "Your account" : "Sign in to sync chats"}</span>
            <Icon name="chevron" size={16} />
          </Link>
        </div>
      </aside>

      <div className="chat-main">
        <header className="chat-topbar">
          <div className="flex min-w-0 items-center gap-3">
            <button aria-label="Open navigation" aria-expanded={sidebarOpen} aria-controls="chat-navigation" className="chat-icon-button lg:hidden" onClick={() => setSidebarOpen(true)}><Icon name="menu" /></button>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-100">{messages.length ? "Conversation" : "New conversation"}</p>
              <p className="text-[11px] text-slate-500">ALIF AI assistant</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <label className="chat-model-picker">
              <span className={`chat-provider-dot ${providers.find((item) => item.id === provider)?.configured ? "chat-provider-ready" : ""}`} />
              <select aria-label="AI provider" value={provider} onChange={(event) => void changeProvider(event.target.value)}>
                {providers.length
                  ? providers.map((item) => <option key={item.id} value={item.id}>{item.name}{item.configured ? "" : " — not configured"}</option>)
                  : <>
                    <option value="gemini">Google Gemini</option>
                    <option value="grok">xAI Grok</option>
                    <option value="openrouter">OpenRouter</option>
                  </>}
              </select>
              <span aria-hidden="true" className="text-slate-500">⌄</span>
            </label>
            <button aria-label="Start a new chat" title="New chat" className="chat-icon-button" onClick={newChat}><Icon name="plus" /></button>
          </div>
        </header>

        <section className="chat-conversation">
          <div className="chat-message-list">
            {messages.length === 0 ? (
              <div className="chat-welcome">
                <div className="chat-welcome-mark"><Icon name="sparkles" size={26} /></div>
                <p className="chat-eyebrow">YOUR AI, YOUR WAY</p>
                <h1>What can I help you<br className="hidden sm:block" /> <span>think through?</span></h1>
                <p className="chat-welcome-copy">Ask a question, explore an idea, or start building something new.</p>
                <div className="chat-prompt-grid">
                  {starterPrompts.map((prompt) => (
                    <button key={prompt.title} onClick={() => { setInput(prompt.prompt); composerRef.current?.focus(); }} className="chat-prompt-card">
                      <span className="chat-prompt-icon"><Icon name={prompt.icon} size={17} /></span>
                      <span className="min-w-0 flex-1 text-left"><b>{prompt.title}</b><small>{prompt.prompt}</small></span>
                      <Icon name="chevron" size={15} />
                    </button>
                  ))}
                </div>
              </div>
            ) : messages.map((message, index) => (
              <article key={`${index}-${message.role}`} className={`chat-message-row message-enter ${message.role === "user" ? "chat-message-user" : "chat-message-assistant"}`}>
                {message.role === "assistant" && (
                  <div className="chat-assistant-mark"><Icon name="sparkles" size={15} /></div>
                )}
                <div className={`chat-message-content ${message.role === "user" ? "chat-user-bubble" : ""}`}>
                  {message.role === "assistant" && <p className="chat-message-author">ALIF AI <span>·</span> {providers.find((item) => item.id === provider)?.name ?? "Assistant"}</p>}
                  {message.role === "assistant" && loading && !message.content
                    ? <div className="chat-typing" role="status" aria-label="ALIF AI is thinking"><span /><span /><span /></div>
                    : message.role === "assistant"
                      ? <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>{message.content}</ReactMarkdown>
                      : <p className="whitespace-pre-wrap break-words">{message.content}</p>}
                  {message.role === "assistant" && message.content && <div className="chat-message-actions">
                    <button onClick={() => void copyMessage(message.content)}>Copy</button>
                    <button onClick={() => speakMessage(message.content)}>Read aloud</button>
                    <button onClick={stopVoice}>Stop voice</button>
                  </div>}
                </div>
              </article>
            ))}
            <div ref={endRef} />
          </div>

          <div className="chat-composer-area">
            {notice && <p role="status" className="chat-notice">{notice}</p>}
            {attachment && <div className="chat-attachment-chip"><Icon name="paperclip" size={15} /><span className="min-w-0 flex-1 truncate">{attachment.name}<small>Ready to include in your next message</small></span><button onClick={() => setAttachment(null)} aria-label="Remove attached document"><Icon name="close" size={16} /></button></div>}
            <input ref={fileInput} type="file" accept=".pdf,.txt,.docx" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void attachFile(file); event.target.value = ""; }} />
            <div className="chat-composer">
              <textarea ref={composerRef} aria-label="Message ALIF AI" rows={1} value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void send(); } }} placeholder="Message ALIF AI..." className="chat-composer-input" />
              <div className="chat-composer-toolbar">
                <div className="flex items-center gap-1">
                  <button onClick={() => fileInput.current?.click()} aria-label="Attach PDF, TXT, or DOCX" title="Attach a file" className="chat-tool-button"><Icon name="paperclip" size={18} /><span className="hidden sm:inline">Attach</span></button>
                  <button onClick={startVoiceInput} aria-label="Voice input" title="Voice input" className="chat-tool-button"><Icon name="mic" size={18} /><span className="hidden sm:inline">Voice</span></button>
                </div>
                <div className="flex items-center gap-3">
                  <span className="hidden text-[10px] text-slate-600 sm:inline">Enter to send · Shift + Enter for a new line</span>
                  {loading
                    ? <button onClick={() => controller.current?.abort()} aria-label="Stop generating" className="chat-send-button chat-stop-button"><Icon name="stop" size={17} /><span className="hidden sm:inline">Stop</span></button>
                    : <button onClick={() => void send()} disabled={!input.trim() && !attachment} aria-label="Send message" className="chat-send-button"><Icon name="send" size={17} /><span className="hidden sm:inline">Send</span></button>}
                </div>
              </div>
            </div>
            <p className="chat-disclaimer">ALIF AI can make mistakes. Check important information.</p>
          </div>
        </section>
      </div>
    </main>
  );
}
