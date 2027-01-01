import { z } from 'zod';

export const SERVICE_LIMIT = 12;
const clean = (limit: number) =>
  z
    .string()
    .trim()
    .max(limit)
    .refine((v) =>
      Array.from(v).every((c) => c.charCodeAt(0) >= 32 || '\n\r\t'.includes(c)),
    );
export const validServiceAmount = (value: string) =>
  /^\d{1,7}([.,]\d{1,2})?$/.test(value);
export const serviceInput = z
  .object({
    id: z.uuid(),
    photo: z.uuid().nullable(),
    title: clean(42).refine((v) => v.length > 0),
    info: clean(210),
    kind: z.enum(['quote', 'fixed', 'from']),
    price: z.string().max(10),
    enabled: z.boolean(),
  })
  .strict()
  .refine((s) =>
    s.kind === 'quote' ? s.price === '' : validServiceAmount(s.price),
  );
export type Service = z.infer<typeof serviceInput> & { photo: string };
export type Catalog = { revision: number; visible: boolean; items: Service[] };
export const emptyCatalog: Catalog = { revision: 0, visible: true, items: [] };
export const saveInput = z
  .object({
    revision: z.number().int().min(0).max(2147483646),
    visible: z.boolean(),
    items: z.array(serviceInput).max(SERVICE_LIMIT),
  })
  .strict()
  .refine(
    ({ items }) =>
      new Set(items.map((i) => i.id)).size === items.length &&
      new Set(items.map((i) => i.photo)).size === items.length,
  );

export function servicePrice(service: Pick<Service, 'price' | 'kind'>) {
  if (service.kind === 'quote') return 'Sur devis';
  return (
    (service.kind === 'from' ? 'Dès ' : '') +
    new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(
      Number(service.price.replace(',', '.')),
    ) +
    ' €'
  );
}
export function serviceImage(photo: string, full = false) {
  return '/api/services/' + photo + (full ? '?full=1' : '');
}
export function visibleServices(catalog?: Catalog) {
  return catalog?.visible ? catalog.items.filter((s) => s.enabled) : [];
}
export function reorderServices(items: Service[], from: number, to: number) {
  if (
    from < 0 ||
    to < 0 ||
    from >= items.length ||
    to >= items.length ||
    from === to
  )
    return items;
  const result = [...items];
  const [item] = result.splice(from, 1);
  result.splice(to, 0, item);
  return result;
}
