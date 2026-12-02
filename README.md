# ALIF AI

ALIF AI is a responsive multi-model AI assistant built with Next.js App Router, React, TypeScript, Tailwind CSS, Prisma, and PostgreSQL.

## Features

- Dark responsive dashboard and Bengali/English chat UI
- Cloudflare Workers AI text-to-image generation using FLUX.1 Schnell
- AI Coding workspace with separate NVIDIA Build and Mistral AI streaming integrations
- Clickable Gemini, Grok, and OpenRouter cards that open chat with distinct provider artwork
- Mobile-friendly navigation and chat controls with horizontally scrollable, color-styled code blocks
- Copyable, touch-scrollable code blocks with isolated HTML previews that disable scripts and external requests
- Server-side Gemini, xAI Grok, and OpenRouter chat adapters
- Provider selection and server-sent event responses
- OpenRouter-first default with automatic failover to configured Gemini/Grok providers
- GitHub OAuth sign-in using Auth.js JWT sessions
- Browser-local chat history for guests
- Account-owned PostgreSQL conversation history for signed-in users
- Per-account default provider, response language, and speech preferences
- Persistent per-account plugin settings, with browser-local guest settings
- Conversation deletion and memory controls
- Browser speech recognition and speech playback where supported
- Tavily web search API route and plugin discovery registry
- Server-side PDF, TXT, and DOCX text extraction (4 MB upload limit); extracted text can be saved and linked to a conversation
- Bounded multi-step AI agent with validated JSON planning, explicit per-tool approval, calculator, web search, text summarization, and optional GitHub/Supabase/Gmail connectors
- Agent results show the final answer and plan first, with tool logs available on demand
- PostgreSQL-backed distributed rate limits when a database is configured
- Zod request validation, API-key isolation, and security headers

## Local setup

Use Node.js 20.9 or later. Copy the environment template:

```powershell
Copy-Item .env.example .env.local
```

Configure at least one model provider for chat:

- `GEMINI_API_KEY`: Google AI Studio API key
- `XAI_API_KEY`: xAI API key
- `OPENROUTER_API_KEY`: OpenRouter API key

Optional integrations:

- `WEB_SEARCH_API_KEY`: Tavily API key
- `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`: Cloudflare Workers AI image generation
- `NVIDIA_API_KEY`: NVIDIA Build coding assistant
- `NVIDIA_BUILD_MODEL`: optional NVIDIA model override; defaults to `nvidia/nemotron-3-ultra-550b-a55b`
- `MISTRAL_API_KEY`: Mistral AI coding assistant key
- `MISTRAL_MODEL`: optional Mistral model override; defaults to `zai-glm-5-3-flash` (Mistral-hosted GLM 5.3 Flash)
- `DATABASE_URL`: PostgreSQL connection URL
- `GITHUB_ID` and `GITHUB_SECRET`: GitHub OAuth application credentials
- `AUTH_SECRET`: Auth.js session encryption secret
- `APP_URL`: application origin
- `INTEGRATION_ENCRYPTION_KEY`: at least 32 characters; encrypts per-user external connector credentials (`AUTH_SECRET` is a fallback)
- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`: Google OAuth credentials for Gmail

Never use `NEXT_PUBLIC_` for secrets. Do not commit `.env.local`.

To enable GitHub sign-in, create a GitHub OAuth App and set its callback URL to:

```text
https://your-domain.example/api/auth/callback/github
```

For local development, use `http://localhost:3000/api/auth/callback/github`.
The agent planner requires `OPENROUTER_API_KEY` or `XAI_API_KEY`; web search additionally requires `WEB_SEARCH_API_KEY`. Without GitHub OAuth credentials, chat still works and history/preferences remain in the browser.

Install and run:

```powershell
npm.cmd install
npm.cmd run dev
```

Open `http://localhost:3000`.

## PostgreSQL and migrations

The UI and guest-local history work without a database. Account-synced history, preferences, plugin settings, saved extracted text, and shared rate limits require PostgreSQL, GitHub OAuth, and all checked-in Prisma migrations:

```powershell
npx.cmd prisma generate
npx.cmd prisma migrate deploy
```

Run migrations manually against the configured database before deploying the app version that depends on a changed schema. The production build does not automatically alter a database.

## Vercel deployment

The GitHub `main` branch is connected to Vercel. Set required secrets under **Project → Settings → Environment Variables** for Production (and Preview if desired), then redeploy:

