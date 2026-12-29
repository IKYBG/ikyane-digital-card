'use client';
import {
  Component,
  createRef,
  createContext,
  useContext,
  type ReactNode,
  type MouseEvent,
} from 'react';
import {
  closeSection,
  returnMotion,
  type ReturnMotion,
} from '@/lib/qard/route-motion';
import { bindSwipe, completesSwipe } from '@/lib/qard/swipe';
import { haptic } from '@/lib/qard/haptics';
import {
  animateSection,
  captureOrigin,
  resolveOrigin,
  type Origin,
} from '@/lib/qard/section-motion';

const SectionParent = createContext<string | undefined>(undefined);
export const useSectionParent = () => useContext(SectionParent);
type Props = {
  trail: string[];
  path: string;
  reduced: boolean | null;
  children: ReactNode;
};
type Frame = {
  opening?: Origin;
  kind: ReturnMotion;
  layer: HTMLDivElement;
  face: HTMLElement;
};

function freeze(source: HTMLElement, kind: ReturnMotion): Frame {
  // This inert visual layer never owns listeners, focus or a form submission.
  // Exclude secrets, IDs and hidden Next segments before it enters the DOM.
  const copy = source.cloneNode(true) as HTMLElement;
  copy
    .querySelectorAll(
      'script,iframe,[hidden],dialog,.dashboard-sidebar, [style*="display: none"]',
    )
    .forEach((el) => el.remove());
  copy.querySelectorAll<HTMLInputElement>('input').forEach((el) => {
    if (
      el.type === 'password' ||
      el.type === 'hidden' ||
      /password|confirmation/i.test(
        el.id + ' ' + el.name + ' ' + el.autocomplete,
      )
    ) {
      el.removeAttribute('value');
      el.value = '';
    }
  });
  const lights = source.querySelectorAll('[data-ambient-light] > span');
  copy
    .querySelectorAll<HTMLElement>('[data-ambient-light] > span')
    .forEach((el, i) => {
      if (!lights[i]) return;
      el.style.animation = 'none';
      el.style.transform = getComputedStyle(lights[i]).transform;
    });
  copy.querySelectorAll('[id],[autofocus],[name]').forEach((el) => {
    el.removeAttribute('id');
    el.removeAttribute('name');
    el.removeAttribute('autofocus');
  });
  const layer = document.createElement('div');
  layer.className = 'q-return-layer';
  layer.dataset.returnKind = kind;
  layer.setAttribute('aria-hidden', 'true');
  layer.inert = true;
  copy.style.position = 'relative';
  copy.style.top = -window.scrollY + 'px';
  layer.append(copy);
  return { kind, layer, face: copy };
}

function backControl(root: HTMLElement) {
  return (
    root.querySelector<HTMLElement>(
      '[data-step-back], .card-topbar > a:first-child, main[data-pro] header > a:last-child, .auth-actions a[href="/login"]',
    ) ??
    document.querySelector<HTMLElement>('.q-context-return') ??
    root.querySelector<HTMLElement>('.auth-scene header a[href="/"]:last-child')
  );
}

// React's before-mutation phase gives us the actual screen at the instant
// navigation commits, including popstate, without intercepting next/link,
// holding the router open or starting an exit for a cancelled draft.
export class RouteReturn extends Component<Props, object, Frame | null> {
  private root = createRef<HTMLDivElement>();
  private release?: () => void;
  private openingMotion?: Animation;
  private pending: Origin | null = null;
  private origins = new Map<string, Origin>();
  private remember = (event: MouseEvent) => {
    this.pending = null;
    if (
      event.button ||
      event.metaKey ||
      event.altKey ||
      event.ctrlKey ||
      event.shiftKey ||
      !(event.target instanceof Element) ||
      window.innerWidth > 1000
    )
      return;
    const link = event.target.closest('a[href]');
    if (
      !(link instanceof HTMLAnchorElement) ||
      link.origin !== location.origin ||
      link.target ||
      link.hasAttribute('download')
    )
      return;
    if (
      !this.props.path.startsWith('/dashboard') ||
      link.pathname === this.props.path ||
      this.props.trail.includes(link.pathname)
    )
      return;
    if (link.pathname.startsWith('/dashboard/') || link.pathname === '/pricing')
      this.pending = captureOrigin(this.root.current!, link, this.props.path);
  };
  private offsets = new Map<string, number>();

