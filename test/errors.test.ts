import { describe, expect, it } from 'vitest';
import { friendly, REAL, ES_ERRORS } from '../src/errors';
import { analyze, query, style, specificity } from '../src/engine';
import { sanitize, importProgress, exportProgress, fresh, load } from '../src/progress';

const kinds = (s: string) => analyze(s).findings.map((f) => f.kind);
const first = (s: string) => analyze(s).findings[0];

describe('engine: HTML findings', () => {
  it('unclosed tag', () => expect(first('<h1>Hola\n<p>x</p>')).toMatchObject({ kind: 'unclosed-tag', vars: { tag: 'h1' }, line: 1 }));
  it('stray close', () => expect(kinds('<ul><li>a</li></ol>')).toContain('stray-close'));
  it('unclosed attribute quote', () => expect(kinds('<a href="https://x>Ir</a>\n<p>y</p>')[0]).toBe('unclosed-attr'));
  it('unknown tag', () => expect(first('<imagen src="a">')).toMatchObject({ kind: 'unknown-tag', vars: { tag: 'imagen' } }));
  it('img without alt', () => expect(kinds('<img src="a.png">')).toEqual(['missing-alt']));
  it('unclosed comment', () => expect(kinds('<!-- hola\n<p>a</p>')).toContain('unclosed-comment'));
  it('void and self-closing tags are fine', () => expect(kinds('<p>a<br>b</p><img src="x" alt="y"><hr/>')).toEqual([]));
  it('scripts are not parsed as markup', () => expect(kinds('<p>a</p><script>if (a < b) {}</script>')).not.toContain('unknown-tag'));
});

describe('engine: CSS findings', () => {
  it('missing brace', () => expect(kinds('<style>h1 { color: red; </style><h1>a</h1>')).toContain('css-brace'));
  it('missing colon', () => expect(kinds('<style>p { color red; }</style><p>a</p>')).toContain('css-colon'));
  it('missing semicolon', () => expect(first('<style>p{color: crimson\n font-weight: bold}</style><p>a</p>')).toMatchObject({ kind: 'css-semicolon', vars: { prop: 'color' } }));
  it('unknown property', () => expect(first('<style>p{colr: red}</style><p>a</p>')).toMatchObject({ kind: 'css-unknown-prop', vars: { prop: 'colr' } }));
  it('empty value', () => expect(kinds('<style>p{color: ;}</style><p>a</p>')).toContain('css-empty'));
  it('number without unit', () => expect(first('<style>.c{padding: 20}</style><p class="c">a</p>')).toMatchObject({ kind: 'css-no-unit', vars: { prop: 'padding', value: '20' } }));
  it('0 and unitless line-height are fine', () => expect(kinds('<style>p{margin:0; line-height:1.5; z-index: 2; opacity: .5}</style><p>a</p>')).toEqual([]));
  it('bad display value', () => expect(kinds('<style>p{display: flexbox}</style><p>a</p>')).toContain('css-bad-value'));
  it('selector that matches nothing', () => expect(first('<style>.alerta{background:gold}</style><p class="alreta">a</p>')).toMatchObject({ kind: 'css-no-match', vars: { sel: '.alerta' } }));
  it('vendor and custom properties are fine', () => expect(kinds('<style>:root{--c: red} p{color: var(--c); -webkit-user-select:none}</style><p>a</p>')).toEqual([]));
});

describe('engine: cascade', () => {
  const r = analyze('<style>p{color:gray} .d{color:crimson} #e{color:blue} @media (max-width:600px){ .x{display:none} }</style><div style="color: green"><p class="d" id="e">a</p><span>s</span></div><p class="x">x</p>');
  const q1 = (s: string) => query(r.doc, s)[0];
  it('id beats class beats tag', () => expect(style(r.doc, q1('#e'), 'color')).toBe('blue'));
  it('inherits from the parent inline style', () => expect(style(r.doc, q1('span'), 'color')).toBe('green'));
  it('@media applies by width', () => {
    expect(style(r.doc, q1('.x'), 'display', { width: 375 })).toBe('none');
    expect(style(r.doc, q1('.x'), 'display')).not.toBe('none');
  });
  it('!important wins', () => {
    const d = analyze('<style>p{color:red !important} #a{color:blue}</style><p id="a">x</p>').doc;
    expect(style(d, query(d, '#a')[0], 'color')).toBe('red');
  });
  it('specificity order', () => expect(specificity('#a') > specificity('.a.b.c') && specificity('.a') > specificity('div p')).toBe(true));
});

describe('friendly errors', () => {
  it('every kind has Spanish text and a real label', () => {
    for (const k of Object.keys(REAL)) expect(ES_ERRORS[k], k).toBeTruthy();
  });
  it('fills placeholders', () => {
    const f = friendly(first('<style>.c{padding: 20}</style><p class="c">a</p>')!);
    expect(f.title).toContain('padding: 20');
    expect(f.real).toBe('CSS: padding: 20 needs a unit');
    expect(f.title).not.toMatch(/\{\w+\}/);
  });
  it('unknown kinds fall back', () => expect(friendly({ kind: 'zzz', vars: {}, line: 1 }).title).toBe(ES_ERRORS.unknown.title));
});

describe('progress', () => {
  it('round-trips through export/import', () => {
    const p = fresh();
    p.xp = 35;
    p.levels.consola = { broke: true, fixed: true };
    p.code.consola = 'console.log(1)';
    expect(importProgress(exportProgress(p))).toEqual(p);
  });
  it('rejects junk and foreign files, and cleans bad fields', () => {
    expect(importProgress('not json')).toBeNull();
    expect(importProgress('{"app":"otra","v":1}')).toBeNull();
    const s = sanitize({ v: 1, xp: -5, crashes: 'x', last: '../hack', levels: { 'BAD KEY': {}, ok: { broke: 'yes', fixed: true } }, badges: ['<b>', 'first'] })!;
    expect(s.xp).toBe(0);
    expect(s.crashes).toBe(0);
    expect(s.last).toBe('consola');
    expect(s.levels).toEqual({ ok: { broke: false, fixed: true } });
    expect(s.badges).toEqual(['first']);
  });
  it('falls back to fresh progress on broken storage', () => {
    expect(load({ getItem: () => '{oops' })).toEqual(fresh());
  });
});
