// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

vi.stubEnv('VITE_SHARE_API_URL', 'https://api.test');
const { App } = await import('../../../App');
const { LostDevice } = await import('../admin/LostDevice');
const { ApiError, currentUser, share } = await import('../../../lib/share/api');
const { devices, readDeviceData } = await import('../../../lib/share/devices');
const { resetFavoritesForTest, addFavorites } = await import('../../../lib/favorites');
const { setRecipeSource } = await import('../../../api');

/** A stand-in API: "METHOD /path" → its answer. Anything else is an empty list. */
let answers: Record<string, () => { status?: number; body?: unknown }>;
let sent: { call: string; body: unknown; user: string | null }[];

const JO = { id: 'jo', name: 'Jo', token: 'jo-key' };
const signIn = (user = JO) => localStorage.setItem('share.user', JSON.stringify(user));
const open = (path: string) => {
  window.history.replaceState(null, '', path);
  return render(<App />);
};
const calls = (call: string) => sent.filter((s) => s.call === call);

beforeEach(() => {
  localStorage.clear();
  resetFavoritesForTest();
  setRecipeSource({ list: async () => [], get: async () => undefined } as never);
  window.scrollTo = () => {};
  sent = [];
  answers = {
    'POST /api/devices/codes': () => ({ body: { id: 'watch1', code: 'k7mp4xqd', expiresAt: '2026-12-21T12:10:00Z' } }),
    'GET /api/devices/codes/watch1': () => ({ body: { used: false } }),
    'GET /api/users/me': () => ({ body: { devices: 2 } }),
  };
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const call = `${init.method ?? 'GET'} ${String(url).replace('https://api.test', '')}`;
    sent.push({ call, body: init.body ? JSON.parse(String(init.body)) : undefined, user: new Headers(init.headers).get('X-User') });
    const { status = 200, body = [] } = answers[call]?.() ?? {};
    return new Response(status === 204 ? null : JSON.stringify(body), { status });
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the device with the recipes', () => {
  it('shows one code, carries its favorites and starter log, and says when it was used', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    signIn();
    addFavorites(['sugar-cookies']);
    localStorage.setItem('routine.sourdough-starter', JSON.stringify({ started: '2026-12-17T08:00:00Z', done: [], remind: { time: '08:00', everyDays: 1, via: 'push' } }));
    open('/move/show');

    expect(await screen.findByText('K7MP-4XQD')).toBeTruthy();
    expect(calls('POST /api/devices/codes')).toHaveLength(1);
    expect(calls('POST /api/devices/codes')[0]).toMatchObject({
      user: 'jo-key',
      // The reminder is a push to this phone, so it stays.
      body: { data: { favorites: ['sugar-cookies'], routines: { 'sourdough-starter': { started: '2026-12-17T08:00:00Z', done: [] } } } },
    });
    expect(JSON.stringify(calls('POST /api/devices/codes')[0].body)).not.toContain('remind');

    answers['GET /api/devices/codes/watch1'] = () => ({ body: { used: true } });
    await vi.advanceTimersByTimeAsync(4100);
    expect(await screen.findByText('Your other device is ready')).toBeTruthy();
  });

  it('offers a new code once the old one expires', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    signIn();
    open('/move/show');
    await screen.findByText('K7MP-4XQD');
    answers['GET /api/devices/codes/watch1'] = () => ({ status: 404, body: { reason: 'bad-code', title: 'Gone' } });
    await vi.advanceTimersByTimeAsync(4100);

    fireEvent.click(await screen.findByRole('button', { name: 'Get a new code' }));

    expect(await screen.findByText('K7MP-4XQD')).toBeTruthy();
    expect(calls('POST /api/devices/codes')).toHaveLength(2);
  });

  it('makes no code when there is nothing to move', async () => {
    open('/move/show');
    expect(await screen.findByText(/nothing on this device to move/)).toBeTruthy();
    expect(calls('POST /api/devices/codes')).toHaveLength(0);
  });

  it('asks before signing out the others', async () => {
    signIn();
    answers['DELETE /api/devices/others'] = () => ({ status: 204 });
    open('/settings');
    fireEvent.click(await screen.findByText('Your recipes are on 2 devices'));
    fireEvent.click(screen.getByRole('button', { name: 'Sign out my other devices' }));
    expect(calls('DELETE /api/devices/others')).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: 'Sign them out' }));

    await waitFor(() => expect(screen.queryByText('Your recipes are on 2 devices')).toBeNull());
    expect(calls('DELETE /api/devices/others')).toHaveLength(1);
  });

  it('keeps everything here when removing it fails', async () => {
    signIn();
    answers['DELETE /api/devices/this'] = () => ({ status: 409, body: { reason: 'only-device', title: 'This is the only device' } });
    await expect(devices.signOutThis()).rejects.toThrow('This is the only device');
    expect(currentUser()).toEqual(JO);
  });
});

