// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { versionOf } from '../../../api/basedOn';
import { allRecipes } from '../../../api/recipes';
import type { Recipe } from '../../../api/types';
import type { AdminApi, AdminSummary, CookPhoto, PreapprovedSender, Submission } from '../../../lib/share/api';
import type { AdminMealSummary, SentMeal } from '../../../lib/share/meals';
import { TimersProvider } from '../../../lib/timers';
import { WakeLockProvider } from '../../../lib/wakeLock';
import { Inbox } from './AdminInbox';
import { MealDesk } from './AdminMeal';
import { Desk } from './AdminReview';

const draft: Recipe = {
  slug: 'moms-pot-roast',
  title: "Mom's Pot Roast",
  from: 'Grandma Ruth',
  category: 'Mains',
  yield: { amount: 6, unit: 'servings' },
  sections: ['Roast'],
  ingredients: [{ id: 'roast', section: 'Roast', quantity: 3, unit: 'pound', name: 'chuck roast' }],
  steps: [{ id: 'roast', section: 'Roast', title: 'Roast it', text: 'Roast the meat until fork tender.', uses: [{ ref: 'roast' }] }],
  quickSteps: [{ id: 'quick-roast', section: 'Roast', title: 'Roast it', text: 'Roast until fork tender.', uses: [{ ref: 'roast' }] }],
};

const submission = (over: Partial<Submission> = {}): Submission => ({
  id: 'abc123',
  title: "Mom's Pot Roast",
  from: 'Grandma Ruth',
  stage: 'approval',
  ownerName: 'Jenny',
  isChange: false,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-02T00:00:00Z',
  photos: [
    { id: 'c1', role: 'card', url: 'https://api.test/c1' },
    { id: 'd1', role: 'dish', url: 'https://api.test/d1' },
  ],
  transcript: { text: 'Pot Roast\n3 lb chuck roast', unclear: [] },
  openQuestions: [],
  draft,
  filled: [{ text: 'Roast about 3 hours', where: 'Roast it' }],
  changed: [],
  flags: [],
  cardPhotosOnRecipe: false,
  dishPhotoOnRecipe: true,
  messages: [{ id: 1, author: 'agent', kind: 'notes', body: 'Could use a resting timer.', private: true, at: '2026-12-02T00:00:00Z' }],
  ...over,
});

function fakeApi(s: Submission, list: AdminSummary[] = [], photos: CookPhoto[] = [], turnedAway: CookPhoto[] = []) {
  return {
    photos: vi.fn(async () => photos),
    turnedAway: vi.fn(async () => turnedAway),
    approvePhoto: vi.fn(async () => undefined),
    declinePhoto: vi.fn(async () => undefined),
    list: vi.fn(async () => list),
    get: vi.fn(async () => s),
    edit: vi.fn(async () => undefined),
    approve: vi.fn(async () => undefined),
    sendBack: vi.fn(async () => undefined),
    recall: vi.fn(async () => undefined),
    decline: vi.fn(async () => undefined),
    reconsider: vi.fn(async () => undefined),
    hide: vi.fn(async () => undefined),
    unhide: vi.fn(async () => undefined),
    subscribePush: vi.fn(async () => undefined),
    photosUp: vi.fn(async () => [] as CookPhoto[]),
    meals: {
      list: vi.fn(async () => [] as AdminMealSummary[]),
      get: vi.fn(async (): Promise<SentMeal> => {
        throw new Error('no meal');
      }),
      edit: vi.fn(async () => undefined),
      approve: vi.fn(async () => undefined),
      sendBack: vi.fn(async () => undefined),
      decline: vi.fn(async () => undefined),
      hide: vi.fn(async () => undefined),
      unhide: vi.fn(async () => undefined),
    },
    preapproved: vi.fn(async () => [] as PreapprovedSender[]),
    senders: vi.fn(async () => [{ id: 'u1', name: 'Jo', titles: ['Salsa', 'Pot Roast'], photos: 1, lastSent: '2026-12-01T00:00:00Z' }]),
    deviceCode: vi.fn(async (_id: string) => ({ code: 'k7mp4xqd', expiresAt: '2026-12-02T00:00:00Z' })),
    setPreapproved: vi.fn(async (_id: string, _on: boolean) => undefined),
    unsubscribePush: vi.fn(async () => undefined),
  } satisfies AdminApi;
}

