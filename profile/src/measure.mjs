// Exact text widths from the real font (harfbuzz shaping), so wrapping and number layout are precise.
import { readFile } from 'node:fs/promises';
import { Blob, Face, Font, Buffer, Variation, shape } from 'harfbuzzjs';

const buf = await readFile(new URL('../assets/fonts/Figtree.ttf', import.meta.url));
const face = new Face(new Blob(new Uint8Array(buf)), 0);
const upem = face.upem;
const fonts = {};
const fontFor = wght => {
  if (!fonts[wght]) { const f = new Font(face); f.setVariations([new Variation('wght', wght)]); fonts[wght] = f; }
  return fonts[wght];
};
const cache = new Map();
/** Advance width in px of `text` set in Figtree at `size` px and weight `wght`, plus letter-spacing. */
export function measure(text, size, wght = 400, ls = 0) {
  const key = `${wght}|${text}`;
  let units = cache.get(key);
  if (units === undefined) {
    const b = new Buffer();
    b.addText(String(text));
    b.guessSegmentProperties();
    shape(fontFor(wght), b);
    units = b.getGlyphPositions().reduce((a, g) => a + (g.xAdvance ?? g.x_advance), 0);
    cache.set(key, units);
  }
  return (units / upem) * size + ls * [...String(text)].length;
}
