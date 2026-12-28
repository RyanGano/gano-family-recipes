// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { MealEdit, MealSummary, SentDish, SentMeal } from '../../../lib/share/meals';

const { api } = vi.hoisted(() => ({
  api: { get: vi.fn(), create: vi.fn(), save: vi.fn(), finish: vi.fn(), review: vi.fn(), mine: vi.fn(), createRecipe: vi.fn(), myRecipes: vi.fn() },
}));

vi.mock('../../../lib/share/api', async (real) => ({
  ...(await real<typeof import('../../../lib/share/api')>()),
  sharingEnabled: true,
  currentUser: () => ({ name: 'Jo' }),
  ensureUser: async () => ({ name: 'Jo' }),
  isPreapproved: async () => false,
  share: { create: api.createRecipe, mine: api.myRecipes },
  call: async (method: string, path: string, body?: unknown) => {
    const [, id, move] = /^\/api\/recipes\/meals(?:\/(\w+))?(?:\/(\w+))?$/.exec(path) ?? [];
    if (method === 'GET') return id ? api.get(id) : api.mine();
    if (method === 'PUT') return api.save(id, body);
    if (!id) return api.create(body);
    if (move === 'finish') return api.finish(id);
    if (move === 'review') return api.review(id, body);
    throw new Error(`${method} ${path}`);
  },
}));

const { MealFlow } = await import('./MealFlow');
const { MealStart } = await import('./MealStart');
const { DishRecipe } = await import('./DishRecipe');
const { MineList } = await import('../MyRecipes');

const dish = (over: Partial<SentDish> & { name: string }): SentDish => ({ id: over.name.toLowerCase().replace(/ /g, '-'), ready: false, ...over });
const chips = dish({ name: 'Chips', way: 'buy', buy: '1 big bag', ready: true });
const sent = (stage: string, over = {}) => ({ id: 'sub1', title: 'Salsa', stage, needsYou: false, ...over }) as SentDish['submission'];
const meal = (over: Partial<SentMeal> = {}): SentMeal => ({
  id: 'meal1',
  title: 'Taco Night',
  from: 'Grandma Ruth',
  stage: 'building',
  ownerName: 'Jo',
  isChange: false,
  createdAt: '',
  updatedAt: '',
  photos: [],
  photosOnMeal: true,
  dishes: [],
  openQuestions: [],
  messages: [],
  ...over,
});
const show = async (over: Partial<SentMeal>) => {
  api.get.mockResolvedValue(meal(over));
  render(<MealFlow id="meal1" />);
  await screen.findAllByRole('heading', { level: 1, name: 'Taco Night' });
};
const saved = () => (api.save.mock.lastCall as [string, MealEdit])[1].dishes;

beforeEach(() => {
  localStorage.clear();
  window.scrollTo = () => {};
  window.history.replaceState(null, '', '/share/meal/meal1');
  Object.values(api).forEach((f) => f.mockReset().mockResolvedValue(undefined));
  api.mine.mockResolvedValue([]);
  api.myRecipes.mockResolvedValue([]);
});
afterEach(cleanup);

describe('starting a meal', () => {
  it('needs only a name and dishes, then opens its checklist', async () => {
    api.create.mockResolvedValue({ id: 'meal1' });
    render(<MealStart />);
    fireEvent.change(screen.getByLabelText('What do you call this meal?'), { target: { value: 'Taco Night' } });
    for (const name of ['Salsa', 'Chips']) {
      fireEvent.change(screen.getByLabelText('Add a dish'), { target: { value: name } });
      fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    }
    fireEvent.click(screen.getByRole('button', { name: /Start the meal/ }));
    await waitFor(() => expect(window.location.pathname).toBe('/share/meal/meal1'));
    expect(api.create).toHaveBeenCalledWith({ title: 'Taco Night', from: undefined, dishes: [{ name: 'Salsa' }, { name: 'Chips' }] });
  });
});

