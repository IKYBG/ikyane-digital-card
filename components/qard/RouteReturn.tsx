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
import { bindSwipe, completesSwipe, edgeTiming } from '@/lib/qard/swipe';
import { syncAmbient } from './ambientWindows';
import { copyOrnament, recoverHomeOrnament } from '@/lib/qard/preview-surface';
import { haptic } from '@/lib/qard/haptics';
import {
  animateSection,
  captureOrigin,
  resolveOrigin,
  accountTarget,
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

let snapshotId = 0;
// Cloned SVG masks, material gradients and <use> references must resolve
// locally, even while the live card is mounting with the same React IDs.
function isolateArtwork(copy: HTMLElement) {
  const prefix = 'q-frame-' + ++snapshotId + '-';
  copy.querySelectorAll('svg').forEach((svg) => {
    const ids = svg.querySelectorAll('[id]');
    if (!ids.length) return;
    ids.forEach((el) => {
      el.id = prefix + el.id;
    });
    svg
      .querySelectorAll('[href],[fill],[stroke],[mask],[filter],[clip-path]')
      .forEach((el) => {
        for (const attr of Array.from(el.attributes)) {
          if (attr.localName === 'href' && attr.value.startsWith('#'))
            attr.value = '#' + prefix + attr.value.slice(1);
          else if (attr.value.includes('url(#'))
            attr.value = attr.value.replaceAll('url(#', 'url(#' + prefix);
        }
      });
  });
}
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
  // cloneNode copies canvas dimensions but leaves its bitmap blank.
  // Transfer only the baked ornament, never form or upload canvases.
  const artwork = source.querySelectorAll<HTMLCanvasElement>(
    'canvas[data-ornament-texture]',
  );
  copy
    .querySelectorAll<HTMLCanvasElement>('canvas[data-ornament-texture]')
    .forEach((canvas, i) => {
      const original = artwork[i];
      if (!original?.width || !original.height) return;
      copyOrnament(original, canvas);
      canvas.style.animation = 'none';
      canvas.style.transform = getComputedStyle(original).transform;
    });
  copy.querySelectorAll('[id],[autofocus],[name]').forEach((el) => {
    if (!(el instanceof SVGElement)) el.removeAttribute('id');
    el.removeAttribute('name');
    el.removeAttribute('autofocus');
  });
  isolateArtwork(copy);
  copy
    .querySelectorAll<HTMLImageElement>('.account-profile img,.card-home img')
    .forEach((img) => {
      img.loading = 'eager';
      img.decoding = 'sync';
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
    const scene = root.querySelector<HTMLElement>(':scope > .qard-scene');
    // A cached parent is already a complete, inert screen. Move the actual
    // foreground over it instead of rebuilding both screens on touchmove.
    // Forms with a leave guard must stay visible until the user confirms.
    const live =
      !reduced &&
      parent &&
      scene &&
      !source.querySelector('[data-guard-return]')
        ? scene
        : null;
    const face = reduced ? null : (live ?? freeze(source, 'section').layer);
    const base = parent ?? document.createElement('div');
    if (face) {
      this.release?.();
      if (live) {
        live.style.setProperty('--q-edge-scroll', window.scrollY + 'px');
        live.dataset.edgeTracking = 'true';
        base.classList.add('q-section-base');
        document.body.append(base);
      } else {
        base.classList.add('q-return-layer', 'q-edge-base');
        base.inert = true;
        face.classList.add('q-edge-face');
        document.body.append(base, face);
        syncAmbient(face);
      }
      if (parent) syncAmbient(base);
    }
    let distance = 0;
    let timer: number | undefined;
    let motion: Animation | undefined;
    let background: Animation | undefined;
    const pose = (x: number) => `translate3d(${x}px,0,0)`;
    const behind = (x: number) => pose((x - width) * 0.18);
    const dispose = () => {
      if (this.gesture !== gesture) return;
      this.gesture = undefined;
      window.clearTimeout(timer);
      motion?.cancel();
      background?.cancel();
      if (live) {
        live.style.removeProperty('transform');
        live.style.removeProperty('--q-edge-scroll');
        delete live.dataset.edgeTracking;
      } else face?.remove();
      base.remove();
      base.style.removeProperty('transform');
      base.classList.remove('q-section-base', 'q-edge-base');
    };
    const settle = (to: number, velocity: number, done: () => void) => {
      if (!face?.isConnected || Math.abs(to - distance) < 1) return done();
      const timing = edgeTiming(Math.abs(to - distance), velocity);
      motion?.cancel();
      background?.cancel();
      const current = face.animate(
        [{ transform: pose(distance) }, { transform: pose(to) }],
        timing,
      );
      motion = current;
      if (parent)
        background = base.animate(
          [{ transform: behind(distance) }, { transform: behind(to) }],
          timing,
        );
      void current.finished.then(
        () => {
          if (this.gesture !== gesture || motion !== current) return;
          distance = to;
          done();
        },
        () => {
          if (motion === current) dispose();
        },
      );
    };
    const finish = (commit: boolean) => {
      window.clearTimeout(timer);
      gesture.waiting = false;
      if (commit && live) return dispose();
      if (commit && !parent) base.remove();
      settle(commit ? width : 0, 0, dispose);
    };
    const gesture = { finish, dispose, waiting: false };
    this.gesture = gesture;
    const canReturn = () =>
      back.isConnected &&
      !back.matches(':disabled') &&
      !document.querySelector('dialog[open]');
    const activate = () => {
      if (!canReturn()) return finish(false);
      // Use the real control, preserving validation, drafts and router history.
      gesture.waiting = true;
      let reached = false;
      const activated = () => {
        reached = true;
      };
      back.addEventListener('click', activated, { once: true });
      back.click();
      back.removeEventListener('click', activated);
      if (this.gesture !== gesture || !gesture.waiting) return;
      if (!reached) return finish(false);
      if (back.hasAttribute('data-step-back')) {
        haptic('soft');
        return finish(true);
      }
      timer = window.setTimeout(
        () => finish(false),
        document.querySelector('dialog[open]') ? 0 : 1200,
      );
    };
    return {
      move: (x: number) => {
        if (this.gesture !== gesture || !face) return;
        distance = Math.min(x, width);
        face.style.transform = pose(distance);
        if (parent) base.style.transform = behind(distance);
      },
      end: (x: number, speed: number, cancelled: boolean) => {
        if (this.gesture !== gesture) return;
        if (cancelled || !completesSwipe(x, width, speed) || !canReturn())
          return settle(0, cancelled ? 0 : -speed, dispose);
        // Glide immediately. Mounting the destination in the middle of
        // this animation would consume its last frames on slower devices.
        if (live) settle(width, speed, activate);
        else activate();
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
    if (path === '/dashboard') {
      const home = this.parents.get(path);
      if (home) recoverHomeOrnament(home);
      this.parents.delete(path);
    }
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
      haptic('light');
      return;
    }
    if (path !== prev.path && prev.trail.slice(0, -1).includes(path))
      haptic('soft');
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
    syncAmbient(layer);
    const target =
      kind === 'sheet' || kind === 'recovery'
        ? (face.querySelector<HTMLElement>('section') ?? face)
        : layer;
    const landing =
      !opening && window.innerWidth <= 1000
        ? origin?.source === path
          ? resolveOrigin(scene, origin)
          : path === '/dashboard/menu'
            ? accountTarget(scene, prev.path)
            : null
        : null;
    const motion = opening
      ? animateSection(scene, opening.box, false)
      : landing
        ? animateSection(target, landing, true, progress)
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
