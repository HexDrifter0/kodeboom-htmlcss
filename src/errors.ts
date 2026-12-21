// Friendly "colega" messages for HTML/CSS mistakes.
// Browsers never complain about broken HTML or CSS: they guess and move on. We don't.
import type { Finding } from './engine';

export interface FriendlyError {
  kind: string;
  title: string;
  hint: string;
  real: string; // short technical name, so people learn the real words
  line?: number;
}

export interface ErrText {
  title: string;
  hint: string;
  [variant: string]: string;
}
export type ErrPack = Record<string, ErrText>;

// The technical label shown under the friendly text (same in every language, on purpose).
export const REAL: Record<string, string> = {
  'unclosed-tag': 'HTML: <{tag}> is never closed',
  'stray-close': 'HTML: </{tag}> closes nothing',
  'unknown-tag': 'HTML: unknown element <{tag}>',
  'unclosed-attr': 'HTML: unclosed attribute quote in <{tag}>',
  'missing-alt': 'HTML: <img> without alt',
  'unclosed-comment': 'HTML: unclosed comment <!--',
  'css-brace': 'CSS: unbalanced braces ("{brace}")',
  'css-colon': 'CSS: declaration without ":"',
  'css-semicolon': 'CSS: missing ";" after {prop}',
  'css-unknown-prop': 'CSS: unknown property "{prop}"',
  'css-empty': 'CSS: "{prop}" has no value',
  'css-no-unit': 'CSS: {prop}: {value} needs a unit',
  'css-bad-value': 'CSS: invalid value "{value}" for {prop}',
  'css-selector': 'CSS: rule without selector',
  'css-no-match': 'CSS: "{sel}" matches no element',
};

export const ES_ERRORS: ErrPack = {
  'unclosed-tag': { title: 'Has abierto un <{tag}> y nunca lo cierras. Todo lo que viene detrás se ha metido dentro sin querer.', hint: 'Busca dónde debería acabar y pon </{tag}>. Cada etiqueta que abres, la cierras (menos unas pocas como img o br).' },
  'stray-close': { title: 'Hay un </{tag}> que no cierra nada. Es una puerta de salida en mitad de la calle.', hint: 'Mira si el nombre coincide con el de la etiqueta que abriste. <ul> se cierra con </ul>, no con </ol>.' },
  'unknown-tag': { title: '<{tag}> no existe en HTML. El navegador no sabe qué es y lo trata como una caja cualquiera.', hint: 'Las etiquetas tienen nombres fijos y en inglés: img, p, a, ul... Revisa cómo se escribe.' },
  'unclosed-attr': { title: 'En <{tag}> te has dejado unas comillas abiertas. El navegador se traga todo lo que viene detrás buscando la otra.', hint: 'Cada valor va entre dos comillas iguales: href="..." con su " al final.' },
  'missing-alt': { title: 'Esa imagen no tiene alt. Para quien usa lector de pantalla, o si la imagen no carga, ahí no hay nada.', hint: 'Añade alt="lo que se ve en la imagen". Corto y claro.' },
  'unclosed-comment': { title: 'Has abierto un comentario <!-- y nunca lo cierras. Todo lo de abajo ha desaparecido.', hint: 'Los comentarios acaban con -->.' },
  'css-brace': { title: 'Las llaves no cuadran. Una regla de CSS abre con { y cierra con }, y aquí falta una pareja.', hint: 'Cuenta las { y las }. Tiene que haber las mismas. Mira la regla de la línea marcada.' },
  'css-colon': { title: 'A esta línea de CSS le faltan los dos puntos. Sin ":" el navegador no sabe qué es la propiedad y qué el valor.', hint: 'Se escribe propiedad: valor; por ejemplo color: red;' },
  'css-semicolon': { title: 'Falta un ";" después de {prop}. Sin él, la línea de abajo se pega a esta y se rompen las dos.', hint: 'Cada declaración acaba en punto y coma. Pon ; al final de la línea marcada.' },
  'css-unknown-prop': { title: '"{prop}" no es una propiedad de CSS. El navegador la ignora sin decir nada, que es peor.', hint: 'Las propiedades van en inglés y se escriben exactas: color, background, font-size... Revisa letra a letra.' },
  'css-empty': { title: 'Le has puesto {prop} pero sin valor. Es como pedir una pizza y no decir de qué.', hint: 'Detrás de los dos puntos va el valor: {prop}: algo;' },
  'css-no-unit': { title: '{prop}: {value} no significa nada. ¿{value} qué? ¿Píxeles? ¿Plátanos?', hint: 'Los tamaños llevan unidad: {value}px, {value}rem, {value}%... Solo el 0 puede ir sin unidad.' },
  'css-bad-value': { title: '"{value}" no es un valor válido para {prop}. Suena bien, pero no existe.', hint: 'Para display se usan cosas como block, flex, grid o none.' },
  'css-selector': { title: 'Hay una regla de CSS sin selector. Tiene estilos pero no sabe a quién ponérselos.', hint: 'Antes de la { va a quién aplica: p, .clase, #id...' },
  'css-no-match': { title: 'El selector "{sel}" no encuentra a nadie en la página. Su estilo existe, pero no se aplica a nada.', hint: 'Compara el nombre en el CSS con el del HTML: tienen que ser idénticos, letra a letra. . es para class y # para id.' },
  unknown: { title: 'Algo raro ha pasado y ni yo sé muy bien qué. Pasa hasta en las mejores familias.', hint: 'Deshaz lo último que cambiaste y prueba otra vez.' },
};

let TEXT: ErrPack = ES_ERRORS;
export function setErrorPack(p: ErrPack): void {
  TEXT = p;
}
export const fillT = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (x, k: string) => v[k] ?? x);

export function friendly(f: Finding): FriendlyError {
  const t = TEXT[f.kind] ?? ES_ERRORS[f.kind] ?? TEXT.unknown ?? ES_ERRORS.unknown;
  return { kind: f.kind, title: fillT(t.title, f.vars), hint: fillT(t.hint, f.vars), real: fillT(REAL[f.kind] ?? f.kind, f.vars), line: f.line };
}
