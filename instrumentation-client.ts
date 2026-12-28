// Establish the host geometry before React hydrates or restores a route scroll.
if (/Qard-iOS\/0\.2\b/.test(navigator.userAgent)) {
  document.documentElement.dataset.nativeIos = 'true';
}

/** Opt-in local QA only. No telemetry leaves the browser. Enable for a QA build with
 * NEXT_PUBLIC_QARD_PERF=1; disabled and eliminated from normal builds. */
if (process.env.NEXT_PUBLIC_QARD_PERF === '1') {
  const metrics: Record<string, number> = {};
  let output: HTMLOutputElement;
  const render = () => {
    if (output) output.value = JSON.stringify(metrics);
  };
  const observe = (
    type: string,
    callback: (entry: PerformanceEntry) => void,
  ) => {
    try {
      new PerformanceObserver((list) => {
        list.getEntries().forEach(callback);
        render();
      }).observe({ type, buffered: true });
    } catch {
      /* Browser does not expose this metric. */
    }
  };
  observe('largest-contentful-paint', (e) => {
    metrics.lcpMs = Math.round(e.startTime);
  });
  observe('layout-shift', (e) => {
    const shift = e as PerformanceEntry & {
      value: number;
      hadRecentInput: boolean;
    };
    if (!shift.hadRecentInput)
      metrics.cls = Number(((metrics.cls ?? 0) + shift.value).toFixed(4));
  });
  observe('longtask', (e) => {
    metrics.longTasks = (metrics.longTasks ?? 0) + 1;
    metrics.longTaskMs = Math.round((metrics.longTaskMs ?? 0) + e.duration);
  });
  const setup = () => {
    const details = document.createElement('details');
    details.id = 'qard-perf';
    details.style.cssText =
      'position:fixed;right:8px;top:8px;z-index:9999;max-width:280px;background:#fff;color:#222;padding:8px;font:12px monospace;border:1px solid #555';
    const summary = document.createElement('summary');
    summary.textContent = 'Mesures locales';
    details.append(summary);
    output = document.createElement('output');
    output.style.cssText = 'display:block;overflow-wrap:anywhere';
    details.append(output);
    const button = document.createElement('button');
    button.textContent = 'Mesurer 3 secondes';
    details.append(button);
    button.onclick = () => {
      const times: number[] = [];
      const animationNames = new Set<string>();
      let last = 0,
        start = 0;
      const frame = (now: number) => {
        document.getAnimations().forEach((a) => {
          const name = (a as CSSAnimation).animationName;
          if (name) animationNames.add(name);
        });
        if (!start) start = now;
        if (last) times.push(now - last);
        last = now;
        if (now - start < 3000 && !document.hidden)
          requestAnimationFrame(frame);
        else {
          times.sort((a, b) => a - b);
          metrics.frameP95Ms = Number(
            (times[Math.floor(times.length * 0.95)] ?? 0).toFixed(1),
          );
          metrics.frames = times.length;
          metrics.framesOver25ms = times.filter((t) => t > 25).length;
          document.documentElement.dataset.sampledAnimations = [
            ...animationNames,
          ].join(',');
          render();
        }
      };
      requestAnimationFrame(frame);
    };
    let navigation: { path: string; start: number } | null = null;
    document.addEventListener(
      'click',
      (event) => {
        const target = event.target as Element;
        const link = target.closest('a[href]');
        if (
          !(link instanceof HTMLAnchorElement) ||
          link.origin !== location.origin ||
          !link.pathname.startsWith('/dashboard')
        )
          return;
        navigation = { path: link.pathname, start: performance.now() };
      },
      true,
    );
    new MutationObserver(() => {
      if (!navigation) return;
      const stage = document.querySelector<HTMLElement>(
        '[data-workspace-route]',
      );
      if (
        stage?.dataset.workspaceRoute !== navigation.path ||
        stage.dataset.loading === 'true' ||
        stage.querySelector('.workspace-loading-reserve')
      )
        return;
      metrics.navigationMs = Math.round(performance.now() - navigation.start);
      document.documentElement.dataset.lastMeasuredRoute = navigation.path;
      navigation = null;
      render();
    }).observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-loading', 'data-workspace-route'],
    });
    document.body.append(details);
    render();
  };
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', setup, { once: true });
  else setup();
}