  // Only keep the two parent surfaces, never edit forms or login pages.
  private parents = new Map<string, HTMLElement>();
  private unbind?: () => void;
  private gesture?: {
    finish: (commit: boolean) => void;
    dispose: () => void;
    waiting: boolean;
  };
  componentDidMount() {
    const root = this.root.current!;
    this.unbind = bindSwipe(root, 'right', (target) => {
      if (
        this.gesture ||
        document.querySelector('dialog[open]') ||
        target.closest(
          '.sortable-link,[data-card-contacts],[data-no-pull-refresh], [role=tablist]',
        )
      )
        return null;
      const back = backControl(root);
      if (!back || back.matches(':disabled') || !back.getClientRects().length)
        return null;
      return () => this.swipe(back);
    });
  }

  private swipe(back: HTMLElement) {
    const root = this.root.current!;
    const source = root.querySelector<HTMLElement>(
      '.dashboard-shell, main[data-pro], .auth-scene, main',
    );
    if (!source || !back.isConnected || document.querySelector('dialog[open]'))
      return null;
    const width = window.innerWidth;
    const reduced =
      this.props.reduced ||
      matchMedia('(prefers-reduced-motion: reduce)').matches;
    const path = back instanceof HTMLAnchorElement ? back.pathname : '';
    const parent = this.parents.get(path);
    const under = document.createElement('div');
    under.className = 'q-return-layer q-edge-base';
    under.inert = true;
    under.setAttribute('aria-hidden', 'true');
    const layer = reduced ? null : freeze(source, 'section').layer;
    if (layer) {
      this.release?.();
      if (parent) under.append(parent);
      layer.classList.add('q-edge-face');
      document.body.append(under, layer);
    }
    let distance = 0;
    let timer: number | undefined;
    let animation: Animation | undefined;
    function pose(x: number) {
      return `translate3d(${x}px,0,0)`;
    }
    const dispose = () => {
      window.clearTimeout(timer);
      layer?.remove();
      parent?.remove();
      under.remove();
      animation?.cancel();
      if (this.gesture === gesture) this.gesture = undefined;
    };
    const finish = (commit: boolean) => {
      window.clearTimeout(timer);
      gesture.waiting = false;
      if (!layer || !layer.isConnected) return dispose();
      if (commit && !parent) under.remove();
      const remaining = commit ? width - distance : distance;
      const duration = Math.min(250, 125 + remaining * 0.32);
      animation = layer.animate(
        [
          { transform: pose(distance) },
          { transform: pose(commit ? width + 18 : 0) },
        ],
        {
          duration,
          easing: 'cubic-bezier(.2,.72,.24,1)',
          fill: 'forwards',
        },
      );
      if (parent)
        parent.animate(
          [
            { transform: parent.style.transform },
            { transform: pose(commit ? 0 : -width * 0.18) },
          ],
          { duration, easing: 'cubic-bezier(.2,.72,.24,1)' },
        );
      void animation.finished.then(dispose, dispose);
    };
    const gesture = { finish, dispose, waiting: false };
    this.gesture = gesture;
    return {
      move: (x: number) => {
        distance = Math.min(x, width);
        if (!layer) return;
        layer.style.transform = pose(distance);
        if (parent) parent.style.transform = pose((distance - width) * 0.18);
      },
      end: (x: number, speed: number, cancelled: boolean) => {
        if (this.gesture !== gesture) return;
        if (
          cancelled ||
          !completesSwipe(x, width, speed) ||
          !back.isConnected ||
          back.matches(':disabled') ||
          document.querySelector('dialog[open]')
        )
          return finish(false);
        // Activate the real control so draft guards, validation and router
        // prefetch all take exactly the same path as an ordinary tap.
        gesture.waiting = true;
        let reached = false;
        const activated = () => {
          reached = true;
        };
        back.addEventListener('click', activated, { once: true });
        back.click();
        back.removeEventListener('click', activated);
        if (this.gesture !== gesture || !gesture.waiting) return;
        // A draft guard can stop propagation before React mounts its dialog.
        if (!reached) return finish(false);
        if (back.hasAttribute('data-step-back')) {
          haptic('soft');
          return finish(true);
        }
        // A guarded or failed navigation must release the surface as well.
        timer = window.setTimeout(
          () => finish(false),
          document.querySelector('dialog[open]') ? 0 : 550,
        );
      },
    };
  }
  getSnapshotBeforeUpdate(prev: Props): Frame | null {
    const { path, reduced } = this.props;
    if (path === prev.path) return null;
    const scene = this.root.current?.firstElementChild;
    const kind =
      returnMotion(prev.path, path) ??
      (prev.trail.slice(0, -1).includes(path) ? 'section' : null);
    const origin = this.pending;
    this.pending = null;
    if (!this.props.trail.length) {
      this.parents.clear();
      this.offsets.clear();
      this.origins.clear();
    }
    const mobile =
      !reduced &&
      window.innerWidth <= 1000 &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!kind && this.props.trail.at(-2) === prev.path) {
      this.offsets.set(prev.path, window.scrollY);
      const shell = scene?.querySelector<HTMLElement>('.dashboard-shell');
      this.origins.delete(path);
      if (
        mobile &&
        shell &&
        !shell.querySelector('.workspace-loading-reserve')
      ) {
        const parent = freeze(shell, 'section');
        if (prev.path === '/dashboard/menu' || prev.path === '/dashboard')
          this.parents.set(prev.path, parent.layer);
        if (
          origin &&
          origin.source === prev.path &&
          new URL(origin.href).pathname === path
        ) {
          this.origins.set(path, origin);
          return { ...parent, opening: origin };
        }
      }
    }
    if (this.gesture?.waiting) return null;
    if (
      !scene ||
      !kind ||
      reduced ||
      matchMedia('(prefers-reduced-motion: reduce)').matches ||
      typeof scene.animate !== 'function'
    )
      return null;
    const source = scene.querySelector<HTMLElement>(
      kind === 'sheet' || kind === 'recovery'
        ? '.auth-scene'
        : '.dashboard-shell, main[data-pro]',
    );
    if (!source || source.querySelector('.workspace-loading-reserve'))
      return null;

