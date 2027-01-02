'use client';
import {
  Component,
  createRef,
  createContext,
  useContext,
  type ReactNode,
} from 'react';
import {
  closeSection,
  returnMotion,
  type ReturnMotion,
} from '@/lib/qard/route-motion';
import { bindSwipe, completesSwipe, edgeTiming } from '@/lib/qard/swipe';
import { playAfterLayout } from '@/lib/qard/paint-motion';
import { syncAmbient } from './ambientWindows';
import { copyOrnament, recoverHomeOrnament } from '@/lib/qard/preview-surface';
import { haptic } from '@/lib/qard/haptics';
import {
  animateSection,
  homeShortcut,
  portraitGeometry,
  sectionPose,
  slideSection,
  type Box,
} from '@/lib/qard/section-motion';

const ShortcutReturn = createContext<(navigate: () => void) => boolean>(
  () => false,
);
export const useShortcutReturn = () => useContext(ShortcutReturn);

const SectionParent = createContext<string | undefined>(undefined);
export const useSectionParent = () => useContext(SectionParent);
type Props = {
  trail: string[];
  path: string;
  reduced: boolean | null;
  children: ReactNode;
};
type Frame = {
  opening?: boolean;
  sheetScroll?: number;
  shortcut?: Box | null;
  portrait?: ReturnType<typeof portraitGeometry>;
  kind: ReturnMotion;
  layer: HTMLDivElement;
  face: HTMLElement;
};

