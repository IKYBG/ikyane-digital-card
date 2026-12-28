'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/** Only the edge-to-edge iOS host opts in. Safari and older builds stay intact. */
export function NativeViewport() {
  const path = usePathname();
  useEffect(() => {
    if (!/Qard-iOS\/0\.2\b/.test(navigator.userAgent)) return;
    const root = document.documentElement;
    root.dataset.nativeIos = 'true';
    const dark =
      path.startsWith('/dashboard') ||
      path.startsWith('/u/') ||
      [
        '/',
        '/login',
        '/signup',
        '/forgot-password',
        '/reset-password',
      ].includes(path);
    root.dataset.nativeChrome = dark ? 'dark' : 'light';
    const host = window as Window & {
      webkit?: {
        messageHandlers?: {
          qard?: { postMessage: (body: object) => Promise<unknown> };
        };
      };
    };
    void host.webkit?.messageHandlers?.qard
      ?.postMessage({ action: 'chrome', light: dark })
      .catch(() => {});

    // Hide the dock only when a text keyboard actually reduces the viewport.
    // Focusing a field with a hardware keyboard must keep navigation available.
    const viewport = window.visualViewport;
    const updateKeyboard = () => {
      const field = document.activeElement;
      const editing =
        field instanceof HTMLElement &&
        (field.matches(
          'textarea, input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="file"])',
        ) ||
          field.isContentEditable);
      const open = Boolean(
        editing &&
        viewport &&
        viewport.scale === 1 &&
        window.innerHeight - viewport.height > 120,
      );
      root.dataset.nativeKeyboard = String(open);
    };
    updateKeyboard();
    viewport?.addEventListener('resize', updateKeyboard);
    document.addEventListener('focusin', updateKeyboard);
    document.addEventListener('focusout', updateKeyboard);
    return () => {
      viewport?.removeEventListener('resize', updateKeyboard);
      document.removeEventListener('focusin', updateKeyboard);
      document.removeEventListener('focusout', updateKeyboard);
      delete root.dataset.nativeKeyboard;
      delete root.dataset.nativeIos;
      delete root.dataset.nativeChrome;
    };
  }, [path]);
  return null;
}
