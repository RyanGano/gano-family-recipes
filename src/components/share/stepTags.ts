import type { Step } from '../../api/types';
import { formatTimerLength } from '../../lib/format';

/** Short tags for what a step does on the phone: heat, timers, checklist, tip. */
export function stepTags(step: Step): string[] {
  const tags: string[] = [];
  if (step.temperature) tags.push(`🌡 ${step.temperature.degrees}°${step.temperature.unit}`);
  for (const t of step.timers ?? []) tags.push(`⏱ ${formatTimerLength(t)}`);
  if (step.checklist?.length) tags.push('✓ checklist');
  if (step.whileWaiting) tags.push('while you wait');
  if (step.nightBefore) tags.push('night before');
  if (step.warning) tags.push('warning');
  if (step.check) tags.push('check');
  if (step.tip) tags.push('tip');
  return tags;
}
