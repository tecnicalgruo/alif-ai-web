"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

const navigation = [
  { label: "Dashboard", href: "/", mark: "D" },
  { label: "AI Chat", href: "/chat", mark: "C" },
  { label: "History", href: "/history", mark: "H" },
  { label: "Agent", href: "/agent", mark: "A" },
  { label: "Text to Image", href: "/text-to-image", mark: "I" },
  { label: "NVIDIA Build", href: "/nvidia-build", mark: "N" },
  { label: "Plugins", href: "/plugins", mark: "P" },
  { label: "Files", href: "/files", mark: "F" },
  { label: "Memory", href: "/memory", mark: "M" },
  { label: "Settings", href: "/settings", mark: "S" },
] as const;

const providers = [
  { id: "gemini", label: "Google Gemini" },
  { id: "grok", label: "xAI Grok" },
  { id: "openrouter", label: "OpenRouter" },
] as const;

type Props = { children: ReactNode };

export default function WorkspaceShell({ children }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  const pageName = navigation.find((item) => item.href === pathname)?.label ?? "Workspace";
  const isLoginPage = pathname === "/login";

  function openCommands() {
    setCommandQuery("");
    setCommandOpen(true);
    setMobileOpen(false);
  }

  function startNewChat() {
    setCommandOpen(false);
    if (pathname === "/chat") {
      window.dispatchEvent(new Event("alif-new-chat"));
      return;
    }
    router.push("/chat?new=1");
  }

  function selectProvider(provider: (typeof providers)[number]["id"]) {
    setCommandOpen(false);
    if (pathname === "/chat") {
      window.dispatchEvent(new CustomEvent("alif-provider-change", { detail: { provider } }));
      return;
    }
    router.push(`/chat?provider=${provider}`);
  }

  const commands = [
    { label: "Start a new chat", detail: "Open a fresh conversation", run: () => startNewChat() },
    ...navigation.map((item) => ({
      label: `Go to ${item.label}`,
      detail: item.href,
      run: () => router.push(item.href),
    })),
    ...providers.map((provider) => ({
      label: `Switch model to ${provider.label}`,
      detail: "Select provider for the next chat",
      run: () => selectProvider(provider.id),
    })),
    {
      label: `Switch to ${theme === "dark" ? "light" : "dark"} theme`,
      detail: "Change this workspace appearance",
      run: () => setTheme((current) => current === "dark" ? "light" : "dark"),
    },
  ].filter((item) => `${item.label} ${item.detail}`.toLowerCase().includes(commandQuery.trim().toLowerCase()));

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandQuery("");
        setCommandOpen(true);
        setMobileOpen(false);
      } else if (event.key === "Escape") {
        setCommandOpen(false);
        setMobileOpen(false);
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  useEffect(() => {
    if (!commandOpen) return;
    const input = document.getElementById("workspace-command-search");
    input?.focus();
  }, [commandOpen]);

  if (isLoginPage) return <>{children}</>;

  return (
    <div className="workspace-shell" data-theme={theme}>
      {mobileOpen && <button aria-label="Close navigation" className="workspace-sidebar-backdrop" onClick={() => setMobileOpen(false)} />}
      <aside className={`workspace-sidebar ${collapsed ? "workspace-sidebar-collapsed" : ""} ${mobileOpen ? "workspace-sidebar-open" : ""}`}>
        <Link href="/" className="workspace-brand" onClick={() => setMobileOpen(false)} aria-label="ALIF AI dashboard">
          <span className="workspace-brand-mark">A</span>
          {!collapsed && <span><b>ALIF AI</b><small>Your AI workspace</small></span>}
        </Link>
        <button className="workspace-sidebar-new" onClick={openCommands} title="Open commands">
          <span aria-hidden="true">＋</span>
          {!collapsed && <><span>New Chat</span><kbd>⌘ K</kbd></>}
        </button>
        <p className="workspace-nav-caption">{collapsed ? "•" : "WORKSPACE"}</p>
        <nav className="workspace-navigation" aria-label="Workspace navigation">
          {navigation.map((item) => {
            const active = pathname === item.href;
            return <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} aria-label={collapsed ? item.label : undefined} title={collapsed ? item.label : undefined} onClick={() => setMobileOpen(false)} className={`workspace-nav-link ${active ? "workspace-nav-link-active" : ""}`}>
              <span className="workspace-nav-mark">{item.mark}</span>
              {!collapsed && <span>{item.label}</span>}
              {!collapsed && active && <span className="workspace-nav-indicator" />}
            </Link>;
          })}
        </nav>
        <button className="workspace-collapse-button" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
          <span aria-hidden="true">{collapsed ? "»" : "«"}</span>
          {!collapsed && <span>Collapse sidebar</span>}
        </button>
      </aside>

      <div className={`workspace-main ${collapsed ? "workspace-main-collapsed" : ""}`}>
        <header className="workspace-topbar">
          <button className="workspace-mobile-menu" aria-label="Open navigation" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}>☰</button>
          <div className="workspace-breadcrumb"><span>Workspace</span><span aria-hidden="true">/</span><b>{pageName}</b></div>
          <div className="workspace-topbar-actions">
            <button className="workspace-theme-button" onClick={() => setTheme((current) => current === "dark" ? "light" : "dark")} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} title="Toggle theme">
              <span aria-hidden="true">{theme === "dark" ? "☼" : "☾"}</span><span className="workspace-theme-label">{theme === "dark" ? "Light" : "Dark"}</span>
            </button>
            <button className="workspace-new-chat-button" onClick={openCommands}><span aria-hidden="true">＋</span><span>New Chat</span><kbd>⌘ K</kbd></button>
          </div>
        </header>
        <div className={`workspace-page ${pathname === "/chat" ? "workspace-page-chat" : ""}`}>
          {children}
        </div>
      </div>

      {commandOpen && <div className="workspace-command-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCommandOpen(false); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="workspace-command-title" className="workspace-command-dialog">
          <h2 id="workspace-command-title" className="sr-only">Command palette</h2>
          <div className="workspace-command-input-wrap">
            <span aria-hidden="true">⌕</span>
            <input id="workspace-command-search" value={commandQuery} onChange={(event) => setCommandQuery(event.target.value)} placeholder="Search pages, models, and actions..." />
            <kbd>ESC</kbd>
          </div>
          <div className="workspace-command-list">
            {commands.length
              ? commands.map((command) => <button key={command.label} className="workspace-command-item" onClick={() => { command.run(); setCommandOpen(false); }}>
                <span className="workspace-command-icon" aria-hidden="true">↗</span>
                <span><b>{command.label}</b><small>{command.detail}</small></span>
                <span aria-hidden="true">↵</span>
              </button>)
              : <p className="workspace-command-empty">No matching commands.</p>}
          </div>
          <footer className="workspace-command-footer"><span>Navigate with a click</span><span><kbd>⌘</kbd> + <kbd>K</kbd> to reopen</span></footer>
        </section>
      </div>}
    </div>
  );
}