describe('the checklist', () => {
  it('offers a dish whose recipe has questions before one not started', async () => {
    await show({ dishes: [dish({ name: 'Beef' }), dish({ name: 'Salsa', way: 'make', submission: sent('questions') }), chips] });
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Salsa');
    expect(screen.getByText('1 of 3 dishes ready')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Answer our questions/ }));
    expect(window.location.pathname).toBe('/share/sub1');
  });

  it("carries on with a recipe's questions when its dish is tapped, even with nothing to buy yet", async () => {
    await show({ dishes: [dish({ name: 'Salsa', way: 'either', submission: sent('questions') }), chips] });
    expect(screen.getByRole('link', { name: /Salsa.*Questions/ }).getAttribute('href')).toBe('/share/sub1');
    expect(screen.getByRole('button', { name: /Answer our questions/ })).toBeTruthy();
  });

  it('asks what to buy once the recipe is with us, with a way on to the recipe', async () => {
    await show({ dishes: [dish({ name: 'Salsa', way: 'either', submission: sent('thinking') }), chips] });
    fireEvent.click(screen.getByRole('button', { name: /Say what to buy/ }));
    const sheet = within(screen.getByRole('dialog', { name: 'Salsa' }));
    fireEvent.change(sheet.getByLabelText('What should people pick up?'), { target: { value: '1 jar' } });
    fireEvent.click(sheet.getByRole('button', { name: /See the recipe/ }));
    await waitFor(() => expect(window.location.pathname).toBe('/share/sub1'));
    expect(saved()[0]).toMatchObject({ way: 'either', buy: '1 jar', submission: 'sub1' });
  });

  it('says there is nothing to do while the recipes are with us', async () => {
    await show({ dishes: [dish({ name: 'Salsa', way: 'make', submission: sent('thinking') }), chips] });
    expect(screen.getByText('Nothing for you right now')).toBeTruthy();
  });

  it('sorts out a dish as either, with a recipe from the box and something to buy', async () => {
    await show({ dishes: [dish({ name: 'Tortillas' }), chips] });
    fireEvent.click(screen.getByRole('button', { name: /Make it or buy it\? ›/ }));
    const sheet = within(screen.getByRole('dialog', { name: 'Tortillas' }));
    fireEvent.click(sheet.getByRole('radio', { name: 'Either' }));
    fireEvent.click(await sheet.findByRole('button', { name: /Use Tortillas/ }));
    fireEvent.change(sheet.getByLabelText('What should people pick up?'), { target: { value: '12 small ones' } });
    fireEvent.click(sheet.getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(saved()[0]).toMatchObject({ id: 'tortillas', way: 'either', recipe: 'tortillas', buy: '12 small ones' });
    expect(saved()[1]).toMatchObject({ id: 'chips', way: 'buy', buy: '1 big bag' });
  });

  it('asks for another way when a recipe was turned down', async () => {
    await show({ dishes: [dish({ name: 'Salsa', way: 'make', submission: sent('declined') }), chips] });
    fireEvent.click(screen.getByRole('button', { name: /Pick another way ›/ }));
    const sheet = within(screen.getByRole('dialog', { name: 'Salsa' }));
    expect(sheet.getByRole('link', { name: 'See it' }).getAttribute('href')).toBe('/share/sub1');
    fireEvent.click(sheet.getByRole('radio', { name: 'We buy it' }));
    fireEvent.change(sheet.getByLabelText('What should people pick up?'), { target: { value: '1 jar' } });
    fireEvent.click(sheet.getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(saved()[0]).toMatchObject({ way: 'buy', buy: '1 jar', submission: null }));
  });

  it('brings the meal together only once every dish is ready', async () => {
    await show({ dishes: [dish({ name: 'Salsa', way: 'make', submission: sent('approval'), ready: true }), chips] });
    fireEvent.click(screen.getByRole('button', { name: /Bring the meal together/ }));
    expect(screen.getByRole('button', { name: /Take a photo/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Mexican' }));
    fireEvent.click(screen.getByRole('button', { name: /Put it together/ }));
    await waitFor(() => expect(api.finish).toHaveBeenCalledWith('meal1'));
    expect(api.save).toHaveBeenCalledWith('meal1', expect.objectContaining({ cuisine: 'Mexican' }));
  });
});

it('adds a recipe for a dish without asking its name or whose it is again', async () => {
  api.get.mockResolvedValue(meal({ dishes: [dish({ name: 'Salsa', way: 'make' }), chips] }));
  api.createRecipe.mockResolvedValue({ id: 'sub1' });
  render(<DishRecipe mealId="meal1" dishId="salsa" />);
  fireEvent.click(await screen.findByRole('button', { name: /Take photos/ }));
  await waitFor(() => expect(window.location.pathname).toBe('/share/sub1'));
  expect(api.createRecipe).toHaveBeenCalledWith(expect.objectContaining({ title: 'Salsa', from: 'Grandma Ruth', meal: 'meal1', dish: 'salsa' }));
});

it('shows the draft meal, naming recipes not in the box yet, and sends it on', async () => {
  await show({
    stage: 'review',
    dishes: [dish({ name: 'Salsa', way: 'make', submission: sent('approval', { slug: 'salsa' }), ready: true }), chips],
    draft: {
      slug: 'taco-night',
      title: 'Taco Night',
      cuisine: 'Mexican',
      dishes: [{ id: 'salsa', name: 'Salsa', recipe: 'salsa' }, { id: 'chips', name: 'Chips', storeBought: { buy: '1 big bag' } }],
      notes: ['Make the salsa first.'],
    },
  });
  expect(screen.getByText(/on its way to the box/)).toBeTruthy();
  expect(screen.getByText('Make the salsa first.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /Send to Ryan/ }));
  await waitFor(() => expect(api.review).toHaveBeenCalledWith('meal1', { send: true, note: undefined }));
});

it("says a pre-approved sender's meal goes to the site by itself, once its recipes are in", async () => {
  await show({
    stage: 'review',
    ownerPreapproved: true,
    dishes: [dish({ name: 'Salsa', way: 'make', submission: sent('publishing', { slug: 'salsa' }), ready: true }), chips],
    draft: { slug: 'taco-night', title: 'Taco Night', cuisine: 'Mexican', dishes: [{ id: 'chips', name: 'Chips', storeBought: { buy: '1 big bag' } }] },
  });
  expect(screen.getByText('Your meal goes straight to the site.').parentElement!.textContent).toContain('once the last of its recipes is in the box');
  expect(screen.getByRole('button', { name: /Put it in the box/ })).toBeTruthy();
  expect(document.body.textContent).not.toContain('Ryan');
});

it("lists a meal's recipes under it, and the others on their own", () => {
  const recipe = (id: string, title: string) => ({ id, title, stage: 'questions' as const, needsYou: true, hasNews: false, updatedAt: '' });
  const taco: MealSummary = { id: 'meal1', title: 'Taco Night', stage: 'building', needsYou: true, hasNews: false, ready: 1, dishes: 2, submissions: ['sub1'], updatedAt: '' };
  render(<MineList list={[recipe('sub1', 'Salsa'), recipe('sub2', 'Pot Roast')]} meals={[taco]} />);
  const nested = document.querySelector('.share-mine--nested') as HTMLElement;
  expect(within(nested).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/share/sub1']);
  expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/share/meal/meal1', '/share/sub1', '/share/sub2']);
});
