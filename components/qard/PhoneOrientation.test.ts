import { afterEach, expect, it, vi } from 'vitest';
import manifest from '@/app/manifest';
import { watchPhoneOrientation } from './PhoneOrientation';

afterEach(() => vi.unstubAllGlobals());

function device(width = 390, height = 844, touches = 5) {
  const orientation = Object.assign(new EventTarget(), {
    type: 'portrait-primary',
    lock: vi.fn(async () => {}),
  });
  const win = Object.assign(new EventTarget(), {
    screen: { width, height, orientation },
    innerWidth: width,
    innerHeight: height,
  });
  vi.stubGlobal('navigator', { maxTouchPoints: touches });
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', new EventTarget());
  const notice = {
    open: false,
    showModal: vi.fn(() => { notice.open = true; }),
    close: vi.fn(() => { notice.open = false; }),
  };
  const start = () => watchPhoneOrientation(notice as unknown as HTMLDialogElement);
  return { win, orientation, notice, start };
}

it('requests upright portrait for installed Qard and capable phone browsers', () => {
  expect(manifest().orientation).toBe('portrait-primary');
  const { orientation, start } = device();
  const stop = start();
  expect(orientation.lock).toHaveBeenCalledWith('portrait-primary');
  document.dispatchEvent(new Event('fullscreenchange'));
  expect(orientation.lock).toHaveBeenCalledTimes(2);
  stop?.();
  document.dispatchEvent(new Event('fullscreenchange'));
  expect(orientation.lock).toHaveBeenCalledTimes(2);
});

it('handles both sides and landscape launch when Chrome refuses the lock', async () => {
  const { win, orientation, notice, start } = device(844, 390);
  orientation.lock.mockRejectedValue(new Error('Fullscreen required'));
  orientation.type = 'landscape-primary';
  const stop = start();
  await Promise.resolve();
  expect(notice.open).toBe(true);
  orientation.type = 'landscape-secondary';
  orientation.dispatchEvent(new Event('change'));
  win.dispatchEvent(new Event('resize'));
  expect(notice.showModal).toHaveBeenCalledTimes(1);
  orientation.type = 'portrait-primary';
  orientation.dispatchEvent(new Event('change'));
  expect(notice.open).toBe(false);
  stop?.();
  orientation.type = 'landscape-primary';
  orientation.dispatchEvent(new Event('change'));
  expect(notice.open).toBe(false);
});

it('supports older iPhones without mistaking the keyboard for rotation', () => {
  const { win, notice, start } = device();
  Reflect.deleteProperty(win.screen, 'orientation');
  const stop = start();
  win.innerHeight = 250;
  win.dispatchEvent(new Event('resize'));
  expect(notice.open).toBe(false);
  win.innerWidth = 844;
  win.innerHeight = 390;
  win.dispatchEvent(new Event('resize'));
  expect(notice.open).toBe(true);
  stop?.();
  expect(notice.open).toBe(false);
});

it.each([[1366, 768, 0], [1024, 768, 5], [800, 390, 0]])(
  'leaves desktop and tablet screens alone (%i×%i, %i touches)',
  (width, height, touches) => {
    const { orientation, notice, start } = device(width, height, touches);
    orientation.type = 'landscape-primary';
    start();
    expect(orientation.lock).not.toHaveBeenCalled();
    expect(notice.open).toBe(false);
  },
);
