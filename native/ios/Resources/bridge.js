/* Bundled with iOS, injected at document start only on the configured Qard origin.
 * No UI, CSS, auth-token or arbitrary native-code API is exposed here. */
(() => {
  'use strict';
  const origin = __QARD_ORIGIN_JSON__;
  if (location.origin !== origin || window.top !== window) return;
  const handler = window.webkit?.messageHandlers?.qard;
  if (!handler) return;
  Object.defineProperty(window, 'qardSignIn', { value: async (url) => {
    if (document.visibilityState !== 'visible' || !navigator.userActivation?.isActive)
      throw new DOMException('Action requise.', 'NotAllowedError');
    return handler.postMessage({ action: 'signIn', url });
  }});
  if ('__QARD_PUSH_ENABLED__' === 'true') {
    Object.defineProperty(window, 'qardFriendPush', { value: async (ask = false) => {
      if (document.visibilityState !== 'visible' ||
          (ask && !navigator.userActivation?.isActive)) return { status: 'unavailable' };
      return handler.postMessage({ action: 'friendPush', ask: ask === true });
    }});
  }
  const hapticKinds = new Set(['selection', 'soft', 'light', 'success', 'warning', 'error']);
  let lastHaptic = -Infinity;
  Object.defineProperty(window, 'qardHaptics', { value: (kind, context) => {
    // Async confirmations are allowed after interaction, never on a passive load.
    if (!hapticKinds.has(kind) || document.visibilityState !== 'visible' ||
        !navigator.userActivation?.hasBeenActive) return;
    const now = performance.now();
    if (now - lastHaptic < 180) return;
    lastHaptic = now;
    const message = { action: 'haptic', kind };
    if (context === 'card' && (kind === 'soft' || kind === 'light')) message.context = 'card';
    Promise.resolve(handler.postMessage(message)).catch(() => {});
  }});
  const maxBytes = 8 * 1024 * 1024;
  const types = new Set(['image/png', 'image/jpeg', 'application/pdf', 'application/json', 'text/vcard']);
  let sharing = false;
  function canShare(data = {}) {
    if (!data || typeof data !== 'object') return false;
    if (data.url) {
      try {
        const url = new URL(data.url, origin);
        if (url.protocol !== 'https:' || url.username || url.password) return false;
      } catch { return false; }
    }
    const files = data.files ?? [];
    return Array.isArray(files) && files.length <= 3 &&
      files.every(file => file instanceof Blob && types.has(file.type)) &&
      files.reduce((total, file) => total + file.size, 0) <= maxBytes &&
      (typeof data.title === 'string' || typeof data.text === 'string' || !!data.url || files.length > 0);
  }
  function base64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = () => reject(new DOMException('Lecture impossible.', 'DataError'));
      reader.readAsDataURL(file);
    });
  }
  async function share(data = {}) {
    if (sharing) throw new DOMException('Un partage est déjà ouvert.', 'InvalidStateError');
    if (!navigator.userActivation?.isActive)
      throw new DOMException('Touchez le bouton Partager.', 'NotAllowedError');
    if (!canShare(data)) throw new TypeError('Ce contenu ne peut pas être partagé.');
    sharing = true;
    try {
      const files = await Promise.all((data.files ?? []).map(async file => ({
        name: file.name || 'qard', type: file.type, data: await base64(file),
      })));
      const result = await handler.postMessage({
        action: 'share', title: String(data.title ?? '').slice(0, 256),
        text: String(data.text ?? '').slice(0, 4000),
        url: data.url ? new URL(data.url, origin).href : null, files,
      });
      if (result?.status === 'cancelled') throw new DOMException('Partage annulé.', 'AbortError');
      if (result?.status !== 'shared') throw new DOMException('Partage indisponible.', 'DataError');
    } finally { sharing = false; }
  }
  Object.defineProperties(navigator, {
    share: { configurable: true, value: share },
    canShare: { configurable: true, value: canShare },
  });
})();