let snapshotId = 0;
// Cloned SVG masks, material gradients and <use> references must resolve
// locally, even while the live card is mounting with the same React IDs.
function isolateArtwork(copy: HTMLElement) {
  const prefix = 'q-frame-' + ++snapshotId + '-';
  // Most controls use plain icons. Only SVGs containing local references
  // need traversal and ID rewriting.
  if (!copy.querySelector('svg [id]')) return;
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
function isolateFrame(copy: HTMLElement) {
  copy.querySelectorAll('[id],[autofocus],[name]').forEach((el) => {
    if (!(el instanceof SVGElement)) el.removeAttribute('id');
    el.removeAttribute('name');
    el.removeAttribute('autofocus');
  });
  isolateArtwork(copy);
}
function freeze(source: HTMLElement, kind: ReturnMotion): Frame {
  // This inert visual layer never owns listeners, focus or a form submission.
  // Exclude secrets, IDs and hidden Next segments before it enters the DOM.
  const copy = source.cloneNode(true) as HTMLElement;
  // A cloned tab animation starts at frame zero and the standby layer pauses
  // it there. Keep the selected tab, but show its settled position and opacity.
  copy.querySelectorAll('[data-switched]').forEach((panel) => {
    panel.removeAttribute('data-switched');
  });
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
  // Once rasterized, its original vector is display:none. It can contain
  // hundreds of KB of path data and is never needed by an inert snapshot.
  copy.querySelectorAll<SVGSVGElement>('svg[data-ornament]').forEach((svg) => {
    if (
      svg.style.display === 'none' &&
      svg.nextElementSibling?.matches('canvas[data-ornament-texture]')
    )
      svg.remove();
  });
  // The actual portrait may be hidden beneath its moving counterpart when
  // the user immediately navigates again. Never persist that temporary style.
  copy
    .querySelector<HTMLElement>(
      'a.account-profile > :is(img,.q-menu-avatar-fallback)',
    )
    ?.style.removeProperty('visibility');
  isolateFrame(copy);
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
  copy.style.top = -Math.max(0, window.scrollY) + 'px';
  layer.append(copy);
  return { kind, layer, face: copy };
}

// The edit sheet lives in a portal outside the dashboard. Include its visible
// surface in the outgoing frame only, without mounting a second modal.
function keepEditSheet(layer: HTMLElement) {
  const menu = document.querySelector(
    'dialog.card-actions-sheet[open]:not([data-closing]) .card-menu-list',
  );
  const dialog = menu?.closest('dialog');
  if (!dialog) return;
  const surface = document.createElement('div');
  surface.className = dialog.className;
  surface.dataset.sheetOrigin = '';
  surface.dataset.entered = 'true';
  for (const child of dialog.children) surface.append(child.cloneNode(true));
  isolateFrame(surface);
  layer.append(surface);
  return dialog.querySelector('.card-actions-body')?.scrollTop;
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
  private standby?: HTMLElement;
  private uncover?: () => void;

  // Keep the immediate parent already laid out underneath the current page.
  // Never insert/measure a whole dashboard on the first horizontal move.
  private park() {
    const parent = this.parents.get(this.props.trail.at(-2) ?? '');
    if (!parent || this.props.reduced || innerWidth > 1000) return;
    if (this.standby !== parent) this.standby?.remove();
    this.standby = parent;
    parent.className = 'q-standby';
    delete parent.dataset.revealed;
    parent.style.transform = sectionPose(0, innerWidth).back;
    if (!parent.isConnected) {
      document.body.append(parent);
      syncAmbient(parent);
    }
  }

  // WebKit can paint a newly mounted <img> one frame after the route
  // commits. Keep the decoded parent over that paint, never over a different
  // banner. The inert cover cannot intercept a tap or delay navigation.
  private coverBanner(base: HTMLElement) {
    const selector = '.card-home img[data-card-banner]';
    const old = base.querySelector<HTMLImageElement>(selector);
    const fresh = this.root.current?.querySelector<HTMLImageElement>(selector);
    if (!old || !fresh || old.src !== fresh.src || !old.naturalWidth)
      return false;
    base.dataset.handoff = '';
    let raf = 0;
    const finish = () => {
      if (this.uncover !== finish) return;
      this.uncover = undefined;
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      base.remove();
    };
    this.uncover = finish;
    const timer = window.setTimeout(finish, 350);
    const painted = () => {
      if (this.uncover !== finish) return;
      raf = requestAnimationFrame(() => {
        raf = requestAnimationFrame(finish);
      });
    };
    void fresh.decode().then(painted, painted);
    return true;
  }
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
          '.sortable-link,[data-card-face],[data-card-control],[data-card-contacts],[data-no-pull-refresh], [role=tablist]',
        )
      )
        return null;
      const back = backControl(root);
      if (!back || back.matches(':disabled') || !back.getClientRects().length)
        return null;
      return () => this.swipe(back);
    });
  }

  // Only delay the router commit when the exact, read-only parent is
  // already painted. Direct visits, forms and menu rows use normal navigation.
  private returnToHome = (navigate: () => void) => {
    if (this.gesture) return !this.gesture.waiting;
    const { path, reduced, trail } = this.props;
    const base = this.standby;
    if (
      (path !== '/dashboard/menu' && path !== '/dashboard/friends') ||
      trail.at(-2) !== '/dashboard' ||
      !base?.isConnected ||
      base !== this.parents.get('/dashboard') ||
      this.release ||
      reduced ||
      innerWidth > 1000 ||
      matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.querySelector('dialog[open]')
    )
      return false;
    const back = backControl(this.root.current!);
    if (
      !(back instanceof HTMLAnchorElement) ||
      back.pathname !== '/dashboard' ||
      !base.querySelector('.card-home header .card-round')
    )
      return false;
    const interaction = this.swipe(back, navigate);
    if (!interaction) return false;
    interaction.end(innerWidth, 0, false);
    return true;
  };

  private swipe(back: HTMLElement, tap?: () => void) {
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
        if (tap) base.style.transform = 'none';
        base.dataset.revealed = '';
        live.style.setProperty('--q-edge-scroll', window.scrollY + 'px');
        live.dataset.edgeTracking = 'true';
        if (!base.isConnected) {
          base.className = 'q-standby';
          document.body.append(base);
          syncAmbient(base);
        }
      } else {
        base.className = 'q-return-layer q-edge-base';
        base.inert = true;
        face.classList.add('q-edge-face');
        document.body.append(base, face);
        syncAmbient(face);
        if (parent) syncAmbient(base);
      }
    }
    let distance = 0;
    let timer: number | undefined;
    let motion: Animation | undefined;
    let background: Animation | undefined;
    const pose = (x: number) => sectionPose(x, width).front;
    const behind = (x: number) => sectionPose(x, width).back;
    const dispose = (committed = false) => {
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
      base.style.removeProperty('transform');
      delete base.dataset.revealed;
      if (this.standby === base) this.standby = undefined;
      if (committed && live && path === '/dashboard' && this.coverBanner(base))
        return;
      if (
        !committed &&
        parent &&
        this.props.trail.at(-2) === path &&
        !this.props.reduced
      ) {
        this.park();
      } else base.remove();
    };
    const settle = (to: number, velocity: number, done: () => void) => {
      if (!face?.isConnected || Math.abs(to - distance) < 1) return done();
      const timing = edgeTiming(Math.abs(to - distance), velocity);
      motion?.cancel();
      background?.cancel();
      const button =
        live &&
        parent &&
        to === width &&
        path === '/dashboard' &&
        (tap || this.props.path === '/dashboard/menu')
          ? homeShortcut(parent, this.props.path)
          : null;
      // The parent is still offset by parallax. Aim at its resting centre.
      const current = button
        ? animateSection(
            face,
            {
              ...button,
              left: tap ? button.left : button.left - (distance - width) * 0.28,
            },
            true,
            1,
            distance,
            tap ? undefined : timing,
          )
        : face.animate(
            [{ transform: pose(distance) }, { transform: pose(to) }],
            timing,
          );
      motion = current;
      if (parent && !tap) {
        background = base.animate(
          [{ transform: behind(distance) }, { transform: behind(to) }],
          timing,
        );
        if (button) playAfterLayout(background);
      }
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
      if (commit && live) return dispose(true);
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
      if (tap) {
        timer = window.setTimeout(() => finish(false), 1200);
        tap();
        return;
      }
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

    if (!this.props.trail.length) {
      this.parents.clear();
      this.offsets.clear();
    }
    const mobile =
      !reduced &&
      window.innerWidth <= 1000 &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!kind && this.props.trail.at(-2) === prev.path) {
      this.offsets.set(prev.path, Math.max(0, window.scrollY));
      const shell = scene?.querySelector<HTMLElement>(
        '.dashboard-shell, main[data-pro]',
      );

      if (
        mobile &&
        shell &&
        !shell.querySelector('.workspace-loading-reserve')
      ) {
        const parent = freeze(shell, 'section');
        if (prev.path === '/dashboard') {
          parent.sheetScroll = keepEditSheet(parent.layer);
          if (parent.sheetScroll === undefined)
            parent.shortcut = homeShortcut(shell, path);
        }
        if (prev.path === '/dashboard/menu' || prev.path === '/dashboard')
          this.parents.set(prev.path, parent.layer);
        return { ...parent, opening: true };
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

    const frame = freeze(source, kind);
    if (path === '/dashboard') frame.portrait = portraitGeometry(source);
    return frame;
  }
  componentDidUpdate(prev: Props, _state: object, frame: Frame | null) {
    if (
      prev.path === this.props.path &&
      (prev.reduced === this.props.reduced || !this.props.reduced)
    )
      return;
    const progress =
      this.openingMotion?.effect?.getComputedTiming().progress ?? 1;
    this.uncover?.();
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
      this.park();
      haptic('light');
      return;
    }
    if (path !== prev.path && prev.trail.slice(0, -1).includes(path))
      haptic('soft');
    this.gesture?.dispose();
    this.standby?.remove();
    this.standby = undefined;
    if (!frame) return;
    const { layer, kind, face, opening } = frame;
    const scene = this.root.current!.querySelector<HTMLElement>(
      ':scope > .qard-scene',
    )!;
    const shortcut =
      frame.shortcut ??
      (!opening && path === '/dashboard' && innerWidth <= 1000
        ? homeShortcut(scene, prev.path)
        : null);
    const sliding =
      !shortcut &&
      window.innerWidth <= 1000 &&
      (kind === 'avatar' || kind === 'section') &&
      (path.startsWith('/dashboard') || opening);
    if (opening) {
      if (!location.hash && window.scrollY)
        window.scrollTo({ top: 0, behavior: 'instant' });
      scene.dataset.sectionOpening = path;
      layer.classList.add('q-section-base');
      layer.removeAttribute('data-return-kind');
    }
    if (sliding) {
      scene.dataset.sectionSliding = '';
      scene.style.setProperty('--q-edge-scroll', window.scrollY + 'px');
    }
    const avatar =
      kind === 'avatar' && !shortcut && !sliding
        ? this.root.current
            ?.querySelector('.card-home header .card-round')
            ?.getBoundingClientRect()
        : null;
    const anchor = avatar
      ? `${avatar.left + avatar.width / 2}px ${avatar.top + avatar.height / 2}px`
      : '8% 5%';
    document.body.append(layer);
    // Detached scroll containers cannot take a scroll offset.
    if (frame.sheetScroll) {
      const body = layer.querySelector(
        '[data-sheet-origin] .card-actions-body',
      );
      if (body) body.scrollTop = frame.sheetScroll;
    }
    syncAmbient(layer);
    const target =
      kind === 'sheet' || kind === 'recovery'
        ? (face.querySelector<HTMLElement>('section') ?? face)
        : layer;
    const pair = sliding
      ? slideSection(
          opening ? scene : layer,
          opening ? layer : scene,
          !!opening,
          progress,
        )
      : null;
    const motion = shortcut
      ? animateSection(
          opening ? scene : target,
          shortcut,
          !opening,
          progress,
          0,
          undefined,
          frame.portrait,
        )
      : (pair?.motion ?? closeSection(target, kind, anchor));
    if (opening) this.openingMotion = motion;
    const cleanup = (finished = false) => {
      if (this.release !== cleanup) return;
      this.openingMotion = undefined;
      if (sliding) {
        delete scene.dataset.sectionSliding;
        scene.style.removeProperty('--q-edge-scroll');
      }
      if (opening) {
        delete scene.dataset.sectionOpening;
        layer.classList.remove('q-section-base');
        layer.querySelector('[data-sheet-origin]')?.remove();
      }
      motion.cancel();
      pair?.under.cancel();
      this.release = undefined;
      if (finished && (sliding || shortcut)) this.park();
      if (this.standby !== layer) layer.remove();
    };
    this.release = cleanup;
    void motion.finished.then(
      () => cleanup(true),
      () => cleanup(),
    );
  }
  componentWillUnmount() {
    this.uncover?.();
    this.unbind?.();
    this.gesture?.dispose();
    this.release?.();
    this.standby?.remove();
  }
  render() {
    return (
      <div
        ref={this.root}
        className="q-route-root"
        data-stack={this.props.trail.length > 1 || undefined}
      >
        <SectionParent.Provider value={this.props.trail.at(-2)}>
          <ShortcutReturn.Provider value={this.returnToHome}>
            {this.props.children}
          </ShortcutReturn.Provider>
        </SectionParent.Provider>
      </div>
    );
  }
}