```text
GEMINI_API_KEY
XAI_API_KEY
OPENROUTER_API_KEY
WEB_SEARCH_API_KEY                 (optional; Tavily)
CLOUDFLARE_ACCOUNT_ID              (optional; Workers AI account ID)
CLOUDFLARE_API_TOKEN               (optional; Workers AI API token)
NVIDIA_API_KEY                     (optional; NVIDIA Build API key)
NVIDIA_BUILD_MODEL                 (optional; defaults to nvidia/nemotron-3-ultra-550b-a55b)
MISTRAL_API_KEY                    (optional; Mistral AI API key)
MISTRAL_MODEL                      (optional; defaults to zai-glm-5-3-flash)
DATABASE_URL                       (optional; PostgreSQL)
AUTH_SECRET                        (required for persistent Auth.js sessions)
GITHUB_ID                          (optional; GitHub OAuth)
GITHUB_SECRET                      (optional; GitHub OAuth)
APP_URL=https://alif-ai-web.vercel.app
INTEGRATION_ENCRYPTION_KEY            (recommended; stable random secret, 32+ characters; falls back to AUTH_SECRET)
GOOGLE_CLIENT_ID                      (required for Gmail OAuth)
GOOGLE_CLIENT_SECRET                  (required for Gmail OAuth)
```

If GitHub sign-in is enabled, configure its callback to `https://alif-ai-web.vercel.app/api/auth/callback/github`. For Gmail, configure `https://alif-ai-web.vercel.app/api/integrations/gmail/callback` in the Google OAuth client. Never paste secrets into chat or source control. Run migrations before enabling `DATABASE_URL` in Production; database-backed routes return an explicit service error until migrations are applied.

### Text-to-image and coding providers

For Cloudflare Workers AI, create a token with Workers AI Read and Edit permissions and copy the Cloudflare Account ID. Add both `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` to Vercel. The image route uses the `@cf/black-forest-labs/flux-1-schnell` model.

For NVIDIA Build, create an API key from NVIDIA Build and add it as `NVIDIA_API_KEY`. The default model is `nvidia/nemotron-3-ultra-550b-a55b`; optionally set `NVIDIA_BUILD_MODEL` to another model available to that key. The former Qwen3-Coder default reached end of life on June 11, 2026.

For Mistral AI, create an API key in the Mistral console and add it separately as `MISTRAL_API_KEY`. Its coding workspace uses the Mistral chat-completions API and defaults to the Mistral-hosted `zai-glm-5-3-flash` model; optionally set `MISTRAL_MODEL` to another model available to your subscription. A Mistral key cannot authenticate to NVIDIA's endpoint, and an NVIDIA key cannot authenticate to Mistral. If the Mistral key was previously stored as `NVIDIA_API_KEY`, add that same key to the new `MISTRAL_API_KEY` variable in Vercel. Do not share either key in chat or source control.

