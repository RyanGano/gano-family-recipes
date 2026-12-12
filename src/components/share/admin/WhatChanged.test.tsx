// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { WhatChanged } from './WhatChanged';
import { HIGH_ALTITUDE, NORMAL_ALTITUDE } from '../../../api/altitude';
import type { Recipe } from '../../../api/types';

const live: Recipe = {
  slug: 'pot-roast',
  title: 'Pot Roast',
  category: 'Mains',
  yield: { amount: 6, unit: 'servings' },
  sections: ['Roast'],
  ingredients: [{ id: 'roast', section: 'Roast', quantity: 3, unit: 'pound', name: 'chuck roast' }],
  steps: [{ id: 'roast', section: 'Roast', title: 'Roast', text: 'Roast 3 hours.', uses: [{ ref: 'roast' }] }],
  notes: ['Keeps 3 days.'],
};

describe('WhatChanged', () => {
  it('shows new quick steps as screens, and notes as text, never as JSON', () => {
    const after: Recipe = {
      ...live,
      quickSteps: [{ id: 'quick-roast', section: 'Roast', title: 'Brown and roast', text: 'Brown the roast, then roast 3 hours.', uses: [{ ref: 'roast' }] }],
      notes: [
        { text: 'Pan version: 2 hours.', when: NORMAL_ALTITUDE },
        { text: 'Pan version: 2½ hours.', when: HIGH_ALTITUDE },
      ],
    };
    const { container } = render(<WhatChanged before={live} after={after} />);
    expect(screen.getByRole('heading', { name: 'Quick screens (I know my way around)' })).toBeTruthy();
    expect(screen.getByText('Brown and roast')).toBeTruthy();
    expect(screen.getByText('Pan version: 2 hours. · Pan version: 2½ hours.')).toBeTruthy();
    expect(container.textContent).not.toMatch(/[{}[\]"]/);
  });
});
