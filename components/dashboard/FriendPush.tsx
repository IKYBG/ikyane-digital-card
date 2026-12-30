'use client';
import { useEffect, useRef, useState } from 'react';
import { Bell, Loader2 } from 'lucide-react';
import { haptic } from '@/lib/qard/haptics';
import s from './FriendsView.module.css';

type Bridge = (
  ask: boolean,
) => Promise<{ status: 'denied' | 'ready' | 'unavailable'; token?: string }>;
function bridge() {
  return (window as Window & { qardFriendPush?: Bridge }).qardFriendPush;
}
async function register(
  action: 'enable' | 'disable' | 'status',
  token?: string,
) {
  const response = await fetch('/api/friends/notifications', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, token }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error();
  const result = await response.json();
  if (typeof result.enabled !== 'boolean') throw new Error();
  return result.enabled as boolean;
}

export function useFriendPush(available: boolean) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const locked = useRef(false);
  useEffect(() => {
    const native = bridge();
    if (!available || !native) return;
    let live = true;
    let registeredToken: string | undefined;
    async function refresh() {
      if (!live || locked.current || document.hidden) return;
      locked.current = true;
      setBusy(true);
      try {
        const active = await register('status');
        if (!live) return;
        setEnabled(active);
        setMessage('');
        if (active) {
          const result = await native!(false);
          if (!live) return;
          if (result.status === 'denied') {
            setEnabled(await register('disable'));
            setMessage(
              'Pour recevoir les alertes, autorisez Qard dans Réglages → Notifications.',
            );
          } else if (!result.token) throw new Error();
          else if (registeredToken !== result.token) {
            if (!(await register('enable', result.token))) throw new Error();
            registeredToken = result.token;
          }
        }
      } catch {
        if (live)
          setMessage(
            'Impossible de vérifier les notifications. Touchez pour réessayer.',
          );
      } finally {
        locked.current = false;
        if (live) setBusy(false);
      }
    }
    queueMicrotask(() => void refresh());
    document.addEventListener('visibilitychange', refresh);
    return () => {
      live = false;
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [available]);
  async function toggle() {
    const native = bridge();
    if (!native || locked.current) return;
    locked.current = true;
    setBusy(true);
    setMessage('');
    try {
      if (enabled === null) {
        setEnabled(await register('status'));
        return;
      }
      if (enabled) setEnabled(await register('disable'));
      else {
        const result = await native(true);
        if (result.status === 'denied') {
          setMessage(
            'Autorisez Qard dans Réglages → Notifications → Qard, puis réessayez.',
          );
          return;
        }
        if (!result.token || !(await register('enable', result.token)))
          throw new Error();
        setEnabled(true);
      }
      haptic('selection');
    } catch {
      setMessage('Modification non confirmée. Touchez pour réessayer.');
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return enabled === null && !message && !busy
    ? null
    : { enabled, busy, message, toggle };
}
export function PushSetting({
  enabled,
  busy,
  message,
  toggle,
}: NonNullable<ReturnType<typeof useFriendPush>>) {
  return (
    <div className={s.permission}>
      <button
        type="button"
        disabled={busy}
        role="switch"
        aria-busy={busy}
        aria-checked={!!enabled}
        aria-describedby="push-info"
        onClick={() => void toggle()}
      >
        <Bell size={20} />
        Notifications d’amis
        <i aria-hidden="true">
          {busy && <Loader2 size={15} className="spin" />}
        </i>
      </button>
      <output id="push-info">
        {message || 'Être prévenu sur cet iPhone, même si Qard est fermée.'}
      </output>
    </div>
  );
}
