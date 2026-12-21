import { afterAll, describe, expect, it } from 'vitest';
import { LEVELS, analyze, localizeLevels, setCodeMap, tok, textOf } from '../src/levels';
import { PACKS } from '../src/locales';
import { LOCALES } from '../src/i18n';
import { ES_ERRORS } from '../src/errors';

// For every level: the starter is clean, a typical "break" passes the break stage,
// a correct solution passes the fix stage, and a wrong one does not.
const ST = (css: string, html: string) => `<style>\n${css}\n</style>\n\n${html}\n`;
const MENU = '<nav class="menu">\n  <a href="#">Inicio</a>\n  <a href="#">Niveles</a>\n  <a href="#">Perfil</a>\n</nav>\n<p class="extra">Este texto sobra en el móvil.</p>';
const CARD = (css: string) => ST(css, '<div class="tarjeta">\n  <h1>HexDrifter</h1>\n  <img src="/mascot.webp" alt="Mi avatar">\n  <ul><li>Siege</li><li>Vóley</li><li>Código</li></ul>\n  <a href="https://kodeboom.pages.dev">Kodeboom</a>\n</div>');
const S: Record<string, { brk: string; fix: string; wrong: string }> = {
  etiquetas: {
    brk: '<h1>Hola, mundo\n<p>Mi primera web.</p>\n',
    fix: '<h1>Hola, Kodeboom</h1>\n<p>Mi primera web.</p>\n<p>Otra.</p>\n',
    wrong: '<h1>Hola, Kodeboom</h1>\n<p>Mi primera web.</p>\n',
  },
  listas: {
    brk: '<h2>Mochila</h2>\n<ul>\n  <li>espada</li>\n  <li>poción</li>\n  <li>mapa</li>\n</ol>\n',
    fix: '<ul><li>espada</li><li>poción</li><li>mapa</li></ul>\n<ol><li>a</li><li>b</li><li>c</li><li>d</li><li>e</li></ol>',
    wrong: '<ul><li>espada</li><li>poción</li><li>mapa</li></ul>\n<ol><li>a</li><li>b</li><li>c</li><li>d</li></ol>',
  },
  enlaces: {
    brk: '<a href="https://kodeboom.pages.dev>Ver el roadmap</a>\n',
    fix: '<a href="https://kodeboom.pages.dev">Ver el roadmap</a>\n<a href="#contacto">Contacto</a>\n<h2 id="contacto">Contacto</h2>',
    wrong: '<a href="https://kodeboom.pages.dev">Ver el roadmap</a>\n<a href="#contacto">Contacto</a>\n<h2>Contacto</h2>',
  },
  imagenes: {
    brk: '<imagen src="/mascot.webp" alt="Una bomba sonriente con una llave inglesa" width="160">\n',
    fix: '<figure>\n  <img src="/mascot.webp" alt="Una bomba sonriente con una llave inglesa" width="160">\n  <figcaption>Boomy</figcaption>\n</figure>',
    wrong: '<figure>\n  <img src="/mascot.webp" alt="Una bomba sonriente con una llave inglesa" width="160">\n</figure>',
  },
  css: {
    brk: ST('  h1 { color: tomato;', '<h1>Kodeboom</h1>\n<p>Aprende rompiendo.</p>'),
    fix: ST('  h1 { color: tomato; }\n  p { color: navy; font-size: 20px; }', '<h1>Kodeboom</h1>\n<p>Aprende rompiendo.</p>'),
    wrong: ST('  h1 { color: tomato; }\n  p { color: navy; font-size: 20; }', '<h1>Kodeboom</h1>\n<p>Aprende rompiendo.</p>'),
  },
  selectores: {
    brk: ST('  .alerta { background: gold; }', '<p class="alreta">¡Cuidado, código suelto!</p>\n<p>Esto es normal.</p>'),
    fix: ST('  .alerta { background: gold; }\n  #jefe { color: crimson; }', '<h1 id="jefe">Jefe</h1>\n<p class="alerta">¡Cuidado, código suelto!</p>\n<p class="alerta">Esto es normal.</p>'),
    wrong: ST('  .alerta { background: gold; }\n  #jefe { color: crimson; }', '<h1 id="jefe">Jefe</h1>\n<p class="alerta">¡Cuidado, código suelto!</p>\n<p>Esto es normal.</p>'),
  },
  caja: {
    brk: ST('  .caja {\n    padding: 20;\n    border: 3px solid black;\n  }', '<div class="caja">Soy una caja</div>'),
    fix: ST('  .caja {\n    padding: 20px;\n    border: 3px solid black;\n    border-radius: 12px;\n    margin: 30px;\n  }', '<div class="caja">Soy una caja</div>'),
    wrong: ST('  .caja {\n    padding: 20px;\n    border: 3px solid black;\n    border-radius: 12px;\n  }', '<div class="caja">Soy una caja</div>'),
  },
  texto: {
    brk: ST('  h1 { font-family: monospace; colr: red; }', '<h1>Diario de un bug</h1>\n<p>Día 1. Ha vuelto a romperse todo. Me encanta.</p>'),
    fix: ST('  h1 { font-family: monospace; color: red; text-align: center; }\n  p { line-height: 1.6; }', '<h1>Diario de un bug</h1>\n<p>Día 1. Ha vuelto a romperse todo. Me encanta.</p>'),
    wrong: ST('  h1 { font-family: monospace; color: red; text-align: center; }', '<h1>Diario de un bug</h1>\n<p>Día 1. Ha vuelto a romperse todo. Me encanta.</p>'),
  },
  cascada: {
    brk: ST('  p { color: gray; }\n  .destacado {\n    color: crimson\n    font-weight: bold;\n  }', '<p>Normal.</p>\n<p class="destacado">Importante.</p>'),
    fix: ST('  #especial { color: blue; }\n  p { color: gray; }\n  .destacado {\n    color: crimson;\n    font-weight: bold;\n  }', '<p>Normal.</p>\n<p class="destacado">Importante.</p>\n<p class="destacado" id="especial">Más.</p>'),
    wrong: ST('  p { color: gray; }\n  .destacado {\n    color: crimson;\n    font-weight: bold;\n  }\n  #especial { color: blue; }', '<p>Normal.</p>\n<p class="destacado">Importante.</p>\n<p class="destacado" id="especial">Más.</p>'),
  },
  flexbox: {
    brk: ST('  .fila { display: flexbox; gap: 12px; }\n  .fila div { padding: 16px; background: gold; }', '<div class="fila">\n  <div>A</div>\n  <div>B</div>\n  <div>C</div>\n</div>'),
    fix: ST('  .fila { display: flex; gap: 12px; justify-content: space-between; align-items: center; }\n  .fila div { padding: 16px; background: gold; }', '<div class="fila">\n  <div>A</div>\n  <div>B</div>\n  <div>C</div>\n</div>'),
    wrong: ST('  .fila { display: flex; gap: 12px; justify-content: center; align-items: center; }\n  .fila div { padding: 16px; background: gold; }', '<div class="fila">\n  <div>A</div>\n  <div>B</div>\n  <div>C</div>\n</div>'),
  },
  grid: {
    brk: ST('  .galeria {\n    display: grid;\n    grid-template-columns 1fr 1fr;\n    gap: 10px;\n  }', '<div class="galeria"><div>1</div><div>2</div></div>'),
    fix: ST('  .galeria {\n    display: grid;\n    grid-template-columns: repeat(3, 1fr);\n    gap: 10px;\n  }', '<div class="galeria"><div>1</div><div>2</div></div>'),
    wrong: ST('  .galeria {\n    display: grid;\n    grid-template-columns: 1fr 1fr;\n    gap: 10px;\n  }', '<div class="galeria"><div>1</div><div>2</div></div>'),
  },
  responsive: {
    brk: ST('  .menu { display: flex; gap: 20px; }\n  @media (max-width: 600px) {\n    .menu { flex-direction: column; }\n', MENU),
    fix: ST('  .menu { display: flex; gap: 20px; }\n  @media (max-width: 600px) {\n    .menu { flex-direction: column; }\n    .extra { display: none; }\n  }', MENU),
    wrong: ST('  .menu { display: flex; gap: 20px; }\n  .extra { display: none; }\n  @media (max-width: 600px) {\n    .menu { flex-direction: column; }\n  }', MENU),
  },
  proyecto: {
    brk: CARD('  .tarjeta { padding: 20 }'),
    fix: CARD('  .tarjeta { padding: 20px; border-radius: 16px; display: flex; gap: 12px; }\n  @media (max-width: 600px) {\n    .tarjeta { flex-direction: column; }\n  }'),
    wrong: CARD('  .tarjeta { padding: 20px; border-radius: 16px; display: flex; gap: 12px; }'),
  },
};