describe('the new device', () => {
  const preview = { name: 'Jo', theirs: { recipes: 4, meals: 1 }, here: null, data: { favorites: ['salsa', 'sugar-cookies'], routines: { 'sourdough-starter': { started: '2026-12-17T08:00:00Z', done: [] } } } };
  beforeEach(() => {
    answers['POST /api/devices/peek'] = () => ({ body: preview });
    answers['POST /api/devices/claim'] = () => ({ body: { ...JO, token: 'new-key', data: preview.data } });
  });

  it('takes a typed code, shows whose it is, and adds nothing until told to', async () => {
    addFavorites(['salsa']);
    open('/move');
    const box = await screen.findByLabelText('Type the code');
    fireEvent.change(box, { target: { value: 'k7m' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('alert').textContent).toContain('8 letters and numbers');

    fireEvent.change(box, { target: { value: 'k7mp-4xqd' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByText("Jo's recipes")).toBeTruthy();
    expect(window.location.pathname).toBe('/move/k7mp4xqd');
    expect(screen.getByText('Recipes sent in').nextSibling?.textContent).toBe('4');
    expect(currentUser()).toBeNull();
    expect(calls('POST /api/devices/claim')).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: 'Add them to this device' }));

    expect(await screen.findByText('Your recipes are here')).toBeTruthy();
    expect(currentUser()).toEqual({ id: 'jo', name: 'Jo', token: 'new-key' });
    expect(readDeviceData().favorites).toEqual(['salsa', 'sugar-cookies']);
    expect(readDeviceData().routines['sourdough-starter'].started).toBe('2026-12-17T08:00:00Z');
  });

  it('says it will combine recipes already here, and keeps its own key', async () => {
    signIn({ id: 'joanna', name: 'Joanna', token: 'own-key' });
    answers['POST /api/devices/peek'] = () => ({ body: { ...preview, here: { recipes: 1, meals: 0 } } });
    answers['POST /api/devices/claim'] = () => ({ body: { id: 'jo', name: 'Jo', token: null, data: null } });
    open('/move/k7mp4xqd');
    expect(await screen.findByText(/already has 1 recipe you sent in/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Add them to this device' }));

    await screen.findByText('Your recipes are here');
    expect(currentUser()).toEqual({ id: 'jo', name: 'Jo', token: 'own-key' });
  });

  it('keeps the starter log tended last', async () => {
    const here = { started: '2026-12-01T08:00:00Z', done: [{ at: '2026-12-20T08:00:00Z' }] };
    localStorage.setItem('routine.sourdough-starter', JSON.stringify(here));
    await devices.claim('k7mp4xqd');
    expect(readDeviceData().routines['sourdough-starter']).toEqual(here);
  });

  it('says so when a code no longer works', async () => {
    answers['POST /api/devices/peek'] = () => ({ status: 404, body: { reason: 'bad-code', title: "That code doesn't work." } });
    open('/move/k7mp4xqd');
    expect((await screen.findByRole('alert')).textContent).toBe("That code doesn't work.");
  });
});

it('a device signed out from another one can start over, with its old identity put aside', async () => {
  signIn();
  answers['GET /api/recipes/mine'] = () => ({ status: 401, body: { reason: 'no-user', title: 'Tell us your name first.' } });
  await expect(share.mine()).rejects.toThrow(/signed out from another one/);
  await expect(share.mine()).rejects.toBeInstanceOf(ApiError);
  expect(currentUser()).toBeNull();
  expect(JSON.parse(localStorage.getItem('share.user.signedOut')!)).toEqual(JO);
});

it('the admin finds someone by what they sent and makes them a code', async () => {
  const api = {
    senders: vi.fn(async () => [{ id: 'jo', name: 'Jo', titles: ['Salsa', 'Pot Roast'], photos: 1, lastSent: '' }]),
    deviceCode: vi.fn(async () => ({ code: 'k7mp4xqd', expiresAt: '' })),
  };
  const { container } = render(<LostDevice api={api as never} />);
  const details = container.querySelector('details')!;
  details.open = true;
  fireEvent(details, new Event('toggle'));
  const row = (await screen.findByText('Jo')).closest('li')!;
  expect(row.textContent).toContain('Salsa, Pot Roast · 1 photo');

  fireEvent.click(within(row).getByRole('button', { name: 'Make a code for Jo' }));

  expect(await within(row).findByText('K7MP-4XQD')).toBeTruthy();
  expect(api.deviceCode).toHaveBeenCalledWith('jo');
});
