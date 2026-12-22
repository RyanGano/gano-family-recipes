// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiBase } from './api';
import { adminPushState, newsPushState, pushState, turnOffAdminPush, turnOffNewsPush, turnOffPush, turnOnAdminPush, turnOnNewsPush, turnOnPush } from './push';

const user = { id: 'u1', name: 'Ruth', token: 'secret-token' };
const subscription = {
  toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: 'p-key', auth: 'a-key' } }),
};

function stubBrowser(permission: NotificationPermission, answer: NotificationPermission = permission) {
  const registration = {
    pushManager: { getSubscription: vi.fn(async () => null), subscribe: vi.fn(async () => subscription) },
  };
  const Notification = Object.assign(function Notification() {}, {
    permission,
    requestPermission: vi.fn(async () => answer),
  });
  vi.stubGlobal('Notification', Notification);
  vi.stubGlobal('PushManager', function PushManager() {});
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { register: vi.fn(async () => registration), ready: Promise.resolve(registration), getRegistration: vi.fn(async () => registration) },
  });
  return { registration, Notification };
}

describe('turnOnPush', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    localStorage.setItem('share.user', JSON.stringify(user));
    fetchMock = vi.fn(async (url: string) =>
      url.endsWith('/api/push/key') ? new Response(JSON.stringify({ publicKey: 'BAAA' })) : new Response(null, { status: 204 }),
    );
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('subscribes this browser and saves it under the sender', async () => {
    const { registration } = stubBrowser('default', 'granted');

    expect(await turnOnPush()).toBe('on');

    expect(navigator.serviceWorker.register).toHaveBeenCalledWith('/sw.js');
    expect(registration.pushManager.subscribe).toHaveBeenCalledWith({ userVisibleOnly: true, applicationServerKey: new Uint8Array([4, 0, 0]) });
    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url).toBe(`${apiBase}/api/push/subscription`);
    expect(init.method).toBe('PUT');
    expect(init.headers).toEqual({ 'Content-Type': 'application/json', 'X-User': 'secret-token' });
    expect(JSON.parse(init.body as string)).toEqual({ endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: 'p-key', auth: 'a-key' } });
  });

  it('replaces a subscription made under an older server key', async () => {
    const { registration } = stubBrowser('default', 'granted');
    const stale = { ...subscription, options: { applicationServerKey: new Uint8Array([9, 9, 9]).buffer }, unsubscribe: vi.fn(async () => true) };
    registration.pushManager.getSubscription.mockResolvedValue(stale as never);

    expect(await turnOnPush()).toBe('on');

    expect(stale.unsubscribe).toHaveBeenCalled();
    expect(registration.pushManager.subscribe).toHaveBeenCalledWith({ userVisibleOnly: true, applicationServerKey: new Uint8Array([4, 0, 0]) });
  });

  it('keeps a subscription made under the current key', async () => {
    const { registration } = stubBrowser('default', 'granted');
    const current = { ...subscription, options: { applicationServerKey: new Uint8Array([4, 0, 0]).buffer }, unsubscribe: vi.fn() };
    registration.pushManager.getSubscription.mockResolvedValue(current as never);

    expect(await turnOnPush()).toBe('on');

    expect(current.unsubscribe).not.toHaveBeenCalled();
    expect(registration.pushManager.subscribe).not.toHaveBeenCalled();
  });

  it('saves nothing when permission is refused', async () => {
    stubBrowser('default', 'denied');

    expect(await turnOnPush()).toBe('blocked');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(navigator.serviceWorker.register).not.toHaveBeenCalled();
  });
});

describe('pushState', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is off until asked, and never asks on its own', async () => {
    const { Notification } = stubBrowser('default');

    expect(await pushState()).toBe('off');
    expect(Notification.requestPermission).not.toHaveBeenCalled();
  });

  it('is on when permission is granted and a subscription exists', async () => {
    const { registration } = stubBrowser('granted');
    registration.pushManager.getSubscription.mockResolvedValue(subscription as never);

    expect(await pushState()).toBe('on');
  });

  it('is off when the subscription was made under an older server key', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ publicKey: 'BAAA' }))));
    const { registration } = stubBrowser('granted');
    registration.pushManager.getSubscription.mockResolvedValue({ ...subscription, options: { applicationServerKey: new Uint8Array([9, 9, 9]).buffer } } as never);

    expect(await pushState()).toBe('off');
  });

  it('is on when the subscription was made under the current key', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ publicKey: 'BAAA' }))));
    const { registration } = stubBrowser('granted');
    registration.pushManager.getSubscription.mockResolvedValue({ ...subscription, options: { applicationServerKey: new Uint8Array([4, 0, 0]).buffer } } as never);

    expect(await pushState()).toBe('on');
  });

  it('is blocked when the browser refused', async () => {
    stubBrowser('denied');
    expect(await pushState()).toBe('blocked');
  });
});

