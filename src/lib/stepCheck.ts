import type { CheckOption, StepCheck } from '../api/types';

/**
 * A step's check keeps its answer with the step's other ticks (`useChecked`), tagged with the
 * routine's day: yesterday's "bubbly" must not stand in for today's look.
 */
const prefix = (stepKey: string, day: number | undefined) => `see:${day ?? 'any'}:${stepKey}:`;

export function chosenOption(check: StepCheck, checked: string[], stepKey: string, day: number | undefined): CheckOption | undefined {
  return check.options.find((o) => checked.includes(prefix(stepKey, day) + o.id));
}

/** The ticks with this step's answer set to `option`, or cleared. */
export function withAnswer(checked: string[], stepKey: string, day: number | undefined, option: string | undefined): string[] {
  const own = prefix(stepKey, day);
  const rest = checked.filter((id) => !id.startsWith(own));
  return option === undefined ? rest : [...rest, own + option];
}
