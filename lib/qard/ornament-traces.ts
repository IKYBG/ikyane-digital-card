import type { OrnamentId } from './ornaments';
export type OrnamentTrace = { outline: string; geometry: string };
type Framed = Exclude<OrnamentId, 'none'>;
const loaders = {
  flame: () => import('./ornament-data/flame.json'),
  aster: () => import('./ornament-data/aster.json'),
  spark: () => import('./ornament-data/spark.json'),
  stellar: () => import('./ornament-data/stellar.json'),
  silk: () => import('./ornament-data/silk.json'),
  lace: () => import('./ornament-data/lace.json'),
  branch: () => import('./ornament-data/branch.json'),
  scroll: () => import('./ornament-data/scroll.json'),
  orbit: () => import('./ornament-data/orbit.json'),
  ribbon: () => import('./ornament-data/ribbon.json'),
  roots: () => import('./ornament-data/roots.json'),
  weave: () => import('./ornament-data/weave.json'),
};
const loaded = new Map<Framed, OrnamentTrace>();
const pending = new Map<Framed, Promise<OrnamentTrace>>();
export const cachedTrace = (id: Framed) => loaded.get(id);
export function loadTrace(id: Framed) {
  let promise = pending.get(id);
  if (!promise) {
    promise = loaders[id]().then((module) => {
      loaded.set(id, module.default);
      return module.default;
    });
    pending.set(id, promise);
    void promise.catch(() => pending.delete(id));
  }
  return promise;
}