Set the variables in **Vercel → Project → Settings → Environment Variables** for Production (and Preview if used), then redeploy. Keep them server-side: do not prefix them with `NEXT_PUBLIC_`. See the [Cloudflare Workers AI REST API guide](https://developers.cloudflare.com/workers-ai/get-started/rest-api/), [FLUX.1 Schnell model docs](https://developers.cloudflare.com/workers-ai/models/flux-1-schnell/), [NVIDIA Nemotron 3 Ultra API reference](https://build.nvidia.com/nvidia/nemotron-3-ultra-550b-a55b/apireference), and [Mistral chat-completions API](https://docs.mistral.ai/inference/conversations/chat-completion).

## External tool connections

GitHub, Supabase, and Gmail are available from **Plugins** after sign-in and database setup. Connector credentials are encrypted per user on the server and are never returned by the integrations status API. Set `INTEGRATION_ENCRYPTION_KEY` to a stable, random value of at least 32 characters in every deployment environment; changing it makes previously stored connector credentials unreadable. `AUTH_SECRET` is used only when the dedicated key is not set.

- **GitHub:** connect a fine-grained personal access token in Plugins. The agent can list authorized repositories and search issues. Creating an issue is a write operation: explicitly enable the GitHub plugin, select the create-issue tool, and state the exact repository, title, and body in the task. Pull request creation and deletion are not enabled.
- **Supabase:** connect an HTTPS project URL, a publishable/anon key, and a table allowlist. Service-role/secret keys are rejected. The agent can read up to 20 rows per request and can insert or update rows only when the matching write tools are explicitly enabled and approved for a task. Updates require equality filters and are capped at one affected row per request. Row Level Security remains the authorization boundary; arbitrary SQL, schema changes, and delete tools are not available.
- **Gmail:** configure `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, then register `https://your-domain.example/api/integrations/gmail/callback` as an authorized Google OAuth redirect URI. The requested scopes are `gmail.readonly` and `gmail.send`; access and refresh tokens stay encrypted on the server. Search and read are available after explicit tool approval. Sending requires the Gmail write tool and exact recipient, subject, and body in the task. Gmail labels and deletion are not enabled.
- **Remote Desktop Commander:** not connected because the exact vendor/product and supported API have not been identified. Desktop control remains unavailable.

For any external write, enable the connector under Plugins and select its specific write tool in the Agent workspace. Include the exact target and intended change in the objective; the agent is instructed not to invent missing details. Disconnecting removes the locally stored credential and does not delete data from the external provider. Never paste access tokens, API keys, email contents, or private repository data into chat. Gmail OAuth consent-screen verification may be required before public use.

## Validation

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run build
```

## Current boundaries

- Provider keys must be added by the project owner in Vercel; configured keys are never sent to browsers.
- Tavily search is unavailable until `WEB_SEARCH_API_KEY` is set. The agent only searches the web when the user explicitly approves that tool for the task.
- Account-synced history, preferences, plugin settings, saved extracted text, external integrations, and shared rate limits require sign-in, PostgreSQL, and applied migrations. Guests keep history/preferences/plugins in their browser; guest uploads are temporary.
- The agent can only call its bounded registered tools. It never executes arbitrary plugin or uploaded code; catalog entries without implementations remain informational.
- Uploaded binaries are not retained. For signed-in users with PostgreSQL, extracted text (up to 100,000 characters) and metadata are stored and may be linked to a conversation.
- Without PostgreSQL, or before the `ApiRateLimit` table migration is applied, rate limiting uses per-instance memory and is not globally consistent across Vercel instances. The temporary migration fallback is logged and marked in response headers/SSE notices.
- Vercel free-tier limits, provider quotas, and pricing can change; check current terms before production use.

## UI/UX update history

### Chat interface plan — 28-11-26

**লক্ষ্য:** Grok-এর মতো পরিচ্ছন্ন, আধুনিক AI chat অভিজ্ঞতা থেকে অনুপ্রাণিত হওয়া; নিজস্ব ALIF AI পরিচয় ও বর্তমান কার্যকারিতা বজায় রাখা।

#### কাজের ধাপ

- [x] বর্তমান branch/worktree, chat UI এবং localhost অবস্থা পরীক্ষা
- [x] Chat-এর desktop sidebar ও mobile navigation-কে responsive করা
- [x] Header/model picker, conversation welcome screen ও prompt shortcuts উন্নত করা
- [x] Composer, attachment, voice, send/stop controls-কে একীভূত ও mobile-friendly করা
- [x] Message entrance, typing indicator এবং subtle hover/gradient animation যোগ করা
- [x] `prefers-reduced-motion` ব্যবহারকারীদের জন্য animation সীমিত করা
- [x] Unit/lint/TypeScript/production build চালিয়ে যাচাই
- [x] Localhost-এ desktop ও mobile viewport-এ UI খোলা ও পরীক্ষা

#### পরিবর্তনের সীমা

- AI provider, streaming, conversation history, preferences, file attachment ও voice input-এর backend আচরণ অপরিবর্তিত থাকবে।
- Desktop-এ conversation navigation sidebar; mobile-এ menu button দিয়ে খোলা/বন্ধ হবে।
- AI উত্তর মূলত পরিষ্কার message layout-এ থাকবে; markdown, code copy ও message actions বজায় থাকবে।
- Keyboard shortcut `Ctrl/⌘ + K` দিয়ে New Chat এবং `Escape` দিয়ে mobile navigation বন্ধ করা যায়; welcome prompt বেছে নিলে message box focus হয়।
- 375px mobile ও 1440px desktop viewport-এ horizontal overflow পাওয়া যায়নি।
- Test: 20/20 passed; chat-page ESLint, TypeScript check, production build successful.
- Preview: `http://localhost:3001/chat`। Development process-এ অস্থায়ী `AUTH_SECRET` memory-তে দেওয়া হয়েছিল; কোনো `.env.local` তৈরি বা Vercel secret pull করা হয়নি।
- Local preview-এর সময় provider API key ছিল না; তাই UI দেখা গেলেও AI উত্তর পরীক্ষা করা যায়নি।
- Design approval-এর আগে commit/push/deploy করা হয়নি। ব্যবহারকারীর অনুমোদনের পর UI commit `f6c5ebe` এবং rollout documentation commit `f073552` `main` branch-এ push করা হয়েছে; deployment করা হয়নি।

#### সিদ্ধান্ত

- [x] ব্যবহারকারীর local preview feedback নেওয়া
- [x] ব্যবহারকারীর design confirmation অনুযায়ী homepage-এ provider, assistant ও agent artwork যোগ
- [x] অনুমতি পাওয়ার পর final UI changes commit/push করার নির্দেশনা পাওয়া
- [x] commit/push সম্পন্ন করে worktree clean নিশ্চিত করা

### Homepage design update — 29-11-26

- Provider cards-এ Gemini, Grok ও OpenRouter-এর আলাদা brand mark এবং low-brightness, local SVG artwork যোগ।
- Assistant ও autonomous agent cards-এ low-brightness artwork, নিজস্ব mark এবং সংক্ষিপ্ত feature description যোগ।
- Autonomous agent copy-তে approved tools ও explicit approval-এর সীমা স্পষ্ট রাখা হয়েছে।
- Dashboard navigation ও existing routes বজায় রেখে responsive dark homepage update।
- Browser-এ homepage render হয়েছে; 375px mobile viewport-এ horizontal overflow পাওয়া যায়নি।
- Homepage ESLint, TypeScript check ও `git diff --check` পাস করেছে।
- কোনো remote image বা package dependency যোগ করা হয়নি।
