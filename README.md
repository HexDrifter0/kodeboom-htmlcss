# Kodeboom HTML/CSS

**Aprende HTML y CSS rompiendo webs.** 12 niveles + tu tarjeta de jugador como proyecto final. Gratis, sin cuentas, en tu navegador.

Live: https://kodeboom-htmlcss.pages.dev · Roadmap: https://kodeboom.pages.dev

Every level has two steps:

1. **Rómpelo 💥:** you get a working page and a challenge to break it in a specific way. Browsers never complain about broken HTML or CSS (they guess and move on), so Kodeboom finds the mistake itself and explains it "de colega a colega", with the real technical name next to it.
2. **Arréglalo 🔧:** you fix it and hit a goal that is checked automatically by reading your HTML and computing your CSS.

Levels: tags, lists, links, images and alt, first CSS, classes and ids, the box model, typography, the cascade and specificity, flexbox, grid, responsive with `@media`, and the final project **your player card**.

## How it works

Your code is checked by a small engine written for this site (`src/engine.ts`): an HTML parser that reports unclosed tags, stray closing tags, unknown tags, open quotes and missing `alt`; a CSS linter for braces, colons, semicolons, unknown properties, missing units and bad values; and a mini cascade (specificity, `!important`, inline styles, inheritance, `@media` width) to check goals like "this paragraph is navy". It is deterministic and fully tested.

The live preview is a real browser render inside a sandboxed iframe with an opaque origin and its own CSP: your `<script>` tags and `on…` handlers never run, and links don't navigate. Nothing is sent to a server.

## Run it

```bash
bun install
bun run dev
bun run check   # typecheck + tests + build
```

## Languages

The site is available in Español, English, Português (BR), Français, Deutsch and Italiano. It picks your browser language and remembers your choice. Add `?lang=en` (or pt, fr, de, it) to any link to force one.

## License

MIT. Part of Kodeboom by HexDrifter.
