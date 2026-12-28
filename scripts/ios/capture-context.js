// Read-only capture metadata. Run in Web Inspector on BOTH web and native Qard.
// Does not collect credentials, field values or full page text. Add fixture ID manually.
(() => {
  const selectors = {
    logo: '.qard-logo', heading: 'h1', dock: '.mobile-dashboard-nav',
    card: '[data-side]', dialog: 'dialog[open]', form: 'form',
    preview: '.q-preview-dialog[open]',
  };
  const rect = element => { const r = element.getBoundingClientRect(); return {x:r.x,y:r.y,width:r.width,height:r.height}; };
  return {
    path: location.pathname, viewport: {width:innerWidth,height:innerHeight,scale:devicePixelRatio},
    visualViewport: visualViewport && {width:visualViewport.width,height:visualViewport.height,offsetTop:visualViewport.offsetTop},
    fontsReady: document.fonts.status, scroll: {x:scrollX,y:scrollY},
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    regions: Object.fromEntries(Object.entries(selectors).map(([name,selector])=>[name,[...document.querySelectorAll(selector)].map(rect)])),
    cssAnimations: document.getAnimations().map(animation=>({currentTime:animation.currentTime,playState:animation.playState})),
    at: performance.now(),
  };
})();
