// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiBase } from './api';
import { pushState, turnOnPush } from './push';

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

  it('is blocked when the browser refused', async () => {
    stubBrowser('denied');
    expect(await pushState()).toBe('blocked');
  });
});
