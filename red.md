# ALIF AI UI/UX Update Plan

**তারিখ:** 28-11-26
**লক্ষ্য:** Grok-এর মতো পরিচ্ছন্ন, আধুনিক AI chat অভিজ্ঞতা থেকে অনুপ্রাণিত হওয়া; নিজস্ব ALIF AI পরিচয় ও বর্তমান কার্যকারিতা বজায় রাখা।

## কাজের ধাপ

- [x] বর্তমান branch/worktree, chat UI এবং localhost অবস্থা পরীক্ষা
- [x] Chat-এর desktop sidebar ও mobile navigation-কে responsive করা
- [x] Header/model picker, conversation welcome screen ও prompt shortcuts উন্নত করা
- [x] Composer, attachment, voice, send/stop controls-কে একীভূত ও mobile-friendly করা
- [x] Message entrance, typing indicator এবং subtle hover/gradient animation যোগ করা
- [x] `prefers-reduced-motion` ব্যবহারকারীদের জন্য animation সীমিত করা
- [x] Unit/lint/TypeScript/production build চালিয়ে যাচাই
- [x] Localhost-এ desktop ও mobile viewport-এ UI খোলা ও পরীক্ষা

## পরিবর্তনের সীমা

- AI provider, streaming, conversation history, preferences, file attachment ও voice input-এর backend আচরণ অপরিবর্তিত থাকবে।
- Desktop-এ conversation navigation sidebar; mobile-এ menu button দিয়ে খোলা/বন্ধ হবে।
- AI উত্তর মূলত পরিষ্কার message layout-এ থাকবে; markdown, code copy ও message actions বজায় থাকবে।
- Keyboard shortcut `Ctrl/⌘ + K` দিয়ে New Chat এবং `Escape` দিয়ে mobile navigation বন্ধ করা যায়; welcome prompt বেছে নিলে message box focus হয়।
- 375px mobile ও 1440px desktop viewport-এ horizontal overflow পাওয়া যায়নি।
- Test: 20/20 passed; chat-page ESLint, TypeScript check, production build successful.
- Preview: `http://localhost:3001/chat`। Development process-এ অস্থায়ী `AUTH_SECRET` memory-তে দেওয়া হয়েছে; কোনো `.env.local` তৈরি বা Vercel secret pull করা হয়নি।
- Local environment-এ provider API key নেই; তাই UI preview চলে, কিন্তু AI উত্তর পেতে পরে `.env.local`-এ owner-এর provider key যোগ করতে হবে।
- কোনো commit, GitHub push বা deployment করা হবে না। UI দেখার পর ব্যবহারকারীর পছন্দ/অনুমতি না পাওয়া পর্যন্ত local worktree-তেই থাকবে।

## পরবর্তী কাজ / সিদ্ধান্ত

- [x] ব্যবহারকারীর local preview feedback নেওয়া
- [x] ব্যবহারকারীর design confirmation অনুযায়ী homepage-এ provider, assistant ও agent artwork যোগ
- [x] অনুমতি পাওয়ার পর final UI changes commit/push করার নির্দেশনা পাওয়া
- [x] commit/push সম্পন্ন করে worktree clean নিশ্চিত করা

## Homepage design update — 29-11-26

- Provider cards-এ Gemini, Grok ও OpenRouter-এর আলাদা brand mark এবং low-brightness, local SVG artwork যোগ।
- Assistant ও autonomous agent cards-এ low-brightness artwork, নিজস্ব mark এবং সংক্ষিপ্ত feature description যোগ।
- Autonomous agent copy-তে approved tools ও explicit approval-এর সীমা স্পষ্ট রাখা হয়েছে।
- Dashboard navigation ও existing routes বজায় রেখে responsive dark homepage update।
- Browser-এ homepage render হয়েছে; 375px mobile viewport-এ horizontal overflow পাওয়া যায়নি।
- Homepage ESLint, TypeScript check ও `git diff --check` পাস করেছে।
- কোনো remote image বা package dependency যোগ করা হয়নি।
