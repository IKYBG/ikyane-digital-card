'use client';
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { UserRoundPlus, X } from 'lucide-react';
import * as motion from 'motion/react-m';
import { AnimatePresence, useReducedMotion } from 'motion/react';
import { createClient } from '@/lib/supabase/client';
import { haptic } from '@/lib/qard/haptics';
import { PushSetting, useFriendPush } from './FriendPush';
import s from './FriendsView.module.css';

const Count = createContext(0);
const Setting = createContext<ReactNode>(null);
export function InvitationBadge() {
  const n = useContext(Count);
  if (!n) return null;
  return (
    <output
      className={s.badge}
      aria-label={n + (n === 1 ? ' invitation reçue' : ' invitations reçues')}
    >
      <span key={n}>{n > 99 ? '99+' : n}</span>
    </output>
  );
}
export function NotificationSetting() {
  return useContext(Setting);
}

export function FriendInbox({
  user,
  pushAvailable,
  children,
}: {
  user: string;
  pushAvailable: boolean;
  children: ReactNode;
}) {
  const path = usePathname();
  const [count, setCount] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const reduced = useReducedMotion();
  const push = useFriendPush(pushAvailable);
  const known = useRef<Set<string> | null>(null);
  useEffect(() => {
    let live = true;
    let active: AbortController | undefined;
    let connected = false;
    const apply = (ids: string[]) => {
      const previous = known.current;
      const next = new Set(ids);
      known.current = next;
      setCount(next.size);
      const incoming = previous && ids.find((id) => !previous.has(id));
      setNotice((old) => incoming || (old && next.has(old) ? old : null));
      if (previous && (incoming || previous.size !== next.size))
        window.dispatchEvent(new Event('qard:invitations-changed'));
    };
    const sync = async () => {
      if (!live || document.hidden) return;
      active?.abort();
      const controller = new AbortController();
      active = controller;
      const timer = setTimeout(() => controller.abort(), 9000);
      try {
        const res = await fetch('/api/friends', {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (res.status === 401 && active === controller && live) {
          apply([]);
          return;
        }
        if (!res.ok) return;
        const { ids } = await res.json();
        if (live && active === controller && Array.isArray(ids)) apply(ids);
      } catch {
        /* Keep the last known count until reconnection. */
      } finally {
        clearTimeout(timer);
      }
    };
    // A server-confirmed list (including mutations) takes priority over an older read.
    const book = (event: Event) => {
      const detail = (event as CustomEvent<{ user: string; ids: string[] }>)
        .detail;
      if (detail.user !== user) return;
      active?.abort();
      active = undefined;
      known.current = new Set(detail.ids);
      setCount(known.current.size);
      setNotice(null);
    };
    const client = createClient();
    const channel = client.channel('invitations-' + user).on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'qard_friend_signals',
        filter: 'user_id=eq.' + user,
      },
      () => void sync(),
    );
    try {
      channel.subscribe((status) => {
        connected = status === 'SUBSCRIBED';
        if (connected) void sync();
      });
    } catch {
      // WebKit can reject the WebSocket synchronously on restricted networks.
      // Keep navigation and the HTTP fallback independent of the transport.
      connected = false;
    }
    void sync();
    let ticks = 0;
    const timer = setInterval(() => {
      if (!connected || ++ticks % 6 === 0) void sync();
    }, 20000);
    window.addEventListener('qard:invitations-read', book);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('online', sync);
    window.addEventListener('pageshow', sync);
    return () => {
      live = false;
      active?.abort();
      clearInterval(timer);
      void client.removeChannel(channel).catch(() => {});
      window.removeEventListener('qard:invitations-read', book);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('online', sync);
      window.removeEventListener('pageshow', sync);
    };
  }, [user]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(
      () => setNotice(null),
      path === '/dashboard/friends' ? 0 : 5500,
    );
    return () => clearTimeout(timer);
  }, [notice, path]);
  return (
    <Count.Provider value={count}>
      <Setting.Provider value={push ? <PushSetting {...push} /> : null}>
        {children}
      </Setting.Provider>
      <AnimatePresence>
        {notice && path !== '/dashboard/friends' && (
          <motion.output
            key="invitation"
            className={s.incoming}
            data-home={path === '/dashboard'}
            initial={reduced ? false : { y: -12, scale: 0.94, opacity: 0 }}
            style={{ transformOrigin: '92% 0%' }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={
              reduced ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.98 }
            }
            transition={{
              duration: reduced ? 0 : 0.28,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            <Link
              href="/dashboard/friends"
              scroll={false}
              onClick={() => {
                setNotice(null);
                haptic('selection');
              }}
            >
              <UserRoundPlus size={21} />
              <span>
                {count > 1
                  ? count + ' invitations en attente'
                  : 'Nouvelle demande d’ami'}
                <small>Voir les invitations</small>
              </span>
            </Link>
            <button
              type="button"
              aria-label="Fermer la notification"
              onClick={() => setNotice(null)}
            >
              <X size={18} />
            </button>
          </motion.output>
        )}
      </AnimatePresence>
    </Count.Provider>
  );
}