    return freeze(source, kind);
  }
  componentDidUpdate(prev: Props, _state: object, frame: Frame | null) {
    if (
      prev.path === this.props.path &&
      (prev.reduced === this.props.reduced || !this.props.reduced)
    )
      return;
    const progress =
      this.openingMotion?.effect?.getComputedTiming().progress ?? 1;
    this.release?.();
    const path = this.props.path;
    if (
      (returnMotion(prev.path, path) ||
        prev.trail.slice(0, -1).includes(path)) &&
      this.offsets.has(path)
    ) {
      const top = this.offsets.get(path)!;
      this.offsets.delete(path);
      window.scrollTo({ top, behavior: 'instant' });
    }
    if (this.gesture?.waiting && path !== prev.path) {
      this.gesture.finish(true);
      haptic('soft');
      return;
    }
    this.gesture?.dispose();
    if (!frame) return;
    const { layer, kind, face, opening } = frame;
    const scene = this.root.current!.querySelector<HTMLElement>(
      ':scope > .qard-scene',
    )!;
    const origin = this.origins.get(prev.path);
    if (opening) {
      // Keep the previous screen under the live destination. The header
      // and the content share the same clipping rectangle, even on Suspense.
      if (!location.hash && window.scrollY)
        window.scrollTo({ top: 0, behavior: 'instant' });
      scene.dataset.sectionOpening = path;
      layer.classList.add('q-section-base');
      layer.removeAttribute('data-return-kind');
    }
    const avatar =
      kind === 'avatar'
        ? this.root.current
            ?.querySelector('.card-home header .card-round')
            ?.getBoundingClientRect()
        : null;
    const anchor = avatar
      ? `${avatar.left + avatar.width / 2}px ${avatar.top + avatar.height / 2}px`
      : '8% 5%';
    document.body.append(layer);
    const target =
      kind === 'sheet' || kind === 'recovery'
        ? (face.querySelector<HTMLElement>('section') ?? face)
        : layer;
    const motion = opening
      ? animateSection(scene, opening.box, false)
      : origin?.source === path && window.innerWidth <= 1000
        ? animateSection(target, resolveOrigin(scene, origin), true, progress)
        : closeSection(target, kind, anchor);

    if (opening) this.openingMotion = motion;
    const cleanup = () => {
      if (this.release !== cleanup) return;
      this.openingMotion = undefined;
      layer.remove();
      if (opening) {
        delete scene.dataset.sectionOpening;
        layer.classList.remove('q-section-base');
      }
      motion.cancel();
      this.release = undefined;
    };
    this.release = cleanup;
    void motion.finished.then(cleanup, cleanup);
  }
  componentWillUnmount() {
    this.unbind?.();
    this.gesture?.dispose();
    this.release?.();
  }
  render() {
    return (
      <div
        ref={this.root}
        className="q-route-root"
        onClickCapture={this.remember}
      >
        <SectionParent.Provider value={this.props.trail.at(-2)}>
          {this.props.children}
        </SectionParent.Provider>
      </div>
    );
  }
}
