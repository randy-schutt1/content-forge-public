# Content Forge

> Your Content. Your Strategy. Maximized.

A private, dark-mode **content strategy & marketing command center** — plan, generate, organize, schedule, analyze, and improve content across platforms. Not a generic scheduler: a content *intelligence & execution* system built around hooks, pillars, trends, creator inspiration, pain points, visual frameworks, offers, and CTAs.

Built per the BRD / FRD / Technical Requirements and the 18 design references in `Design/`.

---

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 15 (App Router, Server Components, Server Actions) |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS v4 (CSS-first theme tokens) |
| Backend | Supabase (Postgres + Auth + Storage) — dedicated `content_forge` schema |
| Drag & drop | dnd-kit |
| Charts | Recharts |
| Icons | lucide-react · Dates | date-fns · Validation-ready | Zod |
| Deploy target | Vercel |

---

## Quick start

```bash
npm install
npm run dev          # http://localhost:3000  (start.sh uses :3210)
# or:  ./start.sh         (dev)   |   ./start.sh prod   (build + start)
```

**No Supabase setup is required to run locally.** The app ships with a file-backed dev data store (`.data/forge.json`) seeded with realistic demo data, so every screen and CRUD flow works immediately. Sign in on the login screen with any email/password (it's a private single-user app in local mode).

### Scripts
```bash
npm run dev        # dev server
npm run build      # production build (passes clean)
npm run start      # serve production build
npm run lint       # eslint
npm run typecheck  # tsc --noEmit (passes clean)
```

---

## The 18 screens

| # | Screen | Route | Highlights |
|---|---|---|---|
| 1 | Login / Access | `/login` | Split brand panel, Supabase-ready auth, route protection |
| 2 | Dashboard | `/dashboard` | KPIs, today's schedule, pipeline, trends, needs-attention, perf snapshot |
| 3 | Content Calendar | `/calendar` | Month grid + list, **drag-and-drop scheduling**, unscheduled rail, filters |
| 4 | Content Detail | `/content/[id]` | Full editor (hook/script/caption/OST/hashtags/CTA), **autosave**, score, integrity, related |
| 5 | Content Library | `/content` | Sortable table, checkbox filters, search, **bulk actions**, archive/restore, pagination |
| 6 | Mashup Builder | `/mashup` | Combine ingredients → generated idea → save to library (real content row) |
| 7 | Hook Library / Lab | `/hooks` | Table + detail panel, hook types, emotional drivers, variations, performance |
| 8 | Pillars / Topics / Pain Points | `/pillars` | Master-detail with tabbed Topics / Pain Points / Objections CRUD |
| 9 | Swipe File / Inspiration Vault | `/swipe-file` | Card grid, link capture (non-blocking), why-it-works, detail drawer |
| 10 | Creator / Influencer Tracker | `/creators` | Sortable table, status/priority/platform filters, bulk |
| 11 | Creator Profile | `/creators/[id]` | Audience stats, top posts, common hooks/formats/patterns, autosave notes |
| 12 | Trends / Market Signals | `/trends` | Table + detail, momentum/relevance, content-opportunity → create content |
| 13 | Insights | `/insights` | Aggregated analytics, charts, top hooks/pillars/formats, gaps, repurpose |
| 14 | Visual Frameworks Library | `/frameworks` | Card grid, steps, difficulty/effort, detail drawer |
| 15 | Campaign Builder | `/campaigns`, `/campaigns/[id]` | Campaign cards + **dnd post sequencing**, summary, targets |
| 16 | Series Builder | `/series`, `/series/[id]` | Series cards + **dnd part sequencing**, progress tracker, autosave notes |
| 17 | Performance Tracking | `/performance` | Manual metric entry, totals, charts, sortable results |
| 18 | Brand Voice / Settings | `/settings/brand-voice`, `/settings` | **Autosave** brand voice; account + data management |

Plus reusable systems: app shell (sidebar + topbar + mobile drawer/bottom-nav), global search, checkbox filter drawers, bulk action bar, status pills, score rings, autosave indicator, toast notifications, and full empty/loading/error states.

---

## Architecture

```
app/(auth)/login            – public auth route
app/(app)/*                 – protected screens (middleware-gated)
components/ui/*             – design system primitives (Button, Card, Badge, Modal, Table bits…)
components/layout/*         – sidebar, topbar, mobile nav, page header
components/<feature>/*      – per-screen client components
lib/                        – types, constants, nav, utils, autosave hook
lib/data/                   – seed dataset, dev store, repository (CRUD boundary)
lib/supabase/               – browser + server clients (content_forge schema)
server/queries.ts           – read aggregations (dashboard, insights, lookups)
server/actions/*            – server actions (generic CRUD + auth)
supabase/migrations/*       – full schema, enums, RLS, triggers, indexes, storage
```

**Data-access boundary.** Every screen reads through `lib/data/repo.ts` and mutates through `server/actions/crud.ts`. These are thin, typed wrappers, so the storage backend swaps without touching any screen.

---

## Switching to Supabase (production)

The local file store is **dev/demo persistence** (the filesystem is ephemeral on Vercel). For production, point the app at Supabase:

1. **Create a Supabase project** and run the migrations in `supabase/migrations/` (via `supabase db push`, or paste into the SQL editor in order: `0001…`, then `0002…`). This creates the dedicated `content_forge` schema with all tables, enums, `updated_at` triggers, indexes, RLS policies (owner-only `user_id = auth.uid()`), storage buckets, and a signup trigger that provisions a profile + default workspace.

2. **Set environment variables** (`.env.local`, and in Vercel):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   SUPABASE_SERVICE_ROLE_KEY=...        # server-only, never exposed to the browser
   NEXT_PUBLIC_APP_URL=https://your-domain
   # optional AI (provider-agnostic via OpenRouter):
   AI_PROVIDER=openrouter
   AI_API_KEY=...
   ```
   `isSupabaseConfigured()` (in `lib/supabase/config.ts`) flips the app to Supabase automatically once URL + anon key are present. Set `CONTENT_FORGE_USE_LOCAL_STORE=true` to force the local store even when env is set.

3. **Wire the repository to Supabase.** `lib/supabase/server.ts` / `client.ts` are ready and scoped to `content_forge`. Replace the in-`repo.ts` store calls with `supabase.schema('content_forge').from(<table>)…` — column names map 1:1 to the SQL and to `lib/types.ts`, so it's a mechanical swap behind the existing function signatures. (See "Deferred / next steps".)

4. **Configure Supabase Auth** redirect URLs and swap the cookie set in `server/actions/auth.ts` for `supabase.auth.signInWithPassword`.

---

## What's complete ✅

- All **18 screens** implemented, routed, and rendering real data (verified: every route returns 200 with live content).
- **Real CRUD** for every major entity (create / edit / archive / restore / soft-delete) with optimistic UI + persistence — not mock-only.
- **Dual backend, gated by `isSupabaseConfigured()`**: the repository (`lib/data/repo.ts`) reads/writes the dedicated `content_forge` Postgres schema when Supabase env is set (stamping `user_id`/`workspace_id` for RLS), and falls back to the zero-setup local file store otherwise. Same typed signatures either way; `server/queries.ts` aggregations run on both.
- **Real Supabase Auth**: `signInWithPassword` / `signUp` / `signOut`, `getCurrentUser()` resolves `auth.getUser()` → `content_forge.profiles` + workspace, and `middleware.ts` runs the `@supabase/ssr` session-refresh pattern (with the local cookie gate as fallback).
- **OpenRouter AI** (server-side, key never exposed): Mashup idea generation, "Generate Script" + "Improve Hook" in Content Detail — all brand-voice-aware with ethical guardrails, logged to `content_forge.ai_generations`, and gracefully falling back to deterministic drafts when no key is set.
- **Link metadata extraction** (`/api/metadata/extract`): OpenGraph/meta parsing with platform detection, wired into Swipe File + Trends capture as non-blocking prefill (manual fields always editable).
- **Media uploads** (`components/ui/file-uploader.tsx` + `server/actions/upload.ts`): Supabase Storage (public thumbnails / private assets, owner-scoped paths) with a base64 data-URL fallback locally — wired into Content Detail, Swipe File, Frameworks, and Creator forms.
- **Import / Export**: full workspace JSON backup download + validated merge-by-id import in Settings.
- **Autosave** (debounced, `idle/unsaved/saving/saved/error`) on Content Detail, Brand Voice, Series/Creator notes.
- **Drag-and-drop**: calendar scheduling, campaign + series sequencing — all persisted.
- **Search, sortable headers, checkbox filters, bulk actions, pagination, archive/restore** across table screens.
- **Full Supabase schema** committed: dedicated `content_forge` schema, enums, RLS, triggers, indexes, storage buckets, signup trigger.
- **Responsive** (desktop sidebar / mobile drawer + bottom nav), production **build + typecheck + lint pass** (lint = warnings only).

## Deployed 🚀

Live on Vercel (project `content-forge`, team `brightwaveai-7821`):

- **Production:** https://content-forge-kappa.vercel.app
- Build: Next.js 15.5.19 (patched — Vercel blocks vulnerable Next versions).
- Env vars (Supabase URL + publishable key, `CONTENT_FORGE_ACCOUNTS`, `CONTENT_FORGE_SWITCH_PASSWORD`, AI provider/model) are set for **Production** in Vercel. NEXT_PUBLIC vars are baked at build, so re-set + redeploy if they change.
- **Vercel Authentication (Deployment Protection) is OFF** so the app's own login is the gate. Re-enable in Project → Settings → Deployment Protection if you want an extra SSO wall.
- Redeploy with `vercel deploy --prod --yes` from the project root (no git required — the CLI uploads the dir, respecting `.vercelignore`).

> ⚠️ **Security:** the app is now public and both accounts share the password `<your password>`. Change each account's password in Supabase → Authentication → Users, and update `CONTENT_FORGE_SWITCH_PASSWORD` (Vercel env + `.env.local`) to match, then redeploy.

## Live Supabase backend 🟢

Content Forge is wired to a **real Supabase project** (your own project) using the isolated `content_forge` schema alongside the other apps in that DB.

- Schema, RLS (24 owner-only policies), `updated_at` triggers, indexes, signup trigger, and the 4 storage buckets are applied.
- The schema is exposed to PostgREST via `alter role authenticator set pgrst.db_schemas = 'public, graphql_public, masjid, jasad, content_forge'` (appended — the other apps' schemas were preserved).
- **One unified workspace** (password `<your password>`):
  - `owner@example.com` → **Deen & the Future** — the merged brand. The former TCTHH workspace ("The Creator Through Human History") was migrated into it on 2026-07-07 via `scripts/merge-workspaces.mjs` (backups in `scripts/backups/`, git-ignored); `second@example.com` still exists but is dormant pending cleanup.
- Verified end-to-end: real `signInWithPassword` → `/dashboard`, SSR reads through RLS, a UI-created content item persisted with the correct `user_id` (then cleaned up).
- Env lives in `.env.local` (gitignored): `NEXT_PUBLIC_SUPABASE_URL` + the publishable key. No service-role key is needed at runtime. To return to the zero-setup local store, set `CONTENT_FORGE_USE_LOCAL_STORE=true`.

> Note: this is a shared DB. When changing exposed schemas, always **append** to the existing list — never overwrite it.

## Copycat pipeline 🧬

Consolidated from the archived `copycat-content-os` repo (2026-07-07). Prime rule: **principles, not plagiarism** — extract structure and strategy from studied creators, generate from scratch in the brand voice, never reproduce their wording.

- **Extract** — Creators → creator page → Posts → *Import from URL* (or `POST /api/extract`): pulls a creator's Instagram posts into `creator_posts`. Apify path (`APIFY_TOKEN`) works everywhere including Vercel; the local yt-dlp + Whisper path (`CONTENT_FORGE_LOCAL_EXTRACT=true`, dev only) also produces transcripts. Deterministic derivations (hook, CTA keyword, hashtags, "day N") live in `lib/pipeline/parse.ts`.
- **Analyze** — creator page → Playbook tab → *Analyze corpus*: the creator's whole corpus becomes a one-page playbook of transferable principles (`playbooks` table). Cooper Simson (154 reels, full transcripts) and Mariah Brunner (416 reels) are pre-imported with playbooks + plans via `scripts/import-copycat-research.mjs`.
- **Generate** — Mashup Builder → *Guarded Drafts*: brand voice + pinned strategy docs + selected playbooks → N original drafts saved to the Content Library. Every draft (and every `generateScript`/`generateMashupIdea` call) passes a deterministic anti-plagiarism check (`lib/pipeline/similarity.ts`: trigram Jaccard ≥ 0.45 or a 7+-word verbatim run) with one automatic regeneration; survivors are stamped on the content item's integrity notes.
- **Strategy** — the `/strategy` page holds the pinned Deen & the Future brand profile + strategy, per-creator success plans/findings/overlays, and the pipeline best-practice specs (`strategy_docs` table). Per-creator plans also render on that creator's Plan tab.

## Deferred / next steps 🔜
- **Integrity Review engine** and a dedicated **Repurpose** flow (status/notes + AI scaffolding exist; a one-click review/repurpose action is the next layer).
- **Global ⌘K command palette** (search currently routes to `/content?q=`) and **saved views**.
- **Week/Day calendar views** + right-side selected-item drawer + conflict warnings (Month + List shipped).
- Normalized `tags`/`record_tags`, `content_assets`/`content_links` tables, automated social metric syncing, realtime collaboration, and a Playwright/unit test suite remain post-MVP per the TRD roadmap.

---

## Notes

- Seed/demo data lives in `lib/data/seed.ts` and is clearly isolated and replaceable. Use **Settings → Reset to demo data** to restore it.
- The dev store file (`.data/forge.json`) is gitignored.
