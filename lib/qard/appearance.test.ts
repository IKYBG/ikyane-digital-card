import { describe, expect, it } from 'vitest';
import { cardTheme, resolveAppearance } from './appearance';
import { appearanceSchema } from './validation';
import { ornamentId, ornaments } from './ornaments';
import type { Appearance } from '@/types/database';
const appearance = {
  id: 'test',
  profile_id: 'test',
  theme: 'frost',
  background_type: 'gradient',
  background_value: 'linear-gradient(145deg, #ff0000, #00ff00)',
  accent_color: '#ff0000',
  text_color: '#252728',
  card_opacity: 0.92,
  card_blur: 12,
  card_radius: 30,
  button_style: 'solid',
  avatar_shape: 'circle',
  font_family: 'inter',
  animation_style: 'fade',
  animation_enabled: true,
  show_banner: true,
  created_at: '',
  updated_at: '',
} satisfies Appearance;

describe('banner-led card appearance', () => {
  it('maps legacy light and dark cards to their corresponding material', () => {
    expect(cardTheme(appearance)).toBe('qard-light');
    expect(cardTheme({ ...appearance, text_color: '#ffffff' })).toBe(
      'qard-dark',
    );
    expect(cardTheme({ ...appearance, theme: 'qard-dark' })).toBe('qard-dark');
  });
  it('ignores legacy custom backgrounds and colours, without mutating saved data', () => {
    const before = structuredClone(appearance);
    const light = resolveAppearance(appearance);
    const dark = resolveAppearance({ ...appearance, theme: 'qard-dark' });
    expect(light.background).toBe(dark.background);
    expect(light.background).toBe('var(--q-banner-gradient)');
    expect(light.accent).toBe('var(--q-personal-accent)');
    expect(light.onAccent).toBe('#ffffff');
    expect(dark.accent).toBe('#f7f9fc');
    expect(dark.onAccent).toBe('var(--q-personal-accent)');
    expect(appearance).toEqual(before);
  });
  it('accepts every offered motif for persistence, defaults old cards and rejects unknown values', () => {
    expect(appearanceSchema.parse(appearance).ornament).toBe('none');
    for (const { id } of ornaments)
      expect(
        appearanceSchema.parse({
          ...appearance,
          theme: 'qard-light',
          ornament: id,
        }).ornament,
      ).toBe(id);
    expect(
      appearanceSchema.safeParse({ ...appearance, ornament: 'invalid' })
        .success,
    ).toBe(false);
    expect(ornamentId('invalid')).toBe('none');
    expect(ornamentId(undefined)).toBe('none');
  });
});
