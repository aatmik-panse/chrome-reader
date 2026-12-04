# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository Layout

- `book-reader-extension/` — **Instant Book Reader**, a Chrome MV3 extension that replaces the New Tab page with an EPUB/PDF/TXT reader. React 19 + TypeScript + Tailwind 4 + Vite 8.
- `archive/` — Legacy projects (`book-reader-api`, `book-reader-mac`, `Flipside`) and old release archives. Ignore unless explicitly asked.

The extension runs completely offline and has no backend, no sign-in, and no cloud sync.

## Common Commands

### Extension (`book-reader-extension/`)
```bash
npm run dev          # Vite dev server (rarely useful — extension runs as new-tab override)
npm run build        # Build to dist/ — load this folder as unpacked extension at chrome://extensions
npx tsc --noEmit     # TypeScript type check
npm test             # vitest run (jsdom env, fake-indexeddb)
npm run test:watch   # vitest watch mode
npx vitest run tests/themes/cascade.test.ts   # run a single test file
npx vitest run -t "preset name"               # filter by test name
```

The build emits two entry points (see `vite.config.ts`): `src/newtab/index.html` (the React app) and `src/background/service-worker.ts` → `service-worker.js` at the dist root. Vite copies `public/` (manifest, pdf.js, pdf.js worker, icons) into `dist/`.

## Architecture

### Extension data flow

The extension is a single-page React app rendered into the new-tab override. Books and user data live in **IndexedDB** (`book-reader` DB via `idb`); preferences, positions, and optional BYOK keys live in `chrome.storage.local`. Books are content-addressed by SHA-256 of the file bytes (`computeFileHash` in `src/newtab/lib/storage.ts`, backed by Web Crypto `crypto.subtle.digest`) — the hash is the primary key everywhere (positions, highlights, vocab, AI cache).

Top-level orchestration is in `src/newtab/App.tsx`, which composes a set of hooks that own each domain:

- `useBook` — library, current book, parse pipeline (calls `lib/parsers/{epub,pdf,txt}.ts`)
- `usePosition` — local position with debounced `chrome.storage.local` writes (`pos_<hash>`)
- `useByok` / `useAI` — routes prompts through `lib/ai/router.ts` directly to the configured BYOK provider (`openai|anthropic|google|openrouter`). Keys live in `chrome.storage.local`; see `lib/ai/byok-cache.ts`, `lib/ai/byok-helpers.ts`, and `tests/byok/`.
- `useHighlights`, `useVocab`, `useBookmarks` — local IndexedDB / storage state with zero backend calls
- `useTheme` — applies CSS variables from `lib/themes/apply.ts`; presets in `lib/themes/presets.ts`; user can build custom themes via `components/settings/ThemeBuilder.tsx`
- `usePanelState` — left/right resizable rail+panel state
- `useSelection` — text-selection toolbar state across EPUB/PDF/TXT views

### Background service worker

`src/background/service-worker.ts` is minimal: it watches `chrome.tabs.onUpdated` only to redirect Dia browser's internal `chrome://start-page/` URL to the extension's New Tab page. It never redirects `chrome://newtab/`, stores no URLs, and makes zero network requests.

### Reader rendering

Three formats, three render paths — kept separate on purpose:
- **EPUB**: `epubjs` → flattened to chapters with sanitized HTML (`lib/parsers/sanitize.ts` via DOMPurify); rendered via React-managed `.prose-reader`. TOC quality has fallback heuristics (`lib/parsers/epub-toc-fallback.ts`, `toc-quality.ts`).
- **PDF**: `pdf.js` 3.x loaded from `public/pdf.min.js` + `public/pdf.worker.min.js` (CSP forbids `unsafe-eval`). The PDF subtree under `components/pdf/` has `PdfViewer.tsx` with `PdfSingleView`, `PdfContinuousView`, `PdfSpreadView`, and `PdfThumbnailStrip`. Theme recolor uses `lib/themes/pdfThemeFilter.ts`.
- **TXT**: chunked in-memory.

Highlights use a content-addressed anchor scheme (`lib/highlights/anchor.ts`) — they store the surrounding text + offset rather than DOM ranges, so they survive re-renders and reflows. PDF highlights anchor against the per-page `.textLayer`; EPUB/TXT anchor against `.prose-reader`.

### Manifest & permissions

`public/manifest.json` is MV3. The extension overrides `newtab`, requests `storage` and `tabs`, runs the minimal service worker, and declares host permissions for the four AI providers + dictionary + Google TTS. UI fonts (`DM Sans` and `Space Mono`) are bundled locally via `@fontsource` so opening a New Tab makes zero outbound network requests.

## Design system

UI must follow the **Clay design system** (warm cream background, oat borders, hard-offset hover shadows, no cool grays, no blur shadows). Full spec: `.cursor/rules/clay-design-system.mdc`. Buttons use `.clay-btn-solid` / `.clay-btn-white`; cards use `.clay-card`; uppercase labels use `.clay-label`. Themes that follow this system are in `src/newtab/themes.css` and `lib/themes/presets.ts`.

## Testing notes

- Vitest config: `jsdom` env, globals on, setup at `tests/setup.ts` (loads `@testing-library/jest-dom` and `fake-indexeddb`).
- Test files are colocated by domain under `tests/` (not next to source). Convention: `tests/<domain>/<file>.test.ts(x)`.
- The setup file polyfills IndexedDB, so storage-layer tests run as integration tests against the real `idb` API.
