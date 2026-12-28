'use client';

import { useLayoutEffect, useSyncExternalStore } from 'react';
import { ArrowLeft } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';

/** Only the edge-to-edge iOS host opts in. Safari and older builds stay intact. */
export function NativeViewport() {
  const path = usePathname();
  const router = useRouter();
  const secondary =
    path.startsWith('/u/') || ['/terms', '/privacy'].includes(path);
  const returnTo = useSyncExternalStore(
    (listener) => {
      window.addEventListener('qard:context', listener);
      return () => window.removeEventListener('qard:context', listener);
    },
    () => {
      try {
        return secondary && /Qard-iOS\/0\.2\b/.test(navigator.userAgent)
          ? sessionStorage.getItem('qard:return')
          : null;
      } catch {
        return null;
      }
    },
    () => null,
  );
  useLayoutEffect(() => {
    if (!/Qard-iOS\/0\.2\b/.test(navigator.userAgent)) return;
    const root = document.documentElement;
    root.dataset.nativeIos = 'true';
    if (!secondary) {
      try {
        sessionStorage.removeItem('qard:return');
      } catch {}
    }
    const rememberReturn = (event: MouseEvent) => {
      const target =
        event.target instanceof Element
          ? event.target.closest('a[href]')
          : null;
      if (!target || event.defaultPrevented) return;
      const url = new URL(target.getAttribute('href')!, location.href);
      if (
        url.origin === location.origin &&
        (url.pathname.startsWith('/u/') ||
          ['/terms', '/privacy'].includes(url.pathname)) &&
        !secondary
      )
        try {
          sessionStorage.setItem('qard:return', path);
        } catch {}
    };
    document.addEventListener('click', rememberReturn, true);
    const dark =
      path === '/pricing' ||
      path.startsWith('/dashboard') ||
      path.startsWith('/u/') ||
      [
        '/',
        '/login',
        '/signup',
        '/onboarding',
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
      document.removeEventListener('click', rememberReturn, true);
      viewport?.removeEventListener('resize', updateKeyboard);
      document.removeEventListener('focusin', updateKeyboard);
      document.removeEventListener('focusout', updateKeyboard);
      delete root.dataset.nativeKeyboard;
      // These describe the host, not a route. Removing them between routes
      // briefly changes safe-area geometry while Next resolves scroll targets.
    };
  }, [path, secondary]);
  return returnTo ? (
    <button
      type="button"
      className="q-context-return"
      onClick={() => {
        const destination = returnTo;
        try {
          sessionStorage.removeItem('qard:return');
        } catch {}
        window.dispatchEvent(new Event('qard:context'));
        if (history.length > 1) router.back();
        else router.replace(destination);
      }}
    >
      <ArrowLeft size={17} />{' '}
      {returnTo.startsWith('/dashboard') ? 'Retour à mon espace' : 'Retour'}
    </button>
  ) : null;
}
