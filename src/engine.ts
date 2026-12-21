// A small, dependency-free HTML + CSS engine for the course.
// - parse(): forgiving HTML tree builder that also notes mistakes (browsers stay silent, we don't).
// - lintCss(): finds the CSS mistakes beginners make.
// - Styles: a light cascade (specificity, order, !important, inline, inheritance, @media width).
// Runs the same in the page and in tests, so checks never depend on a real renderer.

export interface Finding {
  kind: string;
  line?: number;
  vars: Record<string, string>;
}

export interface El {
  tag: string;
  attrs: Record<string, string>;
  children: Node[];
  parent: El | null;
  line: number;
}
export type Node = El | { text: string };
export const isEl = (n: Node): n is El => 'tag' in n;

const VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' '));
const OPTIONAL_CLOSE = new Set('li p td th tr option dt dd html head body tbody thead colgroup'.split(' '));
export const KNOWN_TAGS = new Set(
  ('html head body title meta link style script main header footer nav section article aside div span p a img figure figcaption ' +
    'h1 h2 h3 h4 h5 h6 ul ol li dl dt dd strong em b i u small mark code pre blockquote br hr button input label form select option textarea ' +
    'table thead tbody tr td th caption video audio source picture iframe canvas svg path time abbr sub sup details summary noscript template').split(' '),
);

const lineAt = (src: string, i: number) => src.slice(0, i).split('\n').length;

export interface Doc {
  root: El;
  styles: { css: string; line: number }[];
  findings: Finding[];
}

