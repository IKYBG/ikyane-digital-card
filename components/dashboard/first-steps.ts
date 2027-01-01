import { SERVICE_LIMIT, type Catalog } from '@/lib/qard/services';

export function serviceStep(catalog?: Catalog) {
  return catalog && (!catalog.visible || catalog.items.length >= SERVICE_LIMIT)
    ? 'manage'
    : 'service';
}
