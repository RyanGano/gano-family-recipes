// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { sourdoughStarter } from '../api/recipes/sourdough-starter';
import { applyPicks } from '../lib/choices';
import { cookSteps } from '../lib/cookSteps';
import { screenSpeech } from '../lib/speech';
import { RecipeCard } from './RecipeCard';

beforeEach(() => localStorage.clear());
afterEach(cleanup);

it('shows a step warning on the recipe card', async () => {
  render(<RecipeCard slug="sourdough-starter" />);
  expect((await screen.findByText(/Do not rinse starter off in the sink/)).textContent).toContain('Warning');
});

it('reads the warning aloud before the instruction', () => {
  const recipe = applyPicks(sourdoughStarter, { day: 'feed' });
  const screens = cookSteps(recipe, []);
  const n = screens.findIndex((s) => s.step.id === 'discard');
  const said = screenSpeech(recipe, screens, n + 1, 1);
  expect(said).toContain('Warning: Never put starter down the sink');
  expect(said.indexOf('Warning:')).toBeLessThan(said.indexOf('Stir the starter.'));
});
