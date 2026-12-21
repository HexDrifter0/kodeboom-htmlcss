# Architecture

## Files

- `src/engine.ts`: no dependencies. `parse()` builds a small DOM tree from the learner's HTML and reports findings (`unclosed-tag`, `stray-close`, `unknown-tag`, `unclosed-attr`, `missing-alt`, `unclosed-comment`). `lintCss()` checks every `<style>` block (`css-brace`, `css-colon`, `css-semicolon`, `css-unknown-prop`, `css-empty`, `css-no-unit`, `css-bad-value`, `css-selector`). `query()` / `matches()` handle tag, class, id, attribute, descendant and child selectors. `style()` computes a property with the cascade: specificity, source order, `!important`, inline `style=""`, inheritance, and `@media (max/min-width)` for a given viewport width. `deadSelectors()` gives `css-no-match` (a selector that hits nothing, the classic silent CSS bug). `analyze()` returns `{ doc, findings }`.
- `src/levels.ts`: the 13 levels. Each has lesson text, a "break" stage (check that the learner caused the expected finding) and a "fix" stage (goal check on the parsed page and computed styles). Nudges say what is still missing.
- `src/errors.ts`: `friendly()` turns a finding into a friendly title and hint (from the language pack) plus `REAL`, the short technical label, kept in English in every language on purpose.
- `src/preview.ts` + `public/preview.html`: the preview frame. Built separately (`vite.worker.config.ts`) to `dist/preview.js`.
- `src/progress.ts`: localStorage state, export, sanitized import.
- `src/theme.ts`, `src/theme.css`, `public/theme-boot.js`: the shared Kodeboom theme system (same as the hub).
- `src/main.ts`: UI. Plain `<textarea>` with a line gutter, all DOM via `createElement` / `textContent`. Run = `analyze()` (synchronous, no worker) + post the code to the preview.

## Why our own engine

Browsers silently fix broken HTML and drop bad CSS, so a real render can't tell the learner what went wrong. The engine finds the mistake, points at the line, and lets checks run the same way in tests and in the browser. The real render is only for looking at.

## Security model

| Layer | What it does |
| --- | --- |
| Sandboxed iframe | `sandbox="allow-scripts"` without `allow-same-origin`: opaque origin, no access to the page, its storage or cookies. |
| Frame CSP | `/preview.html` gets `script-src 'self'` (only `preview.js`), `style-src 'unsafe-inline'` (the learner's CSS), `img-src 'self' data:`, no `connect-src`, `frame-ancestors 'self'`. Learner scripts and `on…` handlers can't run. |
| Sanitizing | `preview.js` also strips `script`, `iframe`, `object`, `embed`, `base`, `link`, `meta`, `form`, `on…` attributes and `javascript:` URLs, and stops link navigation. |
| Messaging | The page only accepts `preview-ready` from its own frame; the frame only accepts `render` from its parent, max 100 kB. |
| Page CSP | `default-src 'none'`, no `unsafe-*`, `frame-src 'self'`, `frame-ancestors 'none'`. |
| Import | Progress JSON is validated and unknown keys dropped. |

`test/headers.test.ts` fails CI if either CSP loosens.

## UI languages (i18n)

The UI speaks es, en, pt (Brazil), fr, de and it. Spanish is the source text.

- `src/i18n.ts` picks the language: `?lang=xx` in the URL, then the saved choice (`localStorage["kodeboom:lang"]`), then the browser language, then English. It is copied as-is into every course site.
- `public/theme-boot.js` sets `<html lang>` before first paint and hides the page for at most 1.5 s while the text is swapped, so there is no flash of Spanish.
- `src/locales/<id>.ts` holds one pack per language. Tests check that every pack has every key and the same `{placeholders}` as Spanish.
- Links between sites carry `?lang=`, so the choice follows the learner from the hub to a course.
- SEO: Spanish is the canonical URL; other languages are `?lang=xx`. `hreflang` alternates (plus `x-default`) are in the HTML, and `applyMeta` sets title, description, `og:locale` and canonical per language.
### Courses

Level text lives in the language packs. Code inside levels (starter pages, class and id names, texts the checks look for) is written in Spanish and translated with a per-language code-word map (`tok()` / `W()`); the same map is applied to the selectors the checks use, so every level stays solvable. A test runs every level solution through every language. HTML/CSS keywords never get translated.

## Tests

`test/errors.test.ts` covers every engine finding, the cascade, friendly messages and progress import. `test/levels.test.ts` proves every level's break step really breaks, every reference fix passes and a wrong one doesn't, in every language. `test/headers.test.ts` guards the CSPs.

## Pre-release security review

Backfilled on 2026-12-21 with DeepSeek (a different AI from the one that built it), against 12 points: secrets, headers/CSP, CORS, rate limits, upload limits, deps, debug off, private files, sandbox escape/input validation, XSS, storage/privacy, CI security.

Result: no FAIL (10 PASS, 2 NA). CI actions pinned to commit SHAs, audit at moderate.
