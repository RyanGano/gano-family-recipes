// @vitest-environment node
/**
 * Keeps every piece of text on the site easy to read.
 *
 * styles.css names its text colors as tokens in :root. This test checks that
 * every `color:` in the stylesheet uses one of them, that each token reaches
 * 4.5:1 (WCAG AA) on every surface it is allowed on, and that nothing fades
 * text with opacity. A new color, or an old one on a new surface, has to be
 * added to TEXT_ON below, where its contrast gets checked.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** Surfaces text sits on. Gradients list every stop: text must read on all of them. */
const SURFACES: Record<string, string[]> = {
  paper: ['--paper'],
  'paper-shade': ['--paper-shade'],
  field: ['--field'],
  own: ['--own'],
  white: ['#ffffff'],
  'box-inside': ['--box-inside', '--box-inside-deep'],
  divider: ['--divider'],
  plate: ['--plate-light', '--brass', '--plate-dark'],
  wood: ['--wood-light', '--wood', '--wood-dark'],
  'wood-dark': ['--wood-dark'], // cook mode, the share progress track
  'error-bg': ['--error-bg'],
  'temp-bg': ['--temp-bg'],
  'hint-bg': ['--hint-bg'],
  butter: ['--butter'],
  tomato: ['--tomato'],
  'sage-ink': ['--sage-ink'],
  ink: ['--ink'],
};

const LIGHT = ['paper', 'paper-shade', 'field', 'own', 'white', 'box-inside', 'divider', 'error-bg', 'temp-bg', 'hint-bg'];

/** Each text token, and the surfaces it may be used on. */
const TEXT_ON: Record<string, string[]> = {
  '--ink': [...LIGHT, 'butter', 'plate'],
  '--ink-soft': LIGHT,
  '--plate-ink': ['plate'],
  '--tomato-dark': LIGHT,
  '--tomato': ['paper', 'field', 'white'],
  '--error': LIGHT,
  '--sage-ink': LIGHT,
  '--ink-blue': LIGHT,
  '--on-wood': ['wood', 'ink', 'tomato', 'sage-ink'],
  '--on-wood-soft': ['wood'],
  '--paper': ['wood', 'ink', 'tomato', 'sage-ink'],
  '--on-accent': ['tomato', 'sage-ink', 'ink'],
  '--butter': ['wood-dark', 'ink'],
};

const MIN_RATIO = 4.5;

function rootTokens(): Record<string, string> {
  const root = css.match(/:root\s*\{([^}]*)\}/)![1];
  const out: Record<string, string> = {};
  for (const m of root.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}
const tokens = rootTokens();

function resolve(value: string): string {
  const v = value.trim();
  const ref = v.match(/^var\((--[\w-]+)\)$/);
  if (ref) {
    if (!(ref[1] in tokens)) throw new Error(`${ref[1]} is not defined in :root`);
    return resolve(tokens[ref[1]]);
  }
  return tokens[v] !== undefined && v.startsWith('--') ? resolve(tokens[v]) : v;
}

function rgb(hex: string): number[] {
  const h = resolve(hex).replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(h)) throw new Error(`${hex} must resolve to a #rrggbb color, got ${resolve(hex)}`);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

function luminance([r, g, b]: number[]): number {
  const lin = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(a: string, b: string): number {
  const [x, y] = [luminance(rgb(a)), luminance(rgb(b))];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Every declaration outside @keyframes, as [selector, property, value]. */
function declarations(): [string, string, string][] {
  const flat = css.replace(/@keyframes[^{]*\{(?:[^{}]*\{[^}]*\})*\s*\}/g, '');
  const out: [string, string, string][] = [];
  for (const rule of flat.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = rule[1].trim().replace(/\s+/g, ' ');
    for (const d of rule[2].matchAll(/(?:^|;)\s*([\w-]+)\s*:\s*([^;]+)/g)) out.push([selector, d[1], d[2].trim()]);
  }
  return out;
}

describe('text contrast', () => {
  it('measures contrast the WCAG way', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
  });

  for (const [token, surfaces] of Object.entries(TEXT_ON)) {
    for (const surface of surfaces) {
      for (const stop of SURFACES[surface]) {
        it(`${token} reads on ${surface} (${stop})`, () => {
          expect(contrast(token, stop)).toBeGreaterThanOrEqual(MIN_RATIO);
        });
      }
    }
  }

  it('sets every text color from a checked token', () => {
    const bad = declarations()
      .filter(([, prop]) => prop === 'color')
      .filter(([, , value]) => {
        if (['inherit', 'currentColor', 'currentcolor', 'transparent'].includes(value)) return false;
        const ref = value.match(/^var\((--[\w-]+)\)$/);
        return !ref || !(ref[1] in TEXT_ON);
      })
      .map(([sel, , value]) => `${sel} { color: ${value} }`);
    expect(bad, 'Use a text token from :root that is listed in TEXT_ON').toEqual([]);
  });

  it('never fades text with opacity, except a disabled control', () => {
    const bad = declarations()
      .filter(([, prop]) => prop === 'opacity')
      .filter(([sel, , value]) => !(sel.includes(':disabled') && value === 'var(--disabled-opacity)'))
      .map(([sel, , value]) => `${sel} { opacity: ${value} }`);
    expect(bad).toEqual([]);
    expect(Number(tokens['--disabled-opacity'])).toBeGreaterThanOrEqual(0.6);
  });

  it('gives error messages their own background, so they read on wood as well as paper', () => {
    const errorRule = declarations().filter(([sel]) => sel === '.share-error');
    expect(errorRule).toContainEqual(['.share-error', 'background', 'var(--error-bg)']);
    expect(errorRule).toContainEqual(['.share-error', 'color', 'var(--error)']);
  });
});
