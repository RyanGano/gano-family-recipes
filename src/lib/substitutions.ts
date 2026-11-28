import type { Ingredient } from '../api/types';
import { substitutions, type Substitution, type SubstitutePart } from '../api/substitutions';
import { formatAmount, formatUnit, scaleIngredient } from './format';

const byForm = new Map<string, Substitution>();
for (const s of substitutions) for (const f of s.forms) byForm.set(f.toLowerCase(), s);

/** The substitution chart entry for an ingredient, if it has one. */
export function findSubstitution(ingredient: Ingredient): Substitution | undefined {
  if (ingredient.substitute === false) return undefined;
  if (typeof ingredient.substitute === 'string') return substitutions.find((s) => s.name === ingredient.substitute);
  return byForm.get(ingredient.name.toLowerCase()) ?? (ingredient.singular ? byForm.get(ingredient.singular.toLowerCase()) : undefined);
}

/** Units that convert into each other, in their smallest unit. */
const MEASURES: Record<string, { family: string; size: number }> = {
  teaspoon: { family: 'volume', size: 1 },
  tablespoon: { family: 'volume', size: 3 },
  cup: { family: 'volume', size: 48 },
  ounce: { family: 'weight', size: 1 },
  pound: { family: 'weight', size: 16 },
};

/** How many of `to` are in one `from`, or undefined when they don't convert. */
function unitRatio(from: string | undefined, to: string | undefined): number | undefined {
  if (from === to) return 1;
  const a = from ? MEASURES[from] : undefined;
  const b = to ? MEASURES[to] : undefined;
  return a && b && a.family === b.family ? a.size / b.size : undefined;
}

/** The nearest amount a kitchen measure shows: eighths and thirds. */
function kitchenRound(value: number): number {
  const eighths = Math.round(value * 8) / 8;
  const thirds = Math.round(value * 3) / 3;
  return Math.abs(thirds - value) < Math.abs(eighths - value) ? thirds : eighths;
}

const fits = (value: number) => value > 0 && Math.abs(kitchenRound(value) - value) <= value * 0.04;

/**
 * "2 tablespoons", "¼ cup", "1½ teaspoons": a volume in the largest spoon or cup
 * that measures it cleanly. Takes teaspoons, and the top of a range when given.
 */
function formatVolume(low: number, high?: number): string {
  const top = high ?? low;
  if (top < 0.1) return 'a pinch';
  const choices: [string, number][] = [
    ['cup', 48],
    ['tablespoon', 3],
  ];
  for (const [unit, size] of choices) {
    const min = unit === 'cup' ? 0.25 : 1;
    if (low / size >= min && fits(low / size) && (high === undefined || fits(high / size))) {
      return measure(low / size, high === undefined ? undefined : high / size, unit);
    }
  }
  return measure(low, high, 'teaspoon');
}

function measure(low: number, high: number | undefined, unit: string | undefined): string {
  const number = high === undefined ? formatAmount(low) : `${formatAmount(low)}–${formatAmount(high)}`;
  return unit ? `${number} ${formatUnit(unit, high ?? low)}` : number;
}

/** An amount of the part, in its own unit, made nicer for spoons and cups. */
function partAmount(part: SubstitutePart, low: number, high?: number): string {
  if (part.unit && MEASURES[part.unit]?.family === 'volume') {
    const size = MEASURES[part.unit].size;
    return formatVolume(low * size, high === undefined ? undefined : high * size);
  }
  return measure(low, high, part.unit);
}

export interface SubstituteView {
  /** "Instead of 2 cups buttermilk", or "For every 1 cup buttermilk" when it can't be scaled. */
  heading: string;
  /** Pick any one; each line is one thing to add. */
  options: { lines: { amount: string; name: string }[]; note?: string }[];
  note?: string;
}

/**
 * The substitutes for an ingredient, measured for the amount being used: the same
 * `scale`, `fraction` and `quantity` that `scaleIngredient` takes. Undefined when
 * the ingredient has no entry in the chart.
 */
export function substituteFor(
  ingredient: Ingredient,
  use: { scale: number; fraction?: number; quantity?: number; maxQuantity?: number },
): SubstituteView | undefined {
  const entry = findSubstitution(ingredient);
  if (!entry) return undefined;

  const base = use.quantity ?? ingredient.quantity;
  const top = use.quantity !== undefined ? use.maxQuantity : ingredient.maxQuantity;
  const factor = use.scale * (use.quantity !== undefined ? 1 : (use.fraction ?? 1));
  const convert = unitRatio(ingredient.unit, entry.amount.unit);
  // How many of the chart's amounts the recipe calls for, e.g. 2 for 2 cups of buttermilk.
  const low = base !== undefined && convert !== undefined ? (base * factor * convert) / entry.amount.quantity : undefined;
  const high = low !== undefined && top !== undefined && convert !== undefined ? (top * factor * convert) / entry.amount.quantity : undefined;

  if (low === undefined) {
    // No amount, or a unit the chart can't convert: show the chart as written.
    return {
      heading: `For every ${measure(entry.amount.quantity, undefined, entry.amount.unit)} ${entry.name.toLowerCase()}`,
      options: entry.options.map((o) => ({ note: o.note, lines: o.parts.map((p) => partLine(p, 1, undefined, entry)) })),
      note: entry.note,
    };
  }

  const line = scaleIngredient(ingredient, use);
  return {
    heading: `Instead of ${[line.amount, line.name].filter(Boolean).join(' ')}`,
    options: entry.options.map((o) => ({ note: o.note, lines: o.parts.map((p) => partLine(p, low, high, entry)) })),
    note: entry.note,
  };
}

function partLine(part: SubstitutePart, times: number, timesHigh: number | undefined, entry: Substitution) {
  if (part.toMake) {
    // Fill up to the whole amount being replaced, in the chart's unit.
    const unit = entry.amount.unit;
    const whole = { unit, name: '' };
    const low = entry.amount.quantity * times;
    const high = timesHigh === undefined ? undefined : entry.amount.quantity * timesHigh;
    return { amount: 'enough', name: `${part.name} to make ${partAmount(whole, low, high)}` };
  }
  if (part.quantity === undefined) return { amount: '', name: part.name };
  const low = part.quantity * times;
  const high =
    part.maxQuantity !== undefined
      ? part.maxQuantity * (timesHigh ?? times)
      : timesHigh === undefined
        ? undefined
        : part.quantity * timesHigh;
  return { amount: partAmount(part, low, high), name: part.name };
}
