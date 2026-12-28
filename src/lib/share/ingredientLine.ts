import type { Ingredient } from '../../api/types';
import { formatAmount, formatUnit } from '../format';

/** "1½ cups milk, warmed" */
export function ingredientLine(i: Ingredient): string {
  const amount = i.quantity === undefined ? '' : `${formatAmount(i.quantity)}${i.maxQuantity ? `–${formatAmount(i.maxQuantity)}` : ''} `;
  const unit = i.unit ? `${formatUnit(i.unit, i.maxQuantity ?? i.quantity ?? 1)} ` : '';
  return `${amount}${unit}${i.name}${i.note ? `, ${i.note}` : ''}`;
}