const wrap = (ui: React.ReactNode) =>
  render(
    <WakeLockProvider>
      <TimersProvider>{ui}</TimersProvider>
    </WakeLockProvider>,
  );

beforeAll(() => {
  window.scrollTo = () => {};
});
afterEach(cleanup);

describe('admin inbox', () => {
  it('puts recipes waiting on the admin first, and says what the rest wait on', async () => {
    const row = (id: string, title: string, stage: AdminSummary['stage'], flags = 0): AdminSummary => ({ id, title, stage, ownerName: 'Sam', flags, isChange: false, updatedAt: '' });
    wrap(<Inbox api={fakeApi(submission(), [row('a', 'Lemon Bars', 'approval', 1), row('b', 'Tamales', 'questions'), row('c', 'Aunt Jo’s Chili', 'live')])} name="Ryan" />);
    const heads = await screen.findAllByRole('heading', { level: 2 });
    expect(heads.map((h) => h.textContent)).toEqual(['Waiting for you · 1', 'Waiting on them · 1', 'Live · 1']);
    expect(screen.getByText("Waiting on Sam's answers")).toBeTruthy();
    expect(screen.getByText(/⚠ 1 flag$/)).toBeTruthy();
    const open = (title: string) => (screen.getByRole('heading', { name: new RegExp(`^${title}`) }).closest('details') as HTMLDetailsElement).open;
    expect([open('Waiting for you'), open('Waiting on them'), open('Live')]).toEqual([true, false, false]);
    // Only a finished recipe can be hidden: the others still need something done.
    expect(screen.getAllByRole('button', { name: /^Hide / }).map((b) => b.getAttribute('aria-label'))).toEqual(['Hide Aunt Jo’s Chili']);
  });

  it('says so when nothing waits on the admin, and sorts turned-down and stopped recipes apart', async () => {
    const row = (id: string, stage: AdminSummary['stage']): AdminSummary => ({ id, title: id, stage, ownerName: 'Sam', flags: 0, isChange: false, updatedAt: '' });
    wrap(<Inbox api={fakeApi(submission(), [row('a', 'declined'), row('b', 'withdrawn'), row('c', 'publishing')])} name="Ryan" />);
    const heads = await screen.findAllByRole('heading', { level: 2 });
    expect(heads.map((h) => h.textContent)).toEqual(['Waiting for you · 0', 'Being worked on · 1', 'Not added · 1', 'Stopped · 1']);
    expect(screen.getByText('Nothing needs you right now.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Hide c' })).toBeNull();
  });

  it('hides a finished recipe after asking, and puts it back from "Hidden"', async () => {
    const lemon: AdminSummary = { id: 'a', title: 'Lemon Bars', stage: 'declined', ownerName: 'Sam', flags: 0, isChange: false, updatedAt: '' };
    const api = fakeApi(submission(), [lemon]);
    api.list.mockResolvedValueOnce([lemon]).mockResolvedValueOnce([{ ...lemon, hidden: true }]).mockResolvedValue([lemon]);
    wrap(<Inbox api={api} name="Ryan" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Hide Lemon Bars' }));
    expect(screen.getByText(/Nothing is deleted/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(api.hide).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Hide Lemon Bars' }));
    fireEvent.click(screen.getByRole('button', { name: 'Hide it' }));
    await waitFor(() => expect(api.hide).toHaveBeenCalledWith('a'));
    expect(await screen.findByRole('heading', { name: 'Hidden · 1' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: /^Not added/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Put back' }));
    await waitFor(() => expect(api.unhide).toHaveBeenCalledWith('a'));
    expect(await screen.findByRole('heading', { name: 'Not added · 1' })).toBeTruthy();
  });

  it('shows family photos waiting to go up, and puts one up when approved', async () => {
    const photo: CookPhoto = { id: 'p1', recipe: 'sugar-cookies', url: '/api/recipes/cook-photos/p1/image', by: 'Lisa', status: 'waiting', at: '' };
    const api = fakeApi(submission(), [], [photo]);
    wrap(<Inbox api={api} name="Ryan" />);
    expect(await screen.findByText('Photos to look at · 1')).toBeTruthy();
    expect(screen.getByText('From Lisa')).toBeTruthy();
    expect(await screen.findByText('Sugar Cookies')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Put it up' }));
    await waitFor(() => expect(screen.queryByText('Photos to look at · 1')).toBeNull());
    expect(api.approvePhoto).toHaveBeenCalledWith('p1');
    expect(api.declinePhoto).not.toHaveBeenCalled();
  });

  it('lists photos turned away automatically with why, and never shows their image', async () => {
    const rejected: CookPhoto = {
      id: 'r1',
      recipe: 'sugar-cookies',
      url: '',
      by: 'Sam',
      status: 'rejected',
      at: '2026-12-08T18:00:00Z',
      reason: 'Mostly text (60 words covering about 32% of the picture), with nothing that looks like food.',
    };
    const { container } = wrap(<Inbox api={fakeApi(submission(), [], [], [rejected])} name="Ryan" />);
    expect(await screen.findByText('Photos turned away automatically · 1')).toBeTruthy();
    expect(screen.getByText(rejected.reason!)).toBeTruthy();
    expect(screen.getByText(/From Sam · Dec 8/)).toBeTruthy();
    expect(container.querySelector('.admin-turned-away img')).toBeNull();
  });
});

describe('review desk', () => {
  it('shows the draft, the private notes, and the photo choices as decided', async () => {
    wrap(<Desk api={fakeApi(submission())} id="abc123" />);
    expect((await screen.findAllByRole('heading', { level: 1, name: "Mom's Pot Roast" })).length).toBeGreaterThan(0);
    expect(screen.getByText('Could use a resting timer.')).toBeTruthy();
    expect((screen.getByLabelText('Put the card photos on the recipe too') as HTMLInputElement).checked).toBe(false);
    expect((screen.getByLabelText("Use Jenny's dish photo") as HTMLInputElement).checked).toBe(true);
    expect(screen.getByText(/Recipe checks pass/)).toBeTruthy();
  });

  it("shows the note the owner sent along", async () => {
    const sent = { id: 2, author: 'user' as const, kind: 'sent-for-approval', body: 'Mom used the big blue pot.', private: false, at: '2026-12-02T00:00:00Z' };
    wrap(<Desk api={fakeApi(submission({ messages: [sent] }))} id="abc123" />);
    expect(await screen.findByRole('heading', { name: 'Note from Jenny' })).toBeTruthy();
    expect(screen.getAllByText('Mom used the big blue pot.').length).toBeGreaterThan(0);
  });

  it('sends the draft back to the agent with the note', async () => {
    const api = fakeApi(submission());
    wrap(<Desk api={api} id="abc123" />);
    fireEvent.click(await screen.findByRole('button', { name: /Send back with a note/ }));
    fireEvent.change(screen.getByLabelText('Note for the agent'), { target: { value: 'Rest the meat 10 minutes' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send it back' }));
    await waitFor(() => expect(api.sendBack).toHaveBeenCalledWith('abc123', 'Rest the meat 10 minutes'));
  });

  it('saves a photo choice', async () => {
    const api = fakeApi(submission());
    wrap(<Desk api={api} id="abc123" />);
    fireEvent.click(await screen.findByLabelText('Put the card photos on the recipe too'));
    await waitFor(() => expect(api.edit).toHaveBeenCalledWith('abc123', { cardPhotos: true, dishPhoto: true }));
  });

  it('keeps card photos off a recipe adapted from a book or website', async () => {
    const api = fakeApi(submission({ draft: { ...draft, source: 'Betty Crocker Cookbook' } }));
    wrap(<Desk api={api} id="abc123" />);
    const box = (await screen.findByLabelText("No card photos: it's adapted from Betty Crocker Cookbook")) as HTMLInputElement;
    expect(box.checked).toBe(false);
    expect(box.disabled).toBe(true);
    expect(screen.getAllByText('Betty Crocker Cookbook').length).toBeGreaterThan(0);
  });

  it('fails a check when a change takes away a step a recipe based on it needs', async () => {
    const rolls = structuredClone(allRecipes.find((r) => r.slug === 'buttery-rolls')!);
    rolls.steps = rolls.steps.filter((x) => x.id !== 'rise-1');
    wrap(<Desk api={fakeApi(submission({ isChange: true, liveSlug: rolls.slug, draft: rolls }))} id="abc123" />);
    expect(await screen.findByText(/Doesn't fit Garlic Parmesan Butter Rolls, which is based on this/)).toBeTruthy();
    const why = screen.getByRole('heading', { name: "Doesn't fit Garlic Parmesan Butter Rolls" }).closest('article')!;
    expect(why.textContent).toContain('"rise-1"');
  });

  it("opens a version of a recipe on what's different, and says it follows the first one", async () => {
    const rolls = allRecipes.find((r) => r.slug === 'buttery-rolls')!;
    const version = structuredClone({ ...versionOf(rolls), slug: 'honey-rolls', title: 'Honey Rolls' });
    version.steps.find((x) => x.id === 'rise-1')!.text = 'Let it rise for 2 hours.';
    wrap(<Desk api={fakeApi(submission({ basedOn: rolls.slug, draft: version }))} id="abc123" />);
    const card = (await screen.findByRole('heading', { name: "What's different from Buttery Rolls" })).closest('article')!;
    expect(card.textContent).toContain('Let it rise for 2 hours.');
    expect(card.querySelectorAll('.admin-changes__label')).toHaveLength(1);
    expect(screen.getByText(/Based on Buttery Rolls\. It gets later updates/)).toBeTruthy();
  });

  it('flags a title already in the box', async () => {
    wrap(<Desk api={fakeApi(submission({ draft: { ...draft, title: 'Breakfast Puffs' } }))} id="abc123" />);
    expect(await screen.findByText(/The box already has "Breakfast Puffs"/)).toBeTruthy();
  });
});

describe('make it live', () => {
  it('starts the publish and shows that it is publishing', async () => {
    const api = fakeApi(submission());
    api.get.mockResolvedValueOnce(submission()).mockResolvedValue(submission({ stage: 'publishing', updatedAt: '2026-12-03T00:00:00Z' }));
    wrap(<Desk api={api} id="abc123" />);
    fireEvent.click(await screen.findByRole('button', { name: '✓ Make it live' }));
    await waitFor(() => expect(api.approve).toHaveBeenCalledWith('abc123'));
    expect(await screen.findByText(/it's in the box in a few minutes/)).toBeTruthy();
  });

  it('says why the last publish failed', async () => {
    const failed = { id: 9, author: 'admin' as const, kind: 'publish-failed', body: 'npm test failed', url: 'https://github.com/run/1', private: true, at: '' };
    wrap(<Desk api={fakeApi(submission({ messages: [failed] }))} id="abc123" />);
    expect(await screen.findByText(/The last publish failed: npm test failed/)).toBeTruthy();
  });
});

describe('a recipe the admin sent back', () => {
  const message = (id: number, kind: string, author: 'user' | 'agent' | 'admin' = 'admin') => ({ id, author, kind, body: '', private: false, at: '' });
  const sentBack = [message(1, 'sent-for-approval', 'user'), message(2, 'sent-back'), message(3, 'questions', 'agent')];

  it('can be put back in review, ready to make live', async () => {
    const api = fakeApi(submission());
    api.get
      .mockResolvedValueOnce(submission({ stage: 'questions', messages: sentBack }))
      .mockResolvedValue(submission({ updatedAt: '2026-12-03T00:00:00Z', messages: [...sentBack, message(4, 'recalled')] }));
    wrap(<Desk api={api} id="abc123" />);
    const button = await screen.findByRole('button', { name: '↩ Put it back in review' });
    expect(screen.queryByRole('button', { name: '✓ Make it live' })).toBeNull();
    fireEvent.click(button);
    expect(await screen.findByRole('button', { name: '✓ Make it live' })).toBeTruthy();
    expect(api.recall).toHaveBeenCalledWith('abc123');
    expect(screen.queryByRole('button', { name: '↩ Put it back in review' })).toBeNull();
  });

  it.each([
    ['was never sent back', [message(1, 'questions', 'agent')]],
    ['has had a change asked for since', [...sentBack, message(4, 'approved'), message(5, 'change', 'user')]],
  ])('offers nothing on one that %s', async (_, messages) => {
    wrap(<Desk api={fakeApi(submission({ stage: 'questions', messages }))} id="abc123" />);
    expect(await screen.findByRole('button', { name: 'Decline' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '↩ Put it back in review' })).toBeNull();
  });
});

describe('a declined recipe', () => {
  const declined = (author: 'agent' | 'admin') =>
    submission({
      stage: 'declined',
      messages: [{ id: 2, author, kind: 'declined', body: "It's from a cookbook.", private: false, at: '' }],
    });

  it('goes back to the agent with an optional note', async () => {
    const api = fakeApi(declined('agent'));
    wrap(<Desk api={api} id="abc123" />);
    expect(await screen.findByText(/The agent turned this down: “It's from a cookbook.”/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Decline' })).toBeNull();
    fireEvent.change(screen.getByLabelText('Note for the agent'), { target: { value: 'Books are fine now.' } });
    fireEvent.click(screen.getByRole('button', { name: '↻ Send back to the agent' }));
    await waitFor(() => expect(api.reconsider).toHaveBeenCalledWith('abc123', 'Books are fine now.'));
  });

  it('needs no note, and works on one the admin turned down', async () => {
    const api = fakeApi(declined('admin'));
    wrap(<Desk api={api} id="abc123" />);
    expect(await screen.findByText(/You turned this down/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '↻ Send back to the agent' }));
    await waitFor(() => expect(api.reconsider).toHaveBeenCalledWith('abc123', undefined));
  });
});

describe('pre-approving a sender', () => {
  const lisa: PreapprovedSender = { id: 'u1', name: 'Lisa', since: '2026-12-08T18:00:00Z' };
  const photo = (id: string): CookPhoto => ({ id, recipe: 'sugar-cookies', url: `/p/${id}`, by: 'Lisa', status: 'waiting', at: '', ownerId: 'u1' });

  it('is a tick on the review desk, saved right away, and leaves this recipe waiting', async () => {
    const api = fakeApi(submission({ ownerId: 'u9', ownerPreapproved: false }));
    wrap(<Desk api={api} id="abc123" />);
    const tick = (await screen.findByRole('checkbox', { name: /Pre-approve Jenny/ })) as HTMLInputElement;
    expect(tick.checked).toBe(false);
    fireEvent.click(tick);
    await waitFor(() => expect(tick.checked).toBe(true));
    expect(api.setPreapproved).toHaveBeenCalledWith('u9', true);
    expect(api.approve).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: '✓ Make it live' })).toBeTruthy();
  });

  it('leaves the tick off and says why when it could not be saved', async () => {
    const api = fakeApi(submission({ ownerId: 'u9' }));
    api.setPreapproved.mockRejectedValueOnce(new Error('No connection'));
    wrap(<Desk api={api} id="abc123" />);
    const tick = (await screen.findByRole('checkbox', { name: /Pre-approve Jenny/ })) as HTMLInputElement;
    fireEvent.click(tick);
    expect(await screen.findByText('No connection')).toBeTruthy();
    expect(tick.checked).toBe(false);
  });

  it('is one tick per person in the photo queue, then lists them with a way to stop', async () => {
    const api = fakeApi(submission(), [], [photo('p1'), photo('p2')]);
    api.preapproved.mockResolvedValueOnce([]).mockResolvedValueOnce([lisa]).mockResolvedValue([]);
    wrap(<Inbox api={api} name="Ryan" />);
    fireEvent.click(await screen.findByRole('checkbox', { name: /Pre-approve Lisa/ }));
    expect(await screen.findByRole('heading', { name: 'Pre-approved · 1' })).toBeTruthy();
    expect(api.setPreapproved).toHaveBeenLastCalledWith('u1', true);
    fireEvent.click(screen.getByRole('button', { name: 'Stop pre-approving Lisa' }));
    await waitFor(() => expect(screen.queryByRole('heading', { name: /^Pre-approved/ })).toBeNull());
    expect(api.setPreapproved).toHaveBeenLastCalledWith('u1', false);
  });

  it('lets the admin take down a photo that is up, after asking', async () => {
    const api = fakeApi(submission());
    api.photosUp.mockResolvedValue([{ ...photo('p1'), status: 'approved' }]);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
    wrap(<Inbox api={api} name="Ryan" />);
    const section = (await screen.findByText('Photos on recipes and meals')).closest('details') as HTMLDetailsElement;
    section.open = true;
    fireEvent(section, new Event('toggle'));
    const down = await screen.findByRole('button', { name: /^Take down Lisa's photo/ });
    fireEvent.click(down);
    expect(api.declinePhoto).not.toHaveBeenCalled();
    fireEvent.click(down);
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Take down/ })).toBeNull());
    expect(api.declinePhoto).toHaveBeenCalledWith('p1');
    confirm.mockRestore();
  });
});

describe('what changed', () => {
  it('opens on the change, old beside new, for a change to a live recipe', async () => {
    const live = allRecipes.find((r) => r.slug === 'red-pasta-sauce')!;
    const fixed = { ...live, steps: live.steps.map((s, i) => (i === 0 ? { ...s, text: 'A brand new first step.' } : s)) };
    wrap(<Desk api={fakeApi(submission({ isChange: true, liveSlug: live.slug, draft: fixed, title: live.title }))} id="abc123" />);
    expect((await screen.findByRole('button', { name: 'What changed' })).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('A brand new first step.')).toBeTruthy();
    expect(screen.getByText(live.steps[0].text)).toBeTruthy();
    expect(screen.getAllByText(/^Screen \d+$/)).toHaveLength(1);
  });
});

describe('meals', () => {
  const meal: SentMeal = {
    id: 'meal1',
    title: 'Taco Night',
    stage: 'approval',
    ownerName: 'Jenny',
    isChange: false,
    createdAt: '',
    updatedAt: '2026-12-02T00:00:00Z',
    photos: [{ id: 'p1', role: 'dish', url: 'https://api.test/p1' }],
    photosOnMeal: true,
    dishes: [
      { id: 'salsa', name: 'Salsa', way: 'make', ready: true, submission: { id: 'sub1', title: 'Salsa', stage: 'approval', slug: 'our-salsa', needsYou: false } },
      { id: 'chips', name: 'Chips', way: 'buy', buy: '1 big bag', ready: true },
    ],
    openQuestions: [],
    draft: {
      slug: 'taco-night',
      title: 'Taco Night',
      cuisine: 'Mexican',
      dishes: [{ id: 'salsa', name: 'Salsa', recipe: 'our-salsa' }, { id: 'chips', name: 'Chips', storeBought: { buy: '1 big bag' } }],
    },
    messages: [],
  };

  it('lists a meal waiting for the admin with its recipes', async () => {
    const api = fakeApi(submission(), [{ id: 'sub1', title: 'Salsa', stage: 'approval', ownerName: 'Jenny', flags: 0, isChange: false, updatedAt: '' }]);
    api.meals.list.mockResolvedValue([{ id: 'meal1', title: 'Taco Night', stage: 'approval', ownerName: 'Jenny', ready: 2, dishes: 2, submissions: ['sub1'], isChange: false, hidden: false, updatedAt: '' }]);
    wrap(<Inbox api={api} name="Ryan" />);
    const group = (await screen.findByRole('heading', { name: 'Meals for you · 1' })).closest('details')!;
    await waitFor(() => expect([...group.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['/admin/meal/meal1', '/admin/sub1']));
  });

  it('can be OK’d before its recipes are in, and have its photo left off', async () => {
    const api = fakeApi(submission());
    api.meals.get.mockResolvedValue(meal);
    wrap(<MealDesk api={api} id="meal1" />);
    expect(await screen.findByText('✓ Meal checks pass')).toBeTruthy();
    expect(screen.getByText('It goes in after its last recipe does.')).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Put the photo on the meal' }));
    await waitFor(() => expect(api.meals.edit).toHaveBeenCalledWith('meal1', { photos: false }));
    fireEvent.click(screen.getByRole('button', { name: '✓ OK it' }));
    await waitFor(() => expect(api.meals.approve).toHaveBeenCalledWith('meal1'));
  });
});
