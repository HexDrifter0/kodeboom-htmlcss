// The HTML/CSS course. Each level: working page -> break it on purpose -> fix it / build something.
// Browsers never complain about broken HTML/CSS, so the engine finds the mistakes and checks the goals.
import { analyze, query, style, text, type El, type Result, type StyleOpts } from './engine';

export interface Stage {
  goal: string;
  pass: (r: Result, code: string) => boolean;
  win: string;
  nudge?: (r: Result, code: string) => Nudge;
  nudges?: string[];
}
export type Nudge = { i: number; v?: Record<string, string | number> } | null;
const N = (i: number, v?: Record<string, string | number>): Nudge => ({ i, v });

// ---- code words per language (class names, ids, texts in the starter pages) ----
let CODE: Record<string, string> = {};
let CODE_RE: RegExp | null = null;
export function setCodeMap(map: Record<string, string>): void {
  CODE = map;
  const keys = Object.keys(map).sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  CODE_RE = keys.length ? new RegExp(`(?<![\\p{L}\\p{N}_-])(?:${keys.join('|')})(?![\\p{L}\\p{N}_-])`, 'gu') : null;
}
export const W = (s: string): string => CODE[s] ?? s;
export const tok = (s: string): string => (CODE_RE ? s.replace(CODE_RE, (m) => CODE[m] ?? m) : s);

export interface Level {
  id: string;
  n: number;
  title: string;
  tag: string;
  learn: string[];
  starter: string;
  breakIt: Stage;
  fixIt: Stage;
  mobile?: boolean; // show the phone-width preview toggle
  final?: boolean;
}

