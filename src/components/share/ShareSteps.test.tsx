// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Submission } from '../../lib/share/api';

const create = vi.fn(async (_body: unknown) => ({ id: 'new1' }));
const send = vi.fn(async (_id: string) => undefined);
const mine = vi.fn(async () => [] as { id: string; title: string; stage: string }[]);

vi.mock('../../lib/share/api', async (real) => ({
  ...(await real<typeof import('../../lib/share/api')>()),
  sharingEnabled: true,
  currentUser: () => ({ name: 'Jenny' }),
  ensureUser: async () => ({ name: 'Jenny' }),
  share: {
    create: (body: unknown) => create(body),
    send: (id: string) => send(id),
    mine: () => mine(),
    answers: vi.fn(),
    reading: vi.fn(),
  },
}));

const { QuestionsStep } = await import('./QuestionsStep');
const { ReadingStep } = await import('./ReadingStep');
const { PhotoStep } = await import('./PhotoStep');
const { ShareStart } = await import('./ShareStart');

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
    await waitFor(() => expect(send).toHaveBeenCalledWith('abc123'));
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