describe('levels (Spanish)', () => {
  it('ids are unique and numbered in order', () => {
    expect(new Set(LEVELS.map((l) => l.id)).size).toBe(LEVELS.length);
    LEVELS.forEach((l, i) => expect(l.n).toBe(i + 1));
    expect(LEVELS.at(-1)!.final).toBe(true);
  });
  for (const l of LEVELS) {
    describe(l.id, () => {
      it('has test solutions', () => expect(S[l.id]).toBeTruthy());
      it('starter code is clean', () => expect(analyze(l.starter).findings).toEqual([]));
      it('starter code does NOT already pass the break stage', () => {
        if (l.final) return;
        expect(l.breakIt.pass(analyze(l.starter), l.starter)).toBe(false);
      });
      it('a typical break passes the break stage', () => {
        const r = analyze(S[l.id].brk);
        expect(l.breakIt.pass(r, S[l.id].brk), JSON.stringify(r.findings)).toBe(true);
      });
      it('a correct solution passes the fix stage', () => {
        const r = analyze(S[l.id].fix);
        expect(l.fixIt.pass(r, S[l.id].fix), JSON.stringify(r.findings)).toBe(true);
      });
      it('a wrong solution does not pass, and gets a nudge', () => {
        const r = analyze(S[l.id].wrong);
        expect(l.fixIt.pass(r, S[l.id].wrong)).toBe(false);
        if (r.findings.length === 0 && l.fixIt.nudge) expect(l.fixIt.nudge(r, S[l.id].wrong)).not.toBeNull();
      });
      it('the untouched starter does not pass the fix stage', () => expect(l.fixIt.pass(analyze(l.starter), l.starter)).toBe(false));
    });
  }
});

