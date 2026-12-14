import { describe, expect, it } from 'vitest';
import jsQR from 'jsqr';
import { qrPath } from './QrCode';

/** Paints the code's path onto pixels, with a quiet margin, the way a camera would see it. */
function scan(text: string): string | undefined {
  const { size, d } = qrPath(text);
  const scale = 8;
  const pad = 4;
  const side = (size + pad * 2) * scale;
  const pixels = new Uint8ClampedArray(side * side * 4).fill(255);
  for (const [, x, y] of d.matchAll(/M(\d+) (\d+)/g)) {
    for (let dy = 0; dy < scale; dy++) {
      for (let dx = 0; dx < scale; dx++) {
        const at = (((Number(y) + pad) * scale + dy) * side + (Number(x) + pad) * scale + dx) * 4;
        pixels[at] = pixels[at + 1] = pixels[at + 2] = 0;
      }
    }
  }
  return jsQR(pixels, side, side)?.data;
}

describe('qrPath', () => {
  it('draws a code that scans back to the recipe link', () => {
    const url = 'https://recipes.ryangano.com/recipe/chocolate-chip-cookies';
    expect(scan(url)).toBe(url);
  });
});
