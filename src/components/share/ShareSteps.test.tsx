// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Submission } from '../../lib/share/api';

const create = vi.fn(async (_body: unknown) => ({ id: 'new1' }));
const send = vi.fn(async (_id: string, _note?: string) => undefined);
const mine = vi.fn(async () => [] as { id: string; title: string; stage: string }[]);
const review = vi.fn(async (_id: string, _body: unknown) => undefined);
const preapproved = vi.fn(async () => false);
const reconsider = vi.fn(async (_id: string, _note?: string) => undefined);

vi.mock('../../lib/share/api', async (real) => ({
  ...(await real<typeof import('../../lib/share/api')>()),
  sharingEnabled: true,
  currentUser: () => ({ name: 'Jenny' }),
  ensureUser: async () => ({ name: 'Jenny' }),
  isPreapproved: () => preapproved(),
  share: {
    create: (body: unknown) => create(body),
    send: (id: string, note?: string) => send(id, note),
    mine: () => mine(),
    review: (id: string, body: unknown) => review(id, body),
    reconsider: (id: string, note?: string) => reconsider(id, note),
    answers: vi.fn(),
    reading: vi.fn(),
  },
}));

const { QuestionsStep } = await import('./QuestionsStep');
const { ReadingStep } = await import('./ReadingStep');
const { PhotoStep } = await import('./PhotoStep');
const { ShareStart } = await import('./ShareStart');
const { ReviewStep } = await import('./ReviewStep');
const { LiveStep } = await import('./LiveStep');
const { Stopped } = await import('./ShareFlow');
const { allRecipes } = await import('../../api/recipes');
const { setRecipeSource } = await import('../../api');

const submission = (over: Partial<Submission> = {}): Submission => ({
  id: 'abc123',
  title: "Mom's Pot Roast",
  stage: 'questions',
  ownerName: 'Jenny',
  isChange: false,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-02T00:00:00Z',
  photos: [],
  openQuestions: [],
  filled: [],
  changed: [],
  flags: [],
  cardPhotosOnRecipe: false,
  dishPhotoOnRecipe: false,
  messages: [],
  ...over,
});

const reload = async () => {};
const checked = (name: string) => screen.getByRole('radio', { name: new RegExp(name) }).getAttribute('aria-checked');

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', '/share');
  window.scrollTo = () => {};
});
afterEach(cleanup);

describe('questions', () => {
  const s = submission({ openQuestions: [{ id: 'q1', text: 'How long does it roast?', choices: ['3 hours', '4 hours'] }] });

  it('shows the best guess as already picked, and moves the tick when another is tapped', () => {
    render(<QuestionsStep submission={s} reload={reload} />);
    expect(checked('3 hours')).toBe('true');
    expect(screen.getByRole('radio', { name: /3 hours/ }).textContent).toContain('Our best guess');
    expect(checked('4 hours')).toBe('false');

    fireEvent.click(screen.getByRole('radio', { name: /4 hours/ }));
    expect(checked('3 hours')).toBe('false');
    expect(checked('4 hours')).toBe('true');

    fireEvent.click(screen.getByRole('radio', { name: /3 hours/ }));
    expect(checked('3 hours')).toBe('true');
  });
});

describe('reading', () => {
  const s = submission({ stage: 'check-reading', transcript: { text: 'Bake at 3?0 degrees', unclear: [{ text: '3?0', guesses: ['350', '375'] }] } });

  it('keeps the question showing after a pick, marks it, and undoes on a second tap', () => {
    render(<ReadingStep submission={s} reload={reload} />);
    const box = screen.getByRole('textbox') as HTMLTextAreaElement;

    fireEvent.click(screen.getByRole('radio', { name: '350' }));
    expect(checked('350')).toBe('true');
    expect(box.value).toBe('Bake at 350 degrees');

    fireEvent.click(screen.getByRole('radio', { name: '375' }));
    expect(checked('375')).toBe('true');
    expect(box.value).toBe('Bake at 375 degrees');

    fireEvent.click(screen.getByRole('radio', { name: '375' }));
    expect(checked('375')).toBe('false');
    expect(box.value).toBe('Bake at 3?0 degrees');
  });
});

