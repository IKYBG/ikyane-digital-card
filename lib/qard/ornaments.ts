export const ornaments = [
  { id: 'none', name: 'Sans motif' },
  { id: 'flame', name: 'Flamme' },
  { id: 'aster', name: 'Astre' },
  { id: 'spark', name: 'Éclats' },
  { id: 'stellar', name: 'Étoile' },
  { id: 'silk', name: 'Soie' },
  { id: 'lace', name: 'Dentelle' },
  { id: 'branch', name: 'Rameaux' },
  { id: 'scroll', name: 'Volutes' },
  { id: 'orbit', name: 'Orbite' },
  { id: 'ribbon', name: 'Ruban' },
  { id: 'roots', name: 'Racines' },
  { id: 'weave', name: 'Entrelacs' },
] as const;
export type OrnamentId = (typeof ornaments)[number]['id'];
export const ornamentId = (value?: string): OrnamentId =>
  ornaments.find((item) => item.id === value)?.id ?? 'none';
