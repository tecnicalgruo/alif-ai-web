import Link from "next/link";

const navigation = [
  ["Dashboard", "/"],
  ["AI Chat", "/chat"],
  ["History", "/history"],
  ["Agent", "/agent"],
  ["Plugins", "/plugins"],
  ["Files", "/files"],
  ["Memory", "/memory"],
  ["Settings", "/settings"],
] as const;

const providers = [
  { id: "gemini", name: "Gemini", description: "Google AI Studio", artwork: "gemini", icon: "gemini", tint: "text-sky-300" },
  { id: "grok", name: "Grok", description: "xAI models", artwork: "grok", icon: "grok", tint: "text-fuchsia-200" },
  { id: "openrouter", name: "OpenRouter", description: "One API. Many models.", artwork: "openrouter", icon: "openrouter", tint: "text-emerald-200" },
] as const;

type ArtworkVariant = "gemini" | "grok" | "openrouter" | "assistant" | "agent";
type IconVariant = "alif" | "gemini" | "grok" | "openrouter" | "assistant" | "agent";

function BrandIcon({ kind, className = "" }: { kind: IconVariant; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" fill="none" className={className}>
      {kind === "alif" && <path d="M7 25 15.1 7h2L25 25h-4.1l-1.6-4H12l-1.7 4H7Zm6.5-7.2h4.4l-2.2-5.3-2.2 5.3Z" fill="currentColor" />}
      {(kind === "gemini" || kind === "assistant") && <path d="M16 3.5c1.7 6.1 4.1 8.5 12.5 12.5C20.1 20 17.7 22.4 16 28.5 14.3 22.4 11.9 20 3.5 16 11.9 12 14.3 9.6 16 3.5Z" fill="currentColor" />}
      {kind === "grok" && <path d="m7 7 18 18M25 7 7 25M21.5 7H25v3.5M7 21.5V25h3.5M10.5 7H7v3.5M25 21.5V25h-3.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />}
      {kind === "openrouter" && <><circle cx="10" cy="10" r="4" stroke="currentColor" strokeWidth="2.2" /><circle cx="22" cy="22" r="4" stroke="currentColor" strokeWidth="2.2" /><path d="M13 13c4.5 0 6 1.5 6 6M19 13h5v-5M13 19H8v5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></>}
      {kind === "agent" && <><path d="m16 3 10 5.8v14.4L16 29 6 23.2V8.8L16 3Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /><circle cx="16" cy="16" r="3" fill="currentColor" /><path d="M16 6.5v6M24 11l-5.2 3M24 21l-5.2-3M8 21l5.2-3M8 11l5.2 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></>}
    </svg>
  );
}

function CardArtwork({ variant }: { variant: ArtworkVariant }) {
  const gradientId = `art-${variant}`;

  return (
    <svg aria-hidden="true" viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={variant === "gemini" || variant === "assistant" ? "#18335f" : variant === "grok" || variant === "agent" ? "#382344" : "#1d3836"} />
          <stop offset="1" stopColor="#0d1119" />
        </linearGradient>
        <radialGradient id={`${gradientId}-glow`}>
          <stop stopColor={variant === "gemini" || variant === "assistant" ? "#628cff" : variant === "grok" || variant === "agent" ? "#c47bd9" : "#69d5b5"} stopOpacity=".72" />
          <stop offset="1" stopColor="#182033" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="640" height="360" fill={`url(#${gradientId})`} />
      <circle cx="472" cy="155" r="185" fill={`url(#${gradientId}-glow)`} opacity=".58" />
      {variant === "gemini" && <>
        <ellipse cx="474" cy="166" rx="165" ry="68" transform="rotate(-24 474 166)" stroke="#94b7ff" strokeOpacity=".31" />
        <ellipse cx="474" cy="166" rx="116" ry="48" transform="rotate(32 474 166)" stroke="#9d8aff" strokeOpacity=".26" />
        <path d="M476 60c13 53 30 70 84 96-54 26-71 43-84 96-13-53-30-70-84-96 54-26 71-43 84-96Z" fill="#aec5ff" fillOpacity=".31" />
        <circle cx="350" cy="99" r="3" fill="#d5ddff" /><circle cx="569" cy="251" r="2.5" fill="#d5ddff" />
      </>}
      {variant === "grok" && <>
        <circle cx="473" cy="170" r="83" fill="#c8a9d8" fillOpacity=".17" stroke="#d8b8ea" strokeOpacity=".45" />
        <path d="M399 196c35-56 103-68 150-44M400 206c50 17 106 5 147-34" stroke="#f0d7ff" strokeOpacity=".5" strokeWidth="2" />
        <ellipse cx="473" cy="170" rx="151" ry="43" transform="rotate(-22 473 170)" stroke="#dca8ef" strokeOpacity=".26" />
        <circle cx="547" cy="92" r="3" fill="#f3dcff" /><circle cx="363" cy="242" r="2" fill="#f3dcff" /><circle cx="583" cy="231" r="2" fill="#f3dcff" />
      </>}
      {variant === "openrouter" && <>
        <path d="m371 93 93 49 80-63M371 93l45 126 128-77M416 219l128 54M464 142l80 131M544 79v194" stroke="#9ce8d3" strokeOpacity=".31" strokeWidth="1.5" />
        <circle cx="371" cy="93" r="9" fill="#86dac4" fillOpacity=".43" /><circle cx="464" cy="142" r="12" fill="#c5fff0" fillOpacity=".38" />
        <circle cx="544" cy="79" r="7" fill="#86dac4" fillOpacity=".55" /><circle cx="416" cy="219" r="8" fill="#86dac4" fillOpacity=".42" />
        <circle cx="544" cy="273" r="10" fill="#86dac4" fillOpacity=".37" /><circle cx="544" cy="219" r="5" fill="#d0fff2" fillOpacity=".65" />
      </>}
      {variant === "assistant" && <>
        <path d="M346 290c55-43 89-62 128-63 48-1 75 29 133 65v68H346v-70Z" fill="#9eb5ff" fillOpacity=".12" />
        <path d="M383 303c42-34 75-50 111-49 32 1 57 17 91 45" stroke="#c3d0ff" strokeOpacity=".36" strokeWidth="2" />
        <circle cx="492" cy="136" r="51" fill="#b9c9ff" fillOpacity=".11" stroke="#d2dcff" strokeOpacity=".34" />
        <path d="M492 101c5 17 12 24 35 35-23 11-30 18-35 35-5-17-12-24-35-35 23-11 30-18 35-35Z" fill="#e0e7ff" fillOpacity=".65" />
        <circle cx="360" cy="139" r="2.5" fill="#d7e1ff" /><circle cx="580" cy="117" r="2" fill="#d7e1ff" />
      </>}
      {variant === "agent" && <>
        <path d="m472 75 83 48v96l-83 48-83-48v-96l83-48Z" fill="#d9b7e9" fillOpacity=".09" stroke="#e8c9f3" strokeOpacity=".37" strokeWidth="1.5" />
        <path d="m472 115 48 28v56l-48 28-48-28v-56l48-28Z" fill="#d2a3e8" fillOpacity=".16" stroke="#f0d2ff" strokeOpacity=".47" />
        <circle cx="472" cy="171" r="12" fill="#e9c8ff" fillOpacity=".66" />
        <path d="M389 123h-40V93h-36m202 0h35v-31h43m-122 205h-1v34h-53m119-74h46v31h34" stroke="#d9b7e9" strokeOpacity=".32" strokeWidth="1.5" />
        <circle cx="313" cy="93" r="4" fill="#edceff" fillOpacity=".65" /><circle cx="593" cy="62" r="4" fill="#edceff" fillOpacity=".65" />
      </>}
    </svg>
  );
}

function ProviderCard({ provider }: { provider: (typeof providers)[number] }) {
  return (
    <Link href={`/chat?provider=${provider.id}`} aria-label={`Use ${provider.name} in chat`} className="group relative block min-h-[220px] overflow-hidden rounded-[22px] border border-white/[.075] bg-[#0e1118] p-5 shadow-[0_16px_50px_rgba(0,0,0,.2)] transition duration-300 hover:-translate-y-1 hover:border-white/[.15] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-300 sm:min-h-[235px] sm:p-6">
      <CardArtwork variant={provider.artwork} />
      <div className="absolute inset-0 bg-gradient-to-r from-[#0a0c11]/95 via-[#0a0c11]/75 to-[#0a0c11]/30" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#090b10]/70 via-transparent to-[#090b10]/25" />
      <div className="relative flex h-full min-h-[180px] flex-col justify-between sm:min-h-[185px]">
        <div className="flex items-start justify-between gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-[#0a0c11]/70 shadow-lg backdrop-blur-sm">
            <BrandIcon kind={provider.icon} className={`h-6 w-6 ${provider.tint}`} />
          </div>
          <span className="rounded-full border border-white/10 bg-[#080a0e]/65 px-3 py-1 text-[10px] font-medium tracking-wide text-slate-400 backdrop-blur-sm">SELECT MODEL</span>
        </div>
        <div className="max-w-[72%]">
          <h2 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">{provider.name}</h2>
          <p className="mt-1 text-sm text-slate-400">{provider.description}</p>
          <span className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-slate-200/90">
            Open in chat
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4 transition-transform group-hover:translate-x-1"><path d="M4 10h12m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </span>
        </div>
      </div>
    </Link>
  );
}

function WorkspaceCard({
  href,
  variant,
  icon,
  label,
  title,
  description,
  action,
  tint,
}: {
  href: string;
  variant: "assistant" | "agent";
  icon: "assistant" | "agent";
  label: string;
  title: string;
  description: string;
  action: string;
  tint: string;
}) {
  return (
    <Link href={href} className="group relative min-h-[240px] overflow-hidden rounded-[24px] border border-white/[.08] bg-[#0e1118] p-6 shadow-[0_20px_60px_rgba(0,0,0,.23)] transition duration-300 hover:-translate-y-1 hover:border-white/[.18] sm:min-h-[260px] sm:p-8">
      <CardArtwork variant={variant} />
      <div className="absolute inset-0 bg-gradient-to-r from-[#090b10]/95 via-[#090b10]/78 to-[#090b10]/35" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#090b10]/70 via-transparent to-[#090b10]/25" />
      <div className="relative flex min-h-[190px] flex-col justify-between sm:min-h-[210px]">
        <div className="flex items-start justify-between gap-4">
          <div className={`grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-[#090b10]/60 backdrop-blur-sm ${tint}`}>
            <BrandIcon kind={icon} className="h-6 w-6" />
          </div>
          <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 text-[10px] font-semibold tracking-[.15em] text-slate-300 backdrop-blur-sm">{label}</span>
        </div>
        <div className="max-w-md">
          <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-[28px]">{title}</h2>
          <p className="mt-2 max-w-sm text-sm leading-6 text-slate-300/80">{description}</p>
          <span className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-white/90">
            {action}
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4 transition-transform group-hover:translate-x-1"><path d="M4 10h12m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </span>
        </div>
      </div>
    </Link>
  );
}

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#090a0d] text-white lg:pl-[268px]">
      <div aria-hidden="true" className="pointer-events-none absolute -top-56 left-[30%] h-[460px] w-[460px] rounded-full bg-blue-500/[.045] blur-[120px]" />
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[268px] border-r border-white/[.065] bg-[#0b0d11]/95 p-5 backdrop-blur-xl lg:block">
        <div className="mb-9 flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-[14px] bg-gradient-to-br from-blue-500 to-violet-600 text-white shadow-[0_8px_24px_rgba(76,99,255,.25)]">
            <BrandIcon kind="alif" className="h-6 w-6" />
          </div>
          <div><b className="text-[15px] tracking-wide">ALIF AI</b><p className="mt-0.5 text-[11px] text-slate-500">Your AI workspace</p></div>
        </div>
        <Link href="/chat" className="mb-7 flex w-full items-center gap-3 rounded-xl border border-white/[.09] bg-white/[.045] px-4 py-3 text-sm font-medium text-slate-100 transition hover:border-white/[.16] hover:bg-white/[.075]">
          <span className="text-lg leading-none text-slate-300">＋</span> New Chat <span className="ml-auto text-[10px] text-slate-600">⌘ K</span>
        </Link>
        <p className="mb-3 px-3 text-[10px] font-semibold tracking-[.18em] text-slate-600">WORKSPACE</p>
        <nav className="space-y-1 text-sm">
          {navigation.map(([label, href]) =>
            <Link key={href} href={href} aria-current={href === "/" ? "page" : undefined} className={`flex items-center rounded-xl px-3 py-2.5 transition ${href === "/" ? "bg-white/[.07] text-white" : "text-slate-400 hover:bg-white/[.045] hover:text-slate-200"}`}>
              {label}
              {href === "/" && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-blue-400" />}
            </Link>)}
        </nav>
        <div className="absolute inset-x-5 bottom-5 rounded-2xl border border-white/[.07] bg-gradient-to-br from-white/[.04] to-transparent p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-300"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Workspace ready</div>
          <p className="mt-2 text-xs leading-5 text-slate-500">Choose a model or let your agent plan with approved tools.</p>
        </div>
      </aside>

      <section className="relative mx-auto max-w-[1440px] px-4 pb-10 pt-5 sm:px-7 sm:pt-8 lg:px-10 lg:pb-14 lg:pt-10">
        <header className="mb-6 flex items-center justify-between lg:mb-10">
          <div className="flex items-center gap-3 lg:hidden">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-blue-500 to-violet-600">
              <BrandIcon kind="alif" className="h-5 w-5" />
            </div>
            <span className="text-sm font-semibold tracking-wide">ALIF AI</span>
          </div>
          <div className="hidden text-xs text-slate-500 lg:block">Workspace <span className="mx-2 text-slate-700">/</span> Dashboard</div>
          <Link href="/settings" className="ml-auto flex items-center gap-2 rounded-full border border-white/[.09] bg-white/[.035] px-3 py-2 text-xs text-slate-400 transition hover:border-white/[.16] hover:text-white sm:px-4">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" /> Provider setup
          </Link>
        </header>

        <nav aria-label="Mobile navigation" className="mb-8 flex gap-2 overflow-x-auto pb-2 lg:hidden">
          {navigation.map(([label, href]) =>
            <Link key={href} href={href} aria-current={href === "/" ? "page" : undefined} className={`shrink-0 rounded-xl border px-3 py-2 text-xs transition ${href === "/" ? "border-white/[.16] bg-white/[.08] text-white" : "border-white/[.07] bg-white/[.025] text-slate-400"}`}>
              {label}
            </Link>)}
        </nav>

        <div className="mb-8 max-w-3xl sm:mb-10">
          <p className="text-[10px] font-semibold tracking-[.22em] text-blue-300/75">PERSONAL AI WORKSPACE</p>
          <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-[-.04em] text-white sm:text-4xl lg:text-[46px]">
            What will you <span className="bg-gradient-to-r from-blue-300 via-violet-300 to-slate-300 bg-clip-text text-transparent">create today?</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-slate-400 sm:text-base">Bring your favorite models and tools into one calm, focused workspace.</p>
        </div>

        <section aria-labelledby="providers-heading" className="mb-9 sm:mb-11">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div><p className="text-[10px] font-semibold tracking-[.18em] text-slate-600">YOUR MODELS</p><h2 id="providers-heading" className="mt-1.5 text-lg font-semibold text-slate-100 sm:text-xl">Choose a provider</h2></div>
            <Link href="/settings" className="text-xs text-slate-500 transition hover:text-slate-200">Manage providers <span aria-hidden="true">→</span></Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
            {providers.map((provider) => <ProviderCard key={provider.id} provider={provider} />)}
          </div>
        </section>

        <section aria-labelledby="workspace-heading">
          <div className="mb-4"><p className="text-[10px] font-semibold tracking-[.18em] text-slate-600">GET STARTED</p><h2 id="workspace-heading" className="mt-1.5 text-lg font-semibold text-slate-100 sm:text-xl">Your workspace</h2></div>
          <div className="grid gap-4 lg:grid-cols-2">
            <WorkspaceCard
              href="/chat"
              variant="assistant"
              icon="assistant"
              label="AI ASSISTANT"
              title="Think, write, and build"
              description="Chat with your selected model. Explore ideas, work with code, and get clear answers."
              action="Start a conversation"
              tint="text-blue-200"
            />
            <WorkspaceCard
              href="/agent"
              variant="agent"
              icon="agent"
              label="AUTONOMOUS AGENT"
              title="Plan with approved tools"
              description="Give the agent an objective. Review its plan and explicitly approve the tools it can use."
              action="Open Agent Workspace"
              tint="text-violet-200"
            />
          </div>
        </section>
      </section>
    </main>
  );
}