describe('admin notices', () => {
  const endpoint = 'https://fcm.googleapis.com/fcm/send/abc';
  const adminApi = () => ({ subscribePush: vi.fn(async () => undefined), unsubscribePush: vi.fn(async () => undefined) });

  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ publicKey: 'BAAA' }))));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('saves this browser under the admin, and then reads as on', async () => {
    const { registration } = stubBrowser('default', 'granted');
    const api = adminApi();

    expect(await turnOnAdminPush(api)).toBe('on');

    expect(api.subscribePush).toHaveBeenCalledWith({ endpoint, keys: { p256dh: 'p-key', auth: 'a-key' } });
    registration.pushManager.getSubscription.mockResolvedValue({ ...subscription, endpoint } as never);
    (Notification as unknown as { permission: string }).permission = 'granted';
    expect(await adminPushState()).toBe('on');
  });

  it('is off for the admin when only a recipe sender subscribed here', async () => {
    const { registration } = stubBrowser('granted');
    registration.pushManager.getSubscription.mockResolvedValue({ ...subscription, endpoint } as never);

    expect(await pushState()).toBe('on');
    expect(await adminPushState()).toBe('off');
  });

  it('turning off removes it from the admin only', async () => {
    stubBrowser('granted');
    localStorage.setItem('share.adminPush', endpoint);
    const api = adminApi();

    expect(await turnOffAdminPush(api)).toBe('off');

    expect(api.unsubscribePush).toHaveBeenCalledWith(endpoint);
    expect(await adminPushState()).toBe('off');
  });
});

describe('new recipe notices', () => {
  const endpoint = 'https://fcm.googleapis.com/fcm/send/abc';
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn(async (url: string) =>
      url.endsWith('/api/push/key') ? new Response(JSON.stringify({ publicKey: 'BAAA' })) : new Response(null, { status: 204 }),
    );
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('signs this browser up without a name, and off again, leaving its other notices', async () => {
    const { registration } = stubBrowser('granted');
    registration.pushManager.getSubscription.mockResolvedValue({ ...subscription, endpoint } as never);
    localStorage.setItem('share.adminPush', endpoint);
    expect(await newsPushState()).toBe('off');

    expect(await turnOnNewsPush()).toBe('on');
    expect(await newsPushState()).toBe('on');
    const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
    expect([init.method, url]).toEqual(['PUT', `${apiBase}/api/recipe-news/subscription`]);
    expect(init.headers).toEqual({ 'Content-Type': 'application/json' });
    expect(JSON.parse(init.body as string)).toEqual({ endpoint, keys: { p256dh: 'p-key', auth: 'a-key' } });

    expect(await turnOffNewsPush()).toBe('off');
    expect(await newsPushState()).toBe('off');
    const [offUrl, off] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
    expect([off.method, offUrl]).toEqual(['DELETE', `${apiBase}/api/recipe-news/subscription`]);
    expect(JSON.parse(off.body as string)).toEqual({ endpoint });
    expect(await adminPushState()).toBe('on');
  });

  it('stays off when the server could not save it', async () => {
    const { registration } = stubBrowser('granted');
    registration.pushManager.getSubscription.mockResolvedValue({ ...subscription, endpoint } as never);
    fetchMock.mockImplementation(async (url: string) =>
      url.endsWith('/api/push/key') ? new Response(JSON.stringify({ publicKey: 'BAAA' })) : new Response('{}', { status: 500 }),
    );

    await expect(turnOnNewsPush()).rejects.toThrow();
    expect(await newsPushState()).toBe('off');
  });
});

describe('turnOffPush', () => {
  const endpoint = 'https://fcm.googleapis.com/fcm/send/abc';
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    localStorage.setItem('share.user', JSON.stringify(user));
    fetchMock = vi.fn(async (url: string) =>
      url.endsWith('/api/push/key') ? new Response(JSON.stringify({ publicKey: 'BAAA' })) : new Response(null, { status: 204 }),
    );
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("removes this browser from the sender's notices, and then reads as off", async () => {
    const { registration } = stubBrowser('granted');
    registration.pushManager.getSubscription.mockResolvedValue({ ...subscription, endpoint } as never);

    expect(await turnOffPush()).toBe('off');

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${apiBase}/api/push/subscription`);
    expect(init.method).toBe('DELETE');
    expect(init.headers).toEqual({ 'Content-Type': 'application/json', 'X-User': 'secret-token' });
    expect(JSON.parse(init.body as string)).toEqual({ endpoint });
    expect(await pushState()).toBe('off');
  });

  it("leaves the admin's notices on this browser alone", async () => {
    const { registration } = stubBrowser('granted');
    registration.pushManager.getSubscription.mockResolvedValue({ ...subscription, endpoint } as never);
    localStorage.setItem('share.adminPush', endpoint);

    await turnOffPush();

    expect(await adminPushState()).toBe('on');
  });

  it('reads as on again once the sender turns notices back on', async () => {
    const { registration } = stubBrowser('granted', 'granted');
    registration.pushManager.getSubscription.mockResolvedValue({ ...subscription, endpoint } as never);

    await turnOffPush();
    expect(await turnOnPush()).toBe('on');

    expect(await pushState()).toBe('on');
  });
});
