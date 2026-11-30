# Editgoo (FileCraft) — notes for Claude

Live site: https://www.editgoo.com. Repo: github.com/Irtizamazhar/File-craft. Deployed on Hostinger (Node app, `output: 'standalone'`).

## Stack
- Next.js 15 (App Router) + React 18 + TypeScript 5.8. No Tailwind: global CSS in `app/*.css` plus CSS modules.
- MySQL (mysql2) for accounts, sessions, contact and activity only. Files are never stored.
- Most tools process files in the browser (pdf-lib, pdf.js, PDFium, ONNX Runtime Web, Tesseract.js, Mediabunny, gifenc, JSZip, ExcelJS).
- Server routes live in `app/api/*` and `app/api/tools/*`; shared helpers in `lib/http.ts`, `lib/rate.ts` (per-process throttle), `lib/auth.ts` (`validOrigin`).

## Commands
- `npm run dev` (port 3000; project tests use `npx next dev -p 3100`)
- `npm run build` (copies engines to `public/engines`, then `next build` into `.next-production`; start with `npx next start -p 3101`)
- `npm run typecheck`, `npm run lint`, `npm test` (node --test tests/*.test.mjs), `npm run test:browser` (Playwright; on this machine use system Chrome, see memory notes)
- Every build/dev run rewrites `next-env.d.ts`; restore the committed version afterwards.

## Folder structure
- `app/<slug>/page.tsx` — one route per standalone tool. `app/tools/[slug]` — catalog tools (`catalog/tools.json` + `lib/browser-engine.ts`).
- `lib/directory.ts` — the All Tools directory (catalog + utilities + everyday tools + new tools). `app/sitemap.ts`, `app/llms.txt/route.ts` and `lib/analytics.ts` read the registries.
- `lib/everyday-tools/` + `components/everyday-tools/` — the 20 tools added 2026-11-28 (`ToolPage`, `tools.module.css`, `FileDrop`, `client-utils`).
- `lib/new-tools/` + `components/new-tools/` — the 37 tools added 2026-11-30 (see PROGRESS.md):
  - `lib/new-tools/registry.ts` — slug, name, short description, category, keywords (light; used client-side by the directory).
  - `lib/new-tools/content/<slug>.ts` — page title, meta description, H1, guide, how-to steps, FAQs, related tools (server-only).
  - `components/new-tools/NewToolPage.tsx` — shared page layout + `newToolMetadata(slug)` (canonical, Open Graph, JSON-LD).
  - `components/new-tools/<slug>/` — the tool's client component(s); pure logic in `lib/new-tools/<slug>.ts` (unit tested).
  - `app/api/tools/<slug>/route.ts` — server routes for the crawler tools (sitemap generator, broken link checker); shared server code in `lib/new-tools/server/`, shared client code in `components/new-tools/web-crawl/`.

## How to add a new tool
1. Add an entry to `lib/new-tools/registry.ts` (keep search keywords free of: typing, wpm, bandwidth, repair, ocr, "remove"+"background", "merge"+"pdf").
2. Add `lib/new-tools/content/<slug>.ts` and import it in `lib/new-tools/content/index.ts`.
3. Add an icon in `components/new-tools/icons.ts`.
4. Create `app/<slug>/page.tsx`:
   ```tsx
   import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
   import MyTool from '@/components/new-tools/<slug>/MyTool';
   const slug='<slug>';
   export const metadata=newToolMetadata(slug);
   export default function Page(){return <NewToolPage slug={slug}><MyTool/></NewToolPage>;}
   ```
5. Build the tool as a `'use client'` component using the classes in `components/everyday-tools/tools.module.css`; load heavy libraries with `await import(...)` inside handlers/effects so other pages are not affected.
6. The sitemap, directory, analytics and llms.txt pick the tool up from the registry. Run `npm test` (tests/new-tools.test.mjs checks the wiring).

## Rules
- **Never modify existing tools** (their pages, components, logic, URLs, metadata or behaviour) when adding new ones. Shared files get only the smallest backward-compatible addition, documented in PROGRESS.md.
- Do not redesign the UI, change existing SEO/canonicals, upgrade or remove dependencies, or touch auth/database code for tool work.
- Only commercial-safe licences (no AGPL, no non-commercial model weights). Report new packages and licences.
- API keys are server-side env vars only (never `NEXT_PUBLIC_`). Without a key, the tool says it is not configured; never fake results.
- No git commits, pushes or deploys unless the user asks. When asked, commit straight to `main` and leave `tests/` and `next-env.d.ts` uncommitted.