// Every UI language: same keys as Spanish, same {placeholders}, and every level still
// solvable once its code words are translated (solutions go through the same map).
const ph = (x: string) => (x.match(/\{\w+\}/g) ?? []).sort().join();
for (const { id } of LOCALES) {
  describe(`locale ${id}`, () => {
    const pk = PACKS[id];
    it('has every UI key with the same placeholders', () => {
      const es = PACKS.es.ui as Record<string, unknown>;
      const ui = pk.ui as Record<string, unknown>;
      for (const [k, v] of Object.entries(es)) {
        expect(ui[k], `${id}.ui.${k}`).toBeTruthy();
        if (typeof v === 'string') expect(ph(ui[k] as string), `${id}.ui.${k}`).toBe(ph(v));
      }
    });
    it('has every error text with the same placeholders', () => {
      for (const kind of Object.keys(ES_ERRORS)) {
        for (const [k, v] of Object.entries(ES_ERRORS[kind])) {
          expect(pk.errors[kind]?.[k], `${id}.errors.${kind}.${k}`).toBeTruthy();
          expect(ph(pk.errors[kind][k]), `${id}.errors.${kind}.${k}`).toBe(ph(v));
        }
      }
    });
    it('has text for every level, nudges included', () => {
      if (!pk.levels) return;
      for (const l of LEVELS) {
        const es = textOf(l);
        const t = pk.levels[l.id];
        expect(t, `${id} ${l.id}`).toBeTruthy();
        expect(t.learn.length, `${id} ${l.id} learn`).toBe(es.learn.length);
        for (const k of ['breakNudges', 'fixNudges'] as const) {
          expect(t[k]?.length ?? 0, `${id} ${l.id} ${k}`).toBe(es[k]?.length ?? 0);
          es[k]?.forEach((n, i) => expect(ph(t[k]![i]), `${id} ${l.id} ${k}[${i}]`).toBe(ph(n)));
        }
        for (const k of ['title', 'tag', 'breakGoal', 'breakWin', 'fixGoal', 'fixWin'] as const) expect(t[k], `${id} ${l.id} ${k}`).toBeTruthy();
      }
    });
    if (id === 'es') return;
    const LV = () => localizeLevels(pk.levels, pk.code);
    for (const l0 of LEVELS) {
      it(`${l0.id}: starter runs, solutions pass in ${id}`, () => {
        const l = LV().find((x) => x.id === l0.id)!;
        setCodeMap(pk.code);
        const r0 = analyze(l.starter);
        expect(r0.findings, `${id} ${l.id} starter`).toEqual([]);
        if (!l.final) expect(l.breakIt.pass(r0, l.starter)).toBe(false);
        const { brk, fix, wrong } = S[l.id];
        if (brk) {
          const r = analyze(tok(brk));
          expect(l.breakIt.pass(r, tok(brk)), `${id} ${l.id} brk ${JSON.stringify(r.findings)}`).toBe(true);
        }
        const rf = analyze(tok(fix));
        expect(l.fixIt.pass(rf, tok(fix)), `${id} ${l.id} fix ${JSON.stringify(rf.findings)}`).toBe(true);
        const rw = analyze(tok(wrong));
        expect(l.fixIt.pass(rw, tok(wrong)), `${id} ${l.id} wrong`).toBe(false);
      });
    }
    afterAll(() => setCodeMap({}));
  });
}