export { analyze };
const kind = (r: Result) => r.findings[0]?.kind ?? null;
const ok = (r: Result) => r.findings.length === 0;
const q = (r: Result, sel: string): El[] => query(r.doc, tok(sel));
const q1 = (r: Result, sel: string): El | undefined => q(r, sel)[0];
const css = (r: Result, sel: string, prop: string, o?: StyleOpts): string | null => {
  const e = q1(r, sel);
  return e ? style(r.doc, e, prop, o) : null;
};
const txt = (e: El | undefined) => (e ? text(e) : '');
export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const tracks = (v: string | null) => {
  if (!v) return 0;
  const rep = /^repeat\((\d+),/.exec(v);
  return rep ? Number(rep[1]) : v.split(' ').filter(Boolean).length;
};

export const LEVELS: Level[] = [
  {
    id: 'etiquetas',
    n: 1,
    title: 'Etiquetas',
    tag: 'h1, p',
    learn: [
      'Una web es texto metido en etiquetas: `<h1>` para el título, `<p>` para un párrafo.',
      'Casi todas se abren y se cierran: `<p>hola</p>`. La de cierre lleva `/`.',
    ],
    starter: '<h1>Hola, mundo</h1>\n<p>Mi primera web.</p>\n',
    breakIt: {
      goal: 'Rómpelo: borra el `</h1>` del final de la primera línea y dale a Ejecutar. Mira la vista previa.',
      pass: (r) => kind(r) === 'unclosed-tag',
      win: '¡Primer crash! El párrafo se ha vuelto gigante porque se ha metido dentro del h1. El navegador no avisa: adivina.',
    },
    fixIt: {
      goal: 'Arréglalo: que el `h1` diga exactamente Hola, Kodeboom y que debajo haya al menos 2 párrafos.',
      pass: (r) => ok(r) && txt(q1(r, 'h1')) === W('Hola, Kodeboom') && q(r, 'p').length >= 2,
      win: 'Tu primera web, bien cerradita. Así empieza todo internet.',
      nudge: (r) => (!ok(r) ? null : txt(q1(r, 'h1')) !== W('Hola, Kodeboom') ? N(0) : N(1)),
      nudges: ['El h1 tiene que decir justo: Hola, Kodeboom', 'Añade otro <p>...</p> debajo. Necesito al menos 2.'],
    },
  },
  {
    id: 'listas',
    n: 2,
    title: 'La mochila',
    tag: 'ul, ol, li',
    learn: [
      '`<ul>` es una lista con puntos. `<ol>` es una lista numerada.',
      'Cada cosa de la lista va en su `<li>`.',
    ],
    starter: '<h2>Mochila</h2>\n<ul>\n  <li>espada</li>\n  <li>poción</li>\n  <li>mapa</li>\n</ul>\n',
    breakIt: {
      goal: 'Rómpelo: cambia el `</ul>` del final por `</ol>`.',
      pass: (r) => kind(r) === 'stray-close' || kind(r) === 'unclosed-tag',
      win: 'Abres con ul y cierras con ol: las etiquetas tienen que ser pareja. El navegador lo tapa, pero está roto.',
    },
    fixIt: {
      goal: 'Arréglalo y añade debajo una lista numerada (`ol`) con tu top 5 de juegos.',
      pass: (r) => ok(r) && q(r, 'ol > li').length >= 5 && q(r, 'ul > li').length >= 3,
      win: 'Dos listas, cada una con su pareja bien cerrada. Ranking oficial.',
      nudge: (r) => (!ok(r) ? null : q(r, 'ol').length === 0 ? N(0) : N(1, { n: q(r, 'ol > li').length })),
      nudges: ['Falta la lista numerada: <ol> con sus <li> dentro.', 'Tu ol tiene {n} cosas. Necesito 5.'],
    },
  },
  {
    id: 'enlaces',
    n: 3,
    title: 'Portales',
    tag: 'a href',
    learn: [
      '`<a href="...">` es un enlace. Lo de `href` es a dónde lleva.',
      'Un `href="#algo"` salta al elemento con `id="algo"` de la misma página.',
    ],
    starter: '<a href="https://kodeboom.pages.dev">Ver el roadmap</a>\n',
    breakIt: {
      goal: 'Rómpelo: borra las comillas del final del `href` (las de después de `.dev`).',
      pass: (r) => kind(r) === 'unclosed-attr',
      win: 'Comillas abiertas: el navegador se come el resto de la etiqueta buscando la otra. Por eso el enlace se ha roto.',
    },
    fixIt: {
      goal: 'Arréglalo y añade un enlace que diga Contacto y lleve a `#contacto`. Abajo, pon un `h2` con `id="contacto"`.',
      pass: (r) => ok(r) && q(r, 'a[href="#contacto"]').length >= 1 && q(r, 'h2#contacto').length === 1,
      win: 'Has hecho un portal dentro de tu propia página. Así funcionan los menús de muchas webs.',
      nudge: (r) => (!ok(r) ? null : q(r, 'a[href="#contacto"]').length === 0 ? N(0) : N(1)),
      nudges: ['Necesito un <a href="#contacto">Contacto</a>.', 'Falta el destino: <h2 id="contacto">Contacto</h2>.'],
    },
  },
  {
    id: 'imagenes',
    n: 4,
    title: 'Fotos con nombre',
    tag: 'img, alt',
    learn: [
      '`<img src="..." alt="...">` pone una imagen. No se cierra.',
      '`alt` describe la imagen para quien no la puede ver. No es opcional.',
    ],
    starter: '<img src="/mascot.webp" alt="Una bomba sonriente con una llave inglesa" width="160">\n',
    breakIt: {
      goal: 'Rómpelo: cambia `img` por `imagen`.',
      pass: (r) => kind(r) === 'unknown-tag',
      win: 'imagen no existe en HTML. Las etiquetas tienen nombres fijos, en inglés y sin inventos.',
    },
    fixIt: {
      goal: 'Arréglalo y mete la imagen dentro de un `figure` con un `figcaption` que diga lo que quieras debajo.',
      pass: (r) => ok(r) && q(r, 'figure img').length === 1 && txt(q1(r, 'figure figcaption')).length > 0 && (q1(r, 'figure img')?.attrs.alt ?? '').trim().length > 0,
      win: 'Imagen con alt y con pie de foto. Accesible y con estilo.',
      nudge: (r) => (!ok(r) ? null : q(r, 'figure img').length === 0 ? N(0) : N(1)),
      nudges: ['La img tiene que ir dentro de <figure> ... </figure>.', 'Añade <figcaption>texto</figcaption> dentro del figure, con algo escrito.'],
    },
  },
  {
    id: 'css',
    n: 5,
    title: 'Pintura',
    tag: 'CSS',
    learn: [
      'CSS le da estilo al HTML. Va dentro de `<style>`.',
      'Una regla: `h1 { color: tomato; }`. Selector, llaves, propiedad: valor;',
    ],
    starter: '<style>\n  h1 { color: tomato; }\n</style>\n\n<h1>Kodeboom</h1>\n<p>Aprende rompiendo.</p>\n',
    breakIt: {
      goal: 'Rómpelo: borra la `}` del final de la regla del h1.',
      pass: (r) => kind(r) === 'css-brace',
      win: 'Llave sin cerrar: el navegador ya no sabe dónde acaba la regla. Esto rompe todo el CSS de debajo.',
    },
    fixIt: {
      goal: 'Arréglalo y dale estilo al párrafo: que `p` tenga `color: navy` y un `font-size` de `20px`.',
      pass: (r) => ok(r) && css(r, 'p', 'color') === 'navy' && css(r, 'p', 'font-size') === '20px',
      win: 'Tus primeras reglas de CSS. Ya decides tú cómo se ve.',
      nudge: (r) => (!ok(r) ? null : css(r, 'p', 'color') !== 'navy' ? N(0) : N(1)),
      nudges: ['Falta p { color: navy; }', 'Ahora añade font-size: 20px; dentro de la regla del p.'],
    },
  },
  {
    id: 'selectores',
    n: 6,
    title: 'Apunta bien',
    tag: '.clase, #id',
    learn: [
      '`.alerta` apunta a todo lo que tenga `class="alerta"`. Puede haber muchos.',
      '`#jefe` apunta al único elemento con `id="jefe"`.',
    ],
    starter: '<style>\n  .alerta { background: gold; }\n</style>\n\n<p class="alerta">¡Cuidado, código suelto!</p>\n<p>Esto es normal.</p>\n',
    breakIt: {
      goal: 'Rómpelo sin que pete: en el HTML, escribe `class="alreta"` (letras cambiadas).',
      pass: (r) => kind(r) === 'css-no-match',
      win: 'Ni un error y no funciona: el CSS busca alerta y nadie se llama así. Es el bug más típico de CSS.',
    },
    fixIt: {
      goal: 'Arréglalo. Luego dale `class="alerta"` también al segundo párrafo, y añade un `h1` con `id="jefe"` y una regla `#jefe` con `color: crimson`.',
      pass: (r) => ok(r) && q(r, 'p.alerta').length >= 2 && css(r, '#jefe', 'color') === 'crimson' && q1(r, '#jefe')?.tag === 'h1',
      win: 'Clases para grupos, id para el único. Ya apuntas como un francotirador.',
      nudge: (r) => (!ok(r) ? null : q(r, 'p.alerta').length < 2 ? N(0) : N(1)),
      nudges: ['Los dos párrafos tienen que tener class="alerta".', 'Falta <h1 id="jefe">...</h1> y la regla #jefe { color: crimson; }.'],
    },
  },
  {
    id: 'caja',
    n: 7,
    title: 'Todo es una caja',
    tag: 'padding, border, margin',
    learn: [
      'Cada elemento es una caja: `padding` es el relleno de dentro, `border` el borde, `margin` el espacio de fuera.',
      'Los tamaños llevan unidad: `20px`, `1.5rem`, `50%`.',
    ],
    starter: '<style>\n  .caja {\n    padding: 20px;\n    border: 3px solid black;\n  }\n</style>\n\n<div class="caja">Soy una caja</div>\n',
    breakIt: {
      goal: 'Rómpelo: quita el `px` del `padding`, que quede `padding: 20;`.',
      pass: (r) => kind(r) === 'css-no-unit',
      win: '20 ¿qué? Sin unidad el navegador ignora la línea entera. Ni avisa.',
    },
    fixIt: {
      goal: 'Arréglalo y redondea la caja: añade `border-radius: 12px` y un `margin` de `30px`.',
      pass: (r) => ok(r) && css(r, '.caja', 'border-radius') === '12px' && css(r, '.caja', 'margin') === '30px' && css(r, '.caja', 'padding') === '20px',
      win: 'Relleno, borde, margen y esquinas suaves. Ya entiendes el modelo de caja.',
      nudge: (r) => (!ok(r) ? null : css(r, '.caja', 'border-radius') !== '12px' ? N(0) : N(1)),
      nudges: ['Falta border-radius: 12px; en .caja.', 'Ahora margin: 30px; en .caja (y deja el padding en 20px).'],
    },
  },
  {
    id: 'texto',
    n: 8,
    title: 'Tipografía',
    tag: 'font, text-align',
    learn: [
      '`font-family` cambia la letra, `font-weight` el grosor, `text-align` la alineación.',
      '`line-height` separa las líneas. Un `1.5` (sin unidad) va genial para leer.',
    ],
    starter: '<style>\n  h1 { font-family: monospace; }\n</style>\n\n<h1>Diario de un bug</h1>\n<p>Día 1. Ha vuelto a romperse todo. Me encanta.</p>\n',
    breakIt: {
      goal: 'Rómpelo: añade dentro de la regla del h1 la línea `colr: red;` (con la o comida).',
      pass: (r) => kind(r) === 'css-unknown-prop',
      win: 'colr no existe. El navegador la salta en silencio. Por eso conviene revisar letra a letra.',
    },
    fixIt: {
      goal: 'Arréglalo (que sea `color: red`), centra el h1 con `text-align: center` y dale al `p` un `line-height` de `1.6`.',
      pass: (r) => ok(r) && css(r, 'h1', 'color') === 'red' && css(r, 'h1', 'text-align') === 'center' && css(r, 'p', 'line-height') === '1.6',
      win: 'Texto centrado y fácil de leer. El diseño empieza por aquí.',
      nudge: (r) => (!ok(r) ? null : css(r, 'h1', 'color') !== 'red' ? N(0) : css(r, 'h1', 'text-align') !== 'center' ? N(1) : N(2)),
      nudges: ['El h1 tiene que tener color: red;', 'Falta text-align: center; en el h1.', 'Falta p { line-height: 1.6; }'],
    },
  },
  {
    id: 'cascada',
    n: 9,
    title: 'La cascada',
    tag: 'especificidad',
    learn: [
      'Si dos reglas chocan, gana la más específica: `#id` gana a `.clase`, y `.clase` gana a `p`.',
      'Si empatan, gana la que va más abajo.',
    ],
    starter: '<style>\n  p { color: gray; }\n  .destacado {\n    color: crimson;\n    font-weight: bold;\n  }\n</style>\n\n<p>Normal.</p>\n<p class="destacado">Importante.</p>\n',
    breakIt: {
      goal: 'Rómpelo: borra el `;` del final de `color: crimson`.',
      pass: (r) => kind(r) === 'css-semicolon',
      win: 'Sin ; las dos líneas se pegan y el navegador tira las dos. Un carácter, dos estilos muertos.',
    },
    fixIt: {
      goal: 'Arréglalo. Añade un tercer párrafo con `class="destacado"` e `id="especial"`, y una regla `#especial { color: blue; }`. Ponla ARRIBA del todo, antes que las demás: aun así tiene que ganar.',
      pass: (r, c) => {
        if (!ok(r) || css(r, '#especial', 'color') !== 'blue' || !q1(r, '#especial.destacado')) return false;
        const t = c.replace(/\/\*[\s\S]*?\*\//g, '');
        const iE = t.indexOf(`#${W('especial')}`);
        const iD = t.indexOf(`.${W('destacado')}`);
        return iE >= 0 && iD >= 0 && iE < iD;
      },
      win: 'El #id gana aunque vaya primero. Ya sabes por qué a veces "tu CSS no hace nada".',
      nudge: (r) => (!ok(r) ? null : !q1(r, '#especial.destacado') ? N(0) : css(r, '#especial', 'color') !== 'blue' ? N(1) : N(2)),
      nudges: ['Falta <p class="destacado" id="especial">...</p>.', 'Falta la regla #especial { color: blue; }.', 'Funciona, pero pon la regla #especial arriba del todo, antes de p y .destacado.'],
    },
  },
  {
    id: 'flexbox',
    n: 10,
    title: 'En fila',
    tag: 'flexbox',
    learn: [
      '`display: flex` pone a los hijos en fila.',
      '`justify-content` los reparte a lo largo y `align-items` los alinea a lo alto. `gap` separa.',
    ],
    starter: '<style>\n  .fila { display: flex; gap: 12px; }\n  .fila div { padding: 16px; background: gold; }\n</style>\n\n<div class="fila">\n  <div>A</div>\n  <div>B</div>\n  <div>C</div>\n</div>\n',
    breakIt: {
      goal: 'Rómpelo: cambia `display: flex` por `display: flexbox`.',
      pass: (r) => kind(r) === 'css-bad-value',
      win: 'flexbox es el nombre del sistema, pero el valor es flex. Suena bien, no existe.',
    },
    fixIt: {
      goal: 'Arréglalo y reparte las cajas: `justify-content: space-between` y `align-items: center` en `.fila`.',
      pass: (r) => ok(r) && css(r, '.fila', 'display') === 'flex' && css(r, '.fila', 'justify-content') === 'space-between' && css(r, '.fila', 'align-items') === 'center',
      win: 'Cajas repartidas y centradas. Media web moderna está hecha así.',
      nudge: (r) => (!ok(r) ? null : css(r, '.fila', 'justify-content') !== 'space-between' ? N(0) : N(1)),
      nudges: ['Falta justify-content: space-between; en .fila.', 'Falta align-items: center; en .fila.'],
    },
  },
  {
    id: 'grid',
    n: 11,
    title: 'La galería',
    tag: 'grid',
    learn: [
      '`display: grid` hace una cuadrícula.',
      '`grid-template-columns: 1fr 1fr` son dos columnas iguales. `repeat(3, 1fr)` son tres.',
    ],
    starter: '<style>\n  .galeria {\n    display: grid;\n    grid-template-columns: 1fr 1fr;\n    gap: 10px;\n  }\n  .galeria div { background: plum; padding: 20px; }\n</style>\n\n<div class="galeria">\n  <div>1</div><div>2</div><div>3</div>\n  <div>4</div><div>5</div><div>6</div>\n</div>\n',
    breakIt: {
      goal: 'Rómpelo: borra los dos puntos de `grid-template-columns:`.',
      pass: (r) => kind(r) === 'css-colon',
      win: 'Sin los dos puntos no hay propiedad ni valor, solo palabras sueltas. Adiós columnas.',
    },
    fixIt: {
      goal: 'Arréglalo y haz que la galería tenga 3 columnas.',
      pass: (r) => ok(r) && css(r, '.galeria', 'display') === 'grid' && tracks(css(r, '.galeria', 'grid-template-columns')) === 3,
      win: 'Galería de 3 columnas. Instagram, pero hecho por ti.',
      nudges: ['Tiene que haber 3 columnas: 1fr 1fr 1fr o repeat(3, 1fr).'],
      nudge: (r) => (ok(r) ? N(0) : null),
    },
  },
  {
    id: 'responsive',
    n: 12,
    title: 'En el móvil',
    tag: '@media',
    mobile: true,
    learn: [
      '`@media (max-width: 600px) { ... }` aplica reglas solo en pantallas de 600px o menos.',
      'Usa el botón 📱 de la vista previa para ver tu web como en un móvil.',
    ],
    starter: '<style>\n  .menu { display: flex; gap: 20px; }\n  @media (max-width: 600px) {\n    .menu { flex-direction: column; }\n  }\n</style>\n\n<nav class="menu">\n  <a href="#">Inicio</a>\n  <a href="#">Niveles</a>\n  <a href="#">Perfil</a>\n</nav>\n<p class="extra">Este texto sobra en el móvil.</p>\n',
    breakIt: {
      goal: 'Rómpelo: borra la `}` que cierra el `@media` (la penúltima llave).',
      pass: (r) => kind(r) === 'css-brace',
      win: 'El @media se queda abierto. Las llaves anidadas son las más fáciles de perder.',
    },
    fixIt: {
      goal: 'Arréglalo y, solo en el móvil (600px o menos), esconde `.extra` con `display: none`. En pantalla grande se tiene que seguir viendo.',
      pass: (r) => ok(r) && css(r, '.extra', 'display', { width: 375 }) === 'none' && css(r, '.extra', 'display', { width: 1024 }) !== 'none',
      win: 'Una web, dos tamaños. Eso es responsive.',
      nudge: (r) => (!ok(r) ? null : css(r, '.extra', 'display', { width: 1024 }) === 'none' ? N(0) : N(1)),
      nudges: ['Se esconde también en pantalla grande. Mete la regla dentro del @media.', 'Dentro del @media, añade .extra { display: none; }'],
    },
  },
  {
    id: 'proyecto',
    n: 13,
    title: 'Proyecto final: Tu tarjeta',
    tag: 'todo junto',
    final: true,
    mobile: true,
    learn: [
      'Ahora tú solo: haz tu tarjeta de jugador con todo lo que sabes.',
      'Lo compruebo leyendo tu HTML y tu CSS. Luego decórala como quieras.',
    ],
    starter: '<style>\n  /* Tu CSS */\n  .tarjeta { }\n</style>\n\n<div class="tarjeta">\n  <!-- Tu HTML -->\n</div>\n',
    breakIt: {
      goal: 'Calentamiento: rómpelo como quieras y lee el error. Cualquiera vale.',
      pass: (r) => !ok(r),
      win: 'Roto con estilo. Ahora a construir.',
    },
    fixIt: {
      goal: 'Dentro de `.tarjeta`: un `h1` con tu nombre de jugador, una `img` con alt, una lista con 3 cosas o más y un enlace. En `.tarjeta`: `padding`, `border-radius` y `display: flex` o `grid`. Y un `@media (max-width: 600px)` que cambie algo de la tarjeta.',
      pass: (r) => ok(r) && missing(r) === -1,
      win: '¡TARJETA TERMINADA! La has hecho tú, de cero. Ya sabes HTML y CSS de verdad.',
      nudge: (r) => (!ok(r) ? null : N(missing(r))),
      nudges: [
        'Falta un h1 dentro de .tarjeta con texto.',
        'Falta una img con alt dentro de .tarjeta.',
        'Falta una lista (ul u ol) con 3 li o más dentro de .tarjeta.',
        'Falta un enlace (a con href) dentro de .tarjeta.',
        'A .tarjeta le falta padding.',
        'A .tarjeta le falta border-radius.',
        '.tarjeta tiene que tener display: flex o grid.',
        'Falta un @media (max-width: 600px) que cambie algo de .tarjeta.',
      ],
    },
  },
];

// Index of the first missing requirement of the final project, or -1 when all is there.
function missing(r: Result): number {
  const T = '.tarjeta';
  const checks = [
    () => txt(q1(r, `${T} h1`)).length > 0,
    () => q(r, `${T} img`).some((e) => (e.attrs.alt ?? '').trim().length > 0),
    () => q(r, `${T} ul, ${T} ol`).some((l) => l.children.filter((c) => 'tag' in c && c.tag === 'li').length >= 3),
    () => q(r, `${T} a`).some((e) => (e.attrs.href ?? '').trim().length > 0),
    () => !!css(r, T, 'padding') || !!css(r, T, 'padding-top'),
    () => !!css(r, T, 'border-radius'),
    () => ['flex', 'grid'].includes(css(r, T, 'display') ?? ''),
    () => {
      const e = q1(r, T);
      if (!e) return false;
      const props = ['display', 'flex-direction', 'grid-template-columns', 'padding', 'font-size', 'gap', 'width', 'text-align', 'background', 'color', 'margin'];
      return props.some((p) => style(r.doc, e, p, { width: 375 }) !== style(r.doc, e, p, { width: 1024 }));
    },
  ];
  return checks.findIndex((f) => !f());
}

// ---- translation overlay ----
export interface LevelText {
  title: string;
  tag: string;
  learn: string[];
  breakGoal: string;
  breakWin: string;
  fixGoal: string;
  fixWin: string;
  breakNudges?: string[];
  fixNudges?: string[];
}
export type LevelsPack = Record<string, LevelText>;

export function textOf(l: Level): LevelText {
  return {
    title: l.title, tag: l.tag, learn: l.learn,
    breakGoal: l.breakIt.goal, breakWin: l.breakIt.win, fixGoal: l.fixIt.goal, fixWin: l.fixIt.win,
    ...(l.breakIt.nudges ? { breakNudges: l.breakIt.nudges } : {}),
    ...(l.fixIt.nudges ? { fixNudges: l.fixIt.nudges } : {}),
  };
}

// Levels in another language: text from the pack, code words from the map.
export function localizeLevels(pack: LevelsPack | null, code: Record<string, string>): Level[] {
  setCodeMap(code);
  return LEVELS.map((l) => {
    const t = pack?.[l.id] ?? textOf(l);
    return {
      ...l,
      title: t.title, tag: t.tag, learn: t.learn,
      starter: tok(l.starter),
      breakIt: { ...l.breakIt, goal: t.breakGoal, win: t.breakWin, nudges: t.breakNudges ?? l.breakIt.nudges },
      fixIt: { ...l.fixIt, goal: t.fixGoal, win: t.fixWin, nudges: t.fixNudges ?? l.fixIt.nudges },
    };
  });
}

export function nudgeText(st: Stage, n: Nudge): string | null {
  if (!n) return null;
  const s = st.nudges?.[n.i];
  return s ? s.replace(/\{(\w+)\}/g, (m, k: string) => (n.v && k in n.v ? String(n.v[k]) : m)) : null;
}
