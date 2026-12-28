// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Submission } from '../../lib/share/api';

const create = vi.fn(async (_body: unknown) => ({ id: 'new1' }));
vi.mock('../../lib/share/api', async (real) => ({
  ...(await real<typeof import('../../lib/share/api')>()),
  sharingEnabled: true,
  currentUser: () => ({ name: 'Kristen' }),
  ensureUser: async () => ({ name: 'Kristen' }),
  share: { create: (body: unknown) => create(body) },
}));
const { VersionStart } = await import('./VersionStart');
const { ReviewStep } = await import('./ReviewStep');
const { allRecipes } = await import('../../api/recipes');
const { versionOf } = await import('../../api/basedOn');
const { setRecipeSource } = await import('../../api');
setRecipeSource(async () => allRecipes);

beforeEach(() => {
  localStorage.clear();
  create.mockClear();
  window.scrollTo = () => {};
});
afterEach(cleanup);

it('offers only recipes that are not versions themselves', async () => {
  render(<VersionStart />);
  fireEvent.change(await screen.findByRole('searchbox'), { target: { value: 'butter' } });
  expect(screen.getByRole('link', { name: /Buttery Rolls/ }).getAttribute('href')).toBe('/share/version/buttery-rolls');
  expect(screen.queryByRole('link', { name: /Garlic Parmesan/ })).toBeNull();
  expect(screen.getByText(/Garlic Parmesan Butter Rolls is a version of Buttery Rolls/)).toBeTruthy();
});

it('sends the recipe picked and only what is different', async () => {
  render(<VersionStart base="buttery-rolls" />);
  const title = await screen.findByLabelText(/What's yours called/);
  fireEvent.change(title, { target: { value: 'Buttery Rolls' } });
  fireEvent.click(screen.getByRole('button', { name: /Next/ }));
  expect(screen.getByText(/already has a recipe with that name/)).toBeTruthy();
  fireEvent.change(title, { target: { value: 'Honey Rolls' } });
  fireEvent.click(screen.getByRole('button', { name: /Next/ }));

  const next = screen.getByRole('button', { name: /Next/ }) as HTMLButtonElement;
  expect(next.disabled).toBe(true);
  fireEvent.click(screen.getAllByRole('button', { name: /milk/ })[0]);
  fireEvent.click(screen.getByRole('button', { name: 'Leave it out' }));
  fireEvent.change(screen.getByLabelText('Add an ingredient'), { target: { value: '2 tablespoons honey' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  fireEvent.click(screen.getByRole('tab', { name: 'Steps' }));
  fireEvent.click(screen.getAllByRole('button', { name: /Let the dough rise/ })[0]);
  fireEvent.change(screen.getByLabelText('What do you do differently?'), { target: { value: 'Two hours' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  fireEvent.click(next);
  await waitFor(() => expect(create).toHaveBeenCalled());
  const body = create.mock.calls[0][0] as { text: string };
  expect(body).toMatchObject({ title: 'Honey Rolls', basedOn: 'buttery-rolls', hold: true });
  expect(body.text).toMatch(/- Leave out: .*milk/);
  expect(body.text).toContain('- Add: 2 tablespoons honey');
  expect(body.text).toContain('Let the dough rise: Two hours');
});

it('reviews only the steps that differ, until asked for every one', async () => {
  const draft = structuredClone({ ...versionOf(allRecipes.find((r) => r.slug === 'buttery-rolls')!), slug: 'honey-rolls', title: 'Honey Rolls' });
  const total = draft.steps.length;
  draft.steps.find((s) => s.id === 'rise-1')!.text = 'Let it rise for 2 hours.';
  const s = { id: 'x', title: 'Honey Rolls', stage: 'review', ownerName: 'Kristen', isChange: false, basedOn: 'buttery-rolls', draft, photos: [], openQuestions: [], filled: [], changed: [], flags: [], messages: [] } as unknown as Submission;
  const { container } = render(<ReviewStep submission={s} reload={async () => {}} />);
  expect(container.textContent).toContain(`${total - 1} of ${total} steps are the same`);
  expect(container.querySelectorAll('.share-step')).toHaveLength(1);
  expect(screen.getByText('Different')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Show every screen' }));
  expect(container.querySelectorAll('.share-step')).toHaveLength(total);
});
