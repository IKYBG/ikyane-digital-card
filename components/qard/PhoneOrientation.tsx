'use client';

import { useEffect, useRef } from 'react';
import { Smartphone } from 'lucide-react';

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: 'portrait-primary') => Promise<void>;
};

// Use the physical screen, not the viewport that shrinks with the keyboard.
export function watchPhoneOrientation(notice: HTMLDialogElement) {
  const screen = window.screen;
  const shortSide = Math.min(screen.width, screen.height);
  if (!navigator.maxTouchPoints || !shortSide || shortSide >= 600) return;

  const orientation = screen.orientation as LockableOrientation | undefined;
  const sync = () => {
    // Older WebKit can keep screen.width in portrait even when turned.
    const sideways = orientation?.type
      ? orientation.type.startsWith('landscape')
      : screen.width > screen.height ||
        (window.innerWidth > shortSide && window.innerWidth > window.innerHeight);
    if (sideways && !notice.open) notice.showModal();
    if (!sideways && notice.open) notice.close();
  };

  // Chrome can deny the lock in an ordinary tab. Never force full screen.
  const requestPortrait = async () => {
    sync();
    try {
      await orientation?.lock?.('portrait-primary');
    } catch {
      // The notice remains above open sheets until the phone is upright.
    }
  };

  void requestPortrait();
  orientation?.addEventListener('change', sync);
  window.addEventListener('resize', sync);
  const restore = (event: PageTransitionEvent) => {
    if (event.persisted) void requestPortrait();
  };
  window.addEventListener('pageshow', restore);
  document.addEventListener('fullscreenchange', requestPortrait);
  return () => {
    orientation?.removeEventListener('change', sync);
    window.removeEventListener('resize', sync);
    window.removeEventListener('pageshow', restore);
    document.removeEventListener('fullscreenchange', requestPortrait);
    if (notice.open) notice.close();
  };
}

export function PhoneOrientation() {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (ref.current) return watchPhoneOrientation(ref.current);
  }, []);

  return (
    <dialog
      ref={ref}
      className="q-portrait-notice"
      aria-labelledby="q-portrait-title"
      onCancel={(event) => event.preventDefault()}
    >
      <Smartphone size={40} strokeWidth={1.6} aria-hidden />
      <strong id="q-portrait-title">Redressez votre téléphone</strong>
      <span>Qard s’utilise en mode portrait.</span>
    </dialog>
  );
}