describe('photos', () => {
  it('offers the camera as well as the photo library', () => {
    const { container } = render(<PhotoStep submission={submission({ stage: 'new' })} reload={reload} />);
    expect(screen.getByRole('button', { name: /Take a photo of the card/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Choose from your photos/ })).toBeTruthy();
    expect(container.querySelectorAll('input[capture="environment"]').length).toBe(2);
  });

  it('asks for the finished dish on a screen of its own after the card, and can skip it', async () => {
    const card = { id: 'p1', role: 'card' as const, url: '/p1' };
    render(<PhotoStep submission={submission({ stage: 'new', photos: [card] })} reload={reload} />);
    expect(screen.queryByText(/finished dish · optional/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Next: the finished dish ›' }));
    expect(screen.getByText(/finished dish · optional/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Take a photo/ })).toBeTruthy();
    expect(screen.getByText('The finished dish', { selector: '[aria-current="step"]' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Skip and send it in ›' }));
    await waitFor(() => expect(send).toHaveBeenCalledWith('abc123', undefined));
  });

  it('sends a note typed beside the card photos along with them', async () => {
    const card = { id: 'p1', role: 'card' as const, url: '/p1' };
    render(<PhotoStep submission={submission({ stage: 'new', photos: [card] })} reload={reload} />);
    fireEvent.change(screen.getByRole('textbox', { name: /Anything to add/ }), { target: { value: ' We use sweet potatoes instead. ' } });

    fireEvent.click(screen.getByRole('button', { name: 'Next: the finished dish ›' }));
    fireEvent.click(screen.getByRole('button', { name: 'Skip and send it in ›' }));
    await waitFor(() => expect(send).toHaveBeenCalledWith('abc123', 'We use sweet potatoes instead.'));
  });

  it('asks a typed recipe for its note on the dish screen', () => {
    render(<PhotoStep submission={submission({ stage: 'new', sourceText: '3 lb roast' })} reload={reload} />);
    expect(screen.getByRole('textbox', { name: /Anything to add/ })).toBeTruthy();
  });

  it('takes a typed recipe straight to the finished dish', () => {
    render(<PhotoStep submission={submission({ stage: 'new', sourceText: '3 lb roast' })} reload={reload} />);
    expect(screen.getByText(/finished dish · optional/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Take a photo of the card/ })).toBeNull();
    expect(screen.queryByRole('button', { name: '‹ Back' })).toBeNull();
  });
});

describe('start', () => {
  const name = (title: string) => fireEvent.change(screen.getByPlaceholderText("Mom's Pot Roast"), { target: { value: title } });

  it('keeps what was typed across a refresh', () => {
    render(<ShareStart />);
    name('Pot Roast');
    cleanup();
    render(<ShareStart />);
    expect((screen.getByPlaceholderText("Mom's Pot Roast") as HTMLInputElement).value).toBe('Pot Roast');
  });

  it('asks about the recipe first, then starts it from "Take photos" and replaces the form in history', async () => {
    const length = window.history.length;
    render(<ShareStart />);
    expect(screen.queryByRole('button', { name: /Take photos/ })).toBeNull();
    name('Pot Roast');
    fireEvent.click(screen.getByRole('button', { name: 'Next: the recipe ›' }));
    fireEvent.click(screen.getByRole('button', { name: /Take photos/ }));
    await waitFor(() => expect(window.location.pathname).toBe('/share/new1'));
    expect(window.history.length).toBe(length);
    expect(create).toHaveBeenCalledOnce();
  });

  it('holds a typed recipe so the dish photo can be added before it is sent', async () => {
    create.mockClear();
    render(<ShareStart />);
    name('Pot Roast');
    fireEvent.click(screen.getByRole('button', { name: 'Next: the recipe ›' }));
    fireEvent.click(screen.getByRole('button', { name: /Type it in/ }));
    fireEvent.change(screen.getByPlaceholderText(/Ingredients and directions/), { target: { value: '3 lb roast, roast 3 hours' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next ›' }));
    await waitFor(() => expect(create).toHaveBeenCalledOnce());
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ text: '3 lb roast, roast 3 hours', hold: true }));
  });

  it('does not go on without a name, and points at the empty box', () => {
    create.mockClear();
    render(<ShareStart />);
    fireEvent.click(screen.getByRole('button', { name: 'Next: the recipe ›' }));
    expect(screen.queryByRole('button', { name: /Take photos/ })).toBeNull();
    expect(create).not.toHaveBeenCalled();
    expect(screen.getByText('Give it a name first.')).toBeTruthy();
  });

  it('offers to keep going with a recipe that has no photos yet', async () => {
    mine.mockResolvedValueOnce([{ id: 'old1', title: 'Pot Roast', stage: 'new' }]);
    render(<ShareStart />);
    expect(await screen.findByRole('link', { name: /Keep going with Pot Roast/ })).toBeTruthy();
  });
});

describe('review', () => {
  // The test pins its own "live" recipe, so an approved change to the real Gingersnap Cookies
  // (such as its shortening amount) can't turn this change into no change at all.
  const real = allRecipes.find((r) => r.slug === 'gingersnap-cookies')!;
  const withShortening = (quantity: number) => ({ ...real, ingredients: real.ingredients.map((i) => (i.id === 'shortening' ? { ...i, quantity } : i)) });
  const live = withShortening(1.5);
  const draft = withShortening(0.75);
  const change = submission({ stage: 'review', isChange: true, liveSlug: live.slug, draft, changed: [] });
  beforeAll(() => setRecipeSource(async () => allRecipes.map((r) => (r.slug === live.slug ? live : r))));
  afterAll(() => setRecipeSource(async () => allRecipes));

  it('shows an ingredient amount that a change alters, old beside new', async () => {
    render(<ReviewStep submission={change} reload={reload} />);
    expect(await screen.findByRole('heading', { name: "What's changing" })).toBeTruthy();
    expect(screen.getByText('1½ cups shortening')).toBeTruthy();
    expect(screen.getByText('¾ cup shortening')).toBeTruthy();
  });

  it('sends the whole-recipe note to the admin along with the recipe', async () => {
    review.mockClear();
    render(<ReviewStep submission={change} reload={reload} />);
    fireEvent.change(screen.getByPlaceholderText(/A note about the whole recipe/), { target: { value: 'Mom halved the shortening.' } });
    fireEvent.click(screen.getByRole('button', { name: /Send to/ }));
    await waitFor(() => expect(review).toHaveBeenCalledWith('abc123', { send: true, notes: [], filled: [], note: 'Mom halved the shortening.' }));
  });

  it('can still send the whole-recipe note back as a change', async () => {
    review.mockClear();
    render(<ReviewStep submission={change} reload={reload} />);
    fireEvent.change(screen.getByPlaceholderText(/A note about the whole recipe/), { target: { value: 'Use butter instead.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ask for changes' }));
    await waitFor(() => expect(review).toHaveBeenCalledWith('abc123', { send: false, notes: [{ step: '', note: 'Use butter instead.' }], filled: [] }));
  });

  it('shows what a change to Buttery Rolls does to the recipe based on it', async () => {
    const rolls = structuredClone(allRecipes.find((r) => r.slug === 'buttery-rolls')!);
    rolls.steps.find((x) => x.id === 'shape')!.text = 'Roll them tight.';
    rolls.steps.find((x) => x.id === 'rise-1')!.text = 'Cover with plastic wrap for about 1 hour.';
    render(<ReviewStep submission={submission({ stage: 'review', isChange: true, liveSlug: rolls.slug, draft: rolls, changed: ['shape', 'rise-1'] })} reload={reload} />);
    const card = (await screen.findByRole('heading', { name: 'Also changes Garlic Parmesan Butter Rolls' })).closest('article')!;
    expect([...card.querySelectorAll('.plain-list li')].map((li) => li.textContent)).toEqual(['Shape the rolls']);
    expect(card.querySelector('.also-changes__list--own')!.textContent).toContain('1 to 1½ hours');
  });

  const risen = () => {
    const rolls = structuredClone(allRecipes.find((r) => r.slug === 'buttery-rolls')!);
    rolls.steps.find((x) => x.id === 'rise-1')!.text = 'Cover with plastic wrap for about 1 hour.';
    return submission({ stage: 'review', isChange: true, liveSlug: rolls.slug, draft: rolls, changed: ['rise-1'] });
  };

  it('sends a pick to work the change into the other recipe back to the agent', async () => {
    review.mockClear();
    render(<ReviewStep submission={risen()} reload={reload} />);
    fireEvent.click(await screen.findByRole('radio', { name: /Work my change in/ }));
    expect((screen.getByRole('button', { name: /Send to/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Ask for changes' }));
    const note = "Also change Garlic Parmesan Butter Rolls, “Let the dough rise”: work this change in, and keep what's different there.";
    await waitFor(() => expect(review).toHaveBeenCalledWith('abc123', { send: false, notes: [{ step: '', note }], filled: [] }));
  });

  it('lets the change go ahead when the pick is put back', async () => {
    render(<ReviewStep submission={risen()} reload={reload} />);
    fireEvent.click(await screen.findByRole('radio', { name: /Make it the same as Buttery Rolls/ }));
    fireEvent.click(screen.getByRole('radio', { name: /Leave it as it is/ }));
    expect((screen.getByRole('button', { name: /Send to/ }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("offers no picks to a pre-approved sender on someone else's recipe, which the admin would not see first", async () => {
    render(<ReviewStep submission={{ ...risen(), ownerPreapproved: true, ownerName: 'Jenny' }} reload={reload} />);
    await screen.findByText('Keeps its own version');
    expect(screen.queryByRole('radio', { name: /Work my change in/ })).toBeNull();
    cleanup();
    render(<ReviewStep submission={{ ...risen(), ownerPreapproved: true, ownerName: 'Kristen' }} reload={reload} />);
    expect(await screen.findByRole('radio', { name: /Work my change in/ })).toBeTruthy();
  });

  it('says nothing about other recipes when none is based on the one changing', async () => {
    render(<ReviewStep submission={change} reload={reload} />);
    await screen.findByRole('heading', { name: "What's changing" });
    expect(document.querySelector('.also-changes')).toBeNull();
  });

  it('says which recipes a change may reach while it is being asked for', async () => {
    render(<LiveStep submission={submission({ stage: 'live', liveSlug: 'buttery-rolls' })} reload={reload} />);
    fireEvent.click(screen.getByRole('button', { name: /Ask for a change/ }));
    expect(await screen.findByText('Garlic Parmesan Butter Rolls')).toBeTruthy();
  });

  it('puts a pre-approved sender\'s recipe or change in the box, with no stop at the admin', () => {
    render(<ReviewStep submission={{ ...change, ownerPreapproved: true }} reload={reload} />);
    expect(screen.getByRole('button', { name: 'Make the change ›' })).toBeTruthy();
    cleanup();
    render(<ReviewStep submission={{ ...change, ownerPreapproved: true, isChange: false, liveSlug: null }} reload={reload} />);
    expect(screen.getByRole('button', { name: 'Put it in the box ›' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Send to/ })).toBeNull();
    expect(screen.getByText('Your recipe goes straight to the site.')).toBeTruthy();
    expect(document.body.textContent).not.toContain('Ryan');
  });

  it('tells a pre-approved sender when one draft still goes to the admin first', async () => {
    preapproved.mockResolvedValueOnce(true);
    render(<ReviewStep submission={{ ...change, ownerPreapproved: false }} reload={reload} />);
    expect(await screen.findByText(/Ryan needs to look at this one first/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Send to Ryan/ })).toBeTruthy();
  });

  it('says nothing about going straight to the site to someone not pre-approved', async () => {
    preapproved.mockClear();
    render(<ReviewStep submission={change} reload={reload} />);
    await waitFor(() => expect(preapproved).toHaveBeenCalled());
    expect(screen.queryByText(/straight to the site/)).toBeNull();
  });

  it('holds back the send while a screen has a note', () => {
    render(<ReviewStep submission={change} reload={reload} />);
    fireEvent.click(screen.getByRole('button', { name: 'Note on step 1' }));
    fireEvent.change(screen.getByLabelText('Your note on step 1'), { target: { value: 'Too hot.' } });
    expect((screen.getByRole('button', { name: /Send to/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/Your notes on screens go back as changes/)).toBeTruthy();
  });
});

describe('turned down', () => {
  const declined = (author: 'agent' | 'admin', more: Submission['messages'] = []) =>
    submission({
      stage: 'declined',
      messages: [{ id: 1, author, kind: 'declined', body: "It's from a cookbook.", private: false, at: '' }, ...more],
    });

  it('lets the sender ask the agent to look again, with a note', async () => {
    reconsider.mockClear();
    render(<Stopped submission={declined('agent')} reload={reload} />);
    expect(screen.getByText("It's from a cookbook.")).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Ask us to look again/ }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: "It's Grandma's version." } });
    fireEvent.click(screen.getByRole('button', { name: 'Look at it again' }));
    await waitFor(() => expect(reconsider).toHaveBeenCalledWith('abc123', "It's Grandma's version."));
  });

  it('sends no note when none is written', async () => {
    reconsider.mockClear();
    render(<Stopped submission={declined('agent')} reload={reload} />);
    fireEvent.click(screen.getByRole('button', { name: /Ask us to look again/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Look at it again' }));
    await waitFor(() => expect(reconsider).toHaveBeenCalledWith('abc123', undefined));
  });

  it('offers no second ask, and none after the admin turned it down', () => {
    const asked = { id: 2, author: 'user' as const, kind: 'reconsider', body: '', private: false, at: '' };
    render(<Stopped submission={declined('agent', [asked, { id: 3, author: 'agent', kind: 'declined', body: 'Still no.', private: false, at: '' }])} reload={reload} />);
    expect(screen.queryByRole('button', { name: /Ask us to look again/ })).toBeNull();
    cleanup();
    render(<Stopped submission={declined('admin')} reload={reload} />);
    expect(screen.queryByRole('button', { name: /Ask us to look again/ })).toBeNull();
  });
});