export function parse(src: string): Doc {
  const root: El = { tag: '#root', attrs: {}, children: [], parent: null, line: 1 };
  const stack: El[] = [root];
  const findings: Finding[] = [];
  const styles: { css: string; line: number }[] = [];
  const top = () => stack[stack.length - 1];
  let i = 0;
  while (i < src.length) {
    const lt = src.indexOf('<', i);
    if (lt < 0) {
      addText(src.slice(i));
      break;
    }
    if (lt > i) addText(src.slice(i, lt));
    if (src.startsWith('<!--', lt)) {
      const end = src.indexOf('-->', lt + 4);
      if (end < 0) {
        findings.push({ kind: 'unclosed-comment', line: lineAt(src, lt), vars: {} });
        break;
      }
      i = end + 3;
      continue;
    }
    if (src[lt + 1] === '!' || src[lt + 1] === '?') {
      const end = src.indexOf('>', lt);
      i = end < 0 ? src.length : end + 1;
      continue;
    }
    const close = src[lt + 1] === '/';
    const nameM = /^[a-zA-Z][a-zA-Z0-9-]*/.exec(src.slice(lt + (close ? 2 : 1)));
    if (!nameM) {
      addText('<');
      i = lt + 1;
      continue;
    }
    const tag = nameM[0].toLowerCase();
    const line = lineAt(src, lt);
    // scan the tag, respecting quotes
    let j = lt + (close ? 2 : 1) + nameM[0].length;
    const attrs: Record<string, string> = {};
    let badQuote = false;
    for (;;) {
      while (j < src.length && /\s/.test(src[j])) j++;
      if (j >= src.length) break;
      if (src[j] === '>') break;
      if (src[j] === '/' && src[j + 1] === '>') {
        j++;
        break;
      }
      const an = /^[^\s=>/"']+/.exec(src.slice(j));
      if (!an) {
        j++;
        continue;
      }
      const name = an[0].toLowerCase();
      j += an[0].length;
      while (/[ \t]/.test(src[j] ?? '')) j++;
      if (src[j] === '=') {
        j++;
        while (/[ \t]/.test(src[j] ?? '')) j++;
        const q = src[j];
        if (q === '"' || q === "'") {
          const endQ = src.indexOf(q, j + 1);
          const val = endQ < 0 ? src.slice(j + 1) : src.slice(j + 1, endQ);
          if (endQ < 0 || /[<>\n]/.test(val)) badQuote = true;
          if (endQ < 0) {
            j = src.length;
            attrs[name] = val;
            break;
          }
          attrs[name] = val;
          j = endQ + 1;
        } else {
          const v = /^[^\s>]*/.exec(src.slice(j))![0];
          if (/["']/.test(v)) badQuote = true;
          attrs[name] = v;
          j += v.length;
        }
      } else attrs[name] = '';
    }
    i = j + 1;
    if (badQuote) findings.push({ kind: 'unclosed-attr', line, vars: { tag } });
    if (!KNOWN_TAGS.has(tag)) findings.push({ kind: 'unknown-tag', line, vars: { tag } });
    if (close) {
      const idx = stack.map((e) => e.tag).lastIndexOf(tag);
      if (idx <= 0) {
        findings.push({ kind: 'stray-close', line, vars: { tag } });
        continue;
      }
      for (let k = stack.length - 1; k > idx; k--) {
        if (!OPTIONAL_CLOSE.has(stack[k].tag)) findings.push({ kind: 'unclosed-tag', line: stack[k].line, vars: { tag: stack[k].tag } });
      }
      stack.length = idx;
      continue;
    }
    // implied closes: a new <li> closes an open <li>, block inside <p> closes the <p>
    if (tag === 'li' && top().tag === 'li') stack.pop();
    if (top().tag === 'p' && /^(p|div|ul|ol|h[1-6]|section|article|header|footer|nav|main|figure|table|form)$/.test(tag)) stack.pop();
    const el: El = { tag, attrs, children: [], parent: top(), line };
    top().children.push(el);
    if (tag === 'img' && !('alt' in attrs)) findings.push({ kind: 'missing-alt', line, vars: {} });
    if (VOID.has(tag)) continue;
    if (tag === 'style' || tag === 'script') {
      const endTag = src.toLowerCase().indexOf(`</${tag}`, i);
      const body = endTag < 0 ? src.slice(i) : src.slice(i, endTag);
      if (tag === 'style') styles.push({ css: body, line: lineAt(src, i) });
      el.children.push({ text: body });
      if (endTag < 0) {
        findings.push({ kind: 'unclosed-tag', line, vars: { tag } });
        break;
      }
      i = src.indexOf('>', endTag) + 1 || src.length;
      continue;
    }
    stack.push(el);
  }
  for (let k = stack.length - 1; k > 0; k--) {
    if (!OPTIONAL_CLOSE.has(stack[k].tag)) findings.push({ kind: 'unclosed-tag', line: stack[k].line, vars: { tag: stack[k].tag } });
  }
  for (const el of all(root)) if (el.attrs.style !== undefined) lintDecls(el.attrs.style, el.line, findings, false);
  for (const s of styles) findings.push(...lintCss(s.css, s.line));
  return { root, styles, findings };

  function addText(t: string) {
    const p = top();
    const last = p.children[p.children.length - 1];
    if (last && !isEl(last)) last.text += t;
    else p.children.push({ text: t });
  }
}

export function* all(e: El): Generator<El> {
  for (const c of e.children)
    if (isEl(c)) {
      yield c;
      yield* all(c);
    }
}
export function text(e: El): string {
  if (e.tag === 'style' || e.tag === 'script') return '';
  return e.children.map((c) => (isEl(c) ? text(c) : c.text)).join('').replace(/\s+/g, ' ').trim();
}

// ---------------- CSS ----------------
export const KNOWN_PROPS = new Set(
  ('color background background-color background-image background-size background-position background-repeat border border-top border-right border-bottom border-left ' +
    'border-color border-width border-style border-radius outline box-shadow text-shadow opacity margin margin-top margin-right margin-bottom margin-left ' +
    'padding padding-top padding-right padding-bottom padding-left width height min-width max-width min-height max-height box-sizing display ' +
    'position top right bottom left z-index overflow float clear visibility cursor transition transform animation filter ' +
    'font font-family font-size font-weight font-style line-height letter-spacing text-align text-decoration text-transform white-space word-break vertical-align ' +
    'list-style list-style-type flex flex-direction flex-wrap flex-grow flex-shrink flex-basis justify-content align-items align-content align-self gap row-gap column-gap order ' +
    'grid grid-template-columns grid-template-rows grid-template-areas grid-column grid-row grid-area place-items place-content object-fit aspect-ratio content accent-color').split(' '),
);
const LENGTH_PROPS = /^(margin|padding|width|height|min-width|max-width|min-height|max-height|top|right|bottom|left|gap|row-gap|column-gap|font-size|border-radius|border-width|letter-spacing|margin-\w+|padding-\w+)$/;
const DISPLAY = new Set('block inline inline-block flex inline-flex grid inline-grid none contents table list-item flow-root'.split(' '));

function lintDecls(body: string, line: number, out: Finding[], inRule = true) {
  void inRule;
  const parts = body.split(';');
  let ln = line;
  for (const raw of parts) {
    const here = ln;
    ln += (raw.match(/\n/g) ?? []).length;
    const d = raw.trim();
    if (!d) continue;
    const firstLine = here + (raw.slice(0, raw.indexOf(d[0])).match(/\n/g) ?? []).length;
    const c = d.indexOf(':');
    if (c < 0) {
      out.push({ kind: 'css-colon', line: firstLine, vars: { decl: d.split('\n')[0].slice(0, 40) } });
      continue;
    }
    const prop = d.slice(0, c).trim().toLowerCase();
    const value = d.slice(c + 1).trim();
    if (/[a-z-]+\s*:/i.test(value.replace(/url\([^)]*\)/g, ''))) {
      out.push({ kind: 'css-semicolon', line: firstLine, vars: { prop } });
      continue;
    }
    if (!prop.startsWith('--') && !/^-(webkit|moz|ms|o)-/.test(prop) && !KNOWN_PROPS.has(prop)) {
      out.push({ kind: 'css-unknown-prop', line: firstLine, vars: { prop } });
      continue;
    }
    const v = value.replace(/!important/i, '').trim().toLowerCase();
    if (!v) {
      out.push({ kind: 'css-empty', line: firstLine, vars: { prop } });
      continue;
    }
    if (LENGTH_PROPS.test(prop)) {
      const bad = v.split(/\s+/).find((t) => /^\d*\.?\d+$/.test(t) && Number(t) !== 0);
      if (bad && prop !== 'line-height') {
        out.push({ kind: 'css-no-unit', line: firstLine, vars: { prop, value: bad } });
        continue;
      }
    }
    if (prop === 'display' && !DISPLAY.has(v)) out.push({ kind: 'css-bad-value', line: firstLine, vars: { prop, value: v } });
  }
}

export interface Rule {
  selectors: string[];
  decls: { prop: string; value: string; important: boolean }[];
  media: { min?: number; max?: number } | null;
  order: number;
}

export function lintCss(css: string, startLine = 1): Finding[] {
  const out: Finding[] = [];
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
  let depth = 0;
  for (let i = 0; i < clean.length; i++) {
    if (clean[i] === '{') depth++;
    if (clean[i] === '}') {
      depth--;
      if (depth < 0) {
        out.push({ kind: 'css-brace', line: startLine + lineAt(clean, i) - 1, vars: { brace: '}' } });
        return out;
      }
    }
  }
  if (depth > 0) {
    const lastOpen = clean.lastIndexOf('{');
    out.push({ kind: 'css-brace', line: startLine + lineAt(clean, lastOpen) - 1, vars: { brace: '{' } });
    return out;
  }
  walk(clean, startLine, (sel, body, line, isAt) => {
    if (isAt) return;
    if (!sel.trim()) out.push({ kind: 'css-selector', line, vars: { sel: '' } });
    lintDecls(body, line, out);
  });
  return out;
}

// Walks top-level and @media blocks. cb(selector, body, line, isAtRule, media)
function walk(css: string, startLine: number, cb: (sel: string, body: string, line: number, isAt: boolean, media: Rule['media']) => void) {
  const rec = (s: string, base: number, media: Rule['media']) => {
    let i = 0;
    while (i < s.length) {
      const open = s.indexOf('{', i);
      if (open < 0) return;
      const sel = s.slice(i, open);
      let depth = 1;
      let k = open + 1;
      while (k < s.length && depth) {
        if (s[k] === '{') depth++;
        else if (s[k] === '}') depth--;
        k++;
      }
      const body = s.slice(open + 1, k - 1);
      const selTrim = sel.trim();
      const line = base + lineAt(s, open) - 1;
      if (selTrim.startsWith('@media')) {
        const min = /min-width\s*:\s*(\d+)px/.exec(selTrim);
        const max = /max-width\s*:\s*(\d+)px/.exec(selTrim);
        cb(selTrim, body, line, true, null);
        rec(body, line, { min: min ? Number(min[1]) : undefined, max: max ? Number(max[1]) : undefined });
      } else if (selTrim.startsWith('@')) cb(selTrim, body, line, true, null);
      else cb(selTrim, body, line, false, media);
      i = k;
    }
  };
  rec(css, startLine, null);
}

export function rules(doc: Doc): Rule[] {
  const out: Rule[] = [];
  let order = 0;
  for (const s of doc.styles) {
    const clean = s.css.replace(/\/\*[\s\S]*?\*\//g, '');
    walk(clean, s.line, (sel, body, _line, isAt, media) => {
      if (isAt) return;
      out.push({ selectors: sel.split(',').map((x) => x.trim()).filter(Boolean), decls: decls(body), media, order: order++ });
    });
  }
  return out;
}

export function decls(body: string): Rule['decls'] {
  return body
    .split(';')
    .map((d) => d.trim())
    .filter((d) => d.includes(':'))
    .map((d) => {
      const c = d.indexOf(':');
      const raw = d.slice(c + 1).trim();
      return { prop: d.slice(0, c).trim().toLowerCase(), value: norm(raw.replace(/!important/i, '')), important: /!important/i.test(raw) };
    });
}
export const norm = (v: string) => v.trim().toLowerCase().replace(/\s+/g, ' ').replace(/\s*,\s*/g, ', ').replace(/\(\s*/g, '(').replace(/\s*\)/g, ')');

// ---- selectors ----
type Compound = { tag?: string; id?: string; classes: string[]; attrs: { name: string; value?: string }[]; pseudo: string[] };
interface Sel {
  parts: { c: Compound; comb: ' ' | '>' | null }[];
}

function parseCompound(s: string): Compound | null {
  const c: Compound = { classes: [], attrs: [], pseudo: [] };
  const re = /(\*)|([a-zA-Z][\w-]*)|#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:=["']?([^"'\]]*)["']?)?\]|::?([\w-]+(?:\([^)]*\))?)/y;
  let i = 0;
  while (i < s.length) {
    re.lastIndex = i;
    const m = re.exec(s);
    if (!m) return null;
    if (m[2]) c.tag = m[2].toLowerCase();
    else if (m[3]) c.id = m[3];
    else if (m[4]) c.classes.push(m[4]);
    else if (m[5]) c.attrs.push({ name: m[5].toLowerCase(), value: m[6] });
    else if (m[7]) c.pseudo.push(m[7].toLowerCase());
    i = re.lastIndex;
  }
  return c;
}

export function parseSelector(s: string): Sel | null {
  const toks = s.trim().replace(/\s*>\s*/g, ' > ').split(/\s+/);
  const parts: Sel['parts'] = [];
  let comb: ' ' | '>' | null = null;
  for (const t of toks) {
    if (t === '>') {
      comb = '>';
      continue;
    }
    const c = parseCompound(t);
    if (!c) return null;
    parts.push({ c, comb: parts.length ? comb ?? ' ' : null });
    comb = null;
  }
  return parts.length ? { parts } : null;
}

export function specificity(s: string): number {
  const sel = parseSelector(s);
  if (!sel) return 0;
  let a = 0, b = 0, c = 0;
  for (const { c: k } of sel.parts) {
    if (k.id) a++;
    b += k.classes.length + k.attrs.length + k.pseudo.filter((p) => !p.startsWith('before') && !p.startsWith('after')).length;
    if (k.tag) c++;
    c += k.pseudo.filter((p) => p === 'before' || p === 'after').length;
  }
  return a * 10000 + b * 100 + c;
}

const cls = (e: El) => (e.attrs.class ?? '').split(/\s+/).filter(Boolean);
function matchCompound(e: El, c: Compound, state: Set<string>): boolean {
  if (c.tag && e.tag !== c.tag) return false;
  if (c.id && e.attrs.id !== c.id) return false;
  const k = cls(e);
  if (!c.classes.every((x) => k.includes(x))) return false;
  if (!c.attrs.every((a) => a.name in e.attrs && (a.value === undefined || e.attrs[a.name] === a.value))) return false;
  for (const p of c.pseudo) {
    if (p === 'first-child') {
      if (e.parent?.children.filter(isEl)[0] !== e) return false;
    } else if (p === 'last-child') {
      if (e.parent?.children.filter(isEl).at(-1) !== e) return false;
    } else if (p === 'before' || p === 'after') return false;
    else if (!state.has(p)) return false; // :hover etc. only when asked
  }
  return true;
}

export function matches(e: El, selector: string, state: Set<string> = new Set()): boolean {
  const sel = parseSelector(selector);
  if (!sel) return false;
  const rec = (el: El | null, idx: number): boolean => {
    if (!el || el.tag === '#root') return false;
    const part = sel.parts[idx];
    if (!matchCompound(el, part.c, state)) return false;
    if (idx === 0) return true;
    if (part.comb === '>') return rec(el.parent, idx - 1);
    for (let p = el.parent; p && p.tag !== '#root'; p = p.parent) if (rec(p, idx - 1)) return true;
    return false;
  };
  return rec(e, sel.parts.length - 1);
}

export function query(doc: Doc, selector: string): El[] {
  return [...all(doc.root)].filter((e) => selector.split(',').some((s) => matches(e, s.trim())));
}

const INHERITED = new Set('color font-family font-size font-weight font-style line-height text-align letter-spacing text-transform list-style list-style-type visibility cursor'.split(' '));

export interface StyleOpts {
  width?: number; // viewport width, default 1024
  state?: string[]; // e.g. ['hover']
}

// Final value of one property on one element (null = not set).
export function style(doc: Doc, e: El, prop: string, opts: StyleOpts = {}): string | null {
  const width = opts.width ?? 1024;
  const state = new Set(opts.state ?? []);
  const rs = rules(doc);
  let best: { imp: boolean; spec: number; order: number; value: string } | null = null;
  const consider = (imp: boolean, spec: number, order: number, value: string) => {
    if (!best || (imp && !best.imp) || (imp === best.imp && (spec > best.spec || (spec === best.spec && order >= best.order)))) best = { imp, spec, order, value };
  };
  for (const r of rs) {
    if (r.media && ((r.media.max !== undefined && width > r.media.max) || (r.media.min !== undefined && width < r.media.min))) continue;
    for (const s of r.selectors) {
      if (!matches(e, s, state)) continue;
      const spec = specificity(s);
      for (const d of r.decls) if (d.prop === prop) consider(d.important, spec, r.order, d.value);
    }
  }
  if (e.attrs.style !== undefined) for (const d of decls(e.attrs.style)) if (d.prop === prop) consider(d.important, 1e6, 1e6, d.value);
  const b = best as { value: string } | null;
  if (b) return b.value;
  if (INHERITED.has(prop) && e.parent && e.parent.tag !== '#root') return style(doc, e.parent, prop, opts);
  return null;
}

// Does any rule (in any state/media) set this property for this selector text?
export function ruleSets(doc: Doc, selectorPart: RegExp, prop: string): string | null {
  for (const r of rules(doc)) if (r.selectors.some((s) => selectorPart.test(s))) for (const d of r.decls) if (d.prop === prop) return d.value;
  return null;
}

// Selectors that match nothing in the page (a silent bug worth pointing out).
export function deadSelectors(doc: Doc): string[] {
  const out: string[] = [];
  const els = [...all(doc.root)];
  for (const r of rules(doc))
    for (const s of r.selectors) {
      const plain = s.replace(/::?[\w-]+(\([^)]*\))?/g, '');
      if (!plain.trim() || /^(html|body|\*)$/.test(plain.trim())) continue;
      if (!parseSelector(plain)) continue;
      if (!els.some((e) => matches(e, plain))) out.push(s);
    }
  return out;
}

// Everything a level check needs.
export interface Result {
  doc: Doc;
  findings: Finding[]; // first one is "the error"
}
export function analyze(src: string): Result {
  const doc = parse(src);
  const findings = [...doc.findings].sort((a, b) => (a.line ?? 0) - (b.line ?? 0));
  if (!findings.length) for (const s of deadSelectors(doc)) findings.push({ kind: 'css-no-match', vars: { sel: s }, line: undefined });
  return { doc, findings };
}
