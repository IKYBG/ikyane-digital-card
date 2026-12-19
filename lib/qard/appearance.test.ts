import { describe, expect, it } from 'vitest';
import {
  appearanceThemeCategories,
  appearanceThemes,
  compatibleBackgroundValue,
  isValidBackground,
  resolveAppearance,
} from './appearance';
import type { Appearance } from '@/types/database';

const appearance = {
  id: 'appearance-id',
  profile_id: 'profile-id',
  theme: 'midnight-glass',
  background_type: 'gradient',
  background_value: 'linear-gradient(145deg, #06101f, #0a2850)',
  accent_color: '#8fd4ff',
  text_color: '#f7fbff',
  card_opacity: 0.78,
  card_blur: 18,
  card_radius: 28,
  button_style: 'glass',
  avatar_shape: 'circle',
  font_family: 'geist',
  animation_style: 'fade',
  animation_enabled: true,
  show_banner: true,
  created_at: '',
  updated_at: '',
} satisfies Appearance;

describe('appearance rendering', () => {
  it('replaces an incompatible background when its type changes', () => {
    expect(
      compatibleBackgroundValue(
        'color',
        appearance.background_value,
        appearance.theme,
      ),
    ).toBe('#07172c');
    expect(isValidBackground('color', appearance.background_value)).toBe(false);
  });

  it('applies the selected finish while bounding the costly blur', () => {
    expect(resolveAppearance({ ...appearance, card_radius: 0 }).radius).toBe(0);
    expect(resolveAppearance({ ...appearance, card_blur: 32 }).blur).toBe(12);
  });

  it('selects a readable foreground for the accent color', () => {
    expect(
      resolveAppearance({ ...appearance, accent_color: '#f5f5f2' }).onAccent,
    ).toBe('#07111c');
    expect(
      resolveAppearance({ ...appearance, accent_color: '#10253a' }).onAccent,
    ).toBe('#ffffff');
  });

  it('offers a compact set of complete styles in distinct families', () => {
    expect(appearanceThemeCategories).toHaveLength(3);
    expect(appearanceThemes.length).toBeGreaterThanOrEqual(12);
    for (const category of appearanceThemeCategories) {
      const themes = appearanceThemes.filter(
        (theme) => theme.category === category.id,
      );
      expect(themes.length).toBeGreaterThanOrEqual(3);
      for (const theme of themes) {
        expect(theme.description.length).toBeGreaterThan(3);
        expect(theme.cardRadius).toBeGreaterThanOrEqual(0);
        expect(theme.buttonStyle).toBeTruthy();
        expect(theme.fontFamily).toBeTruthy();
        expect(theme.fontFamily).toBe('inter');
        expect(theme.avatarShape).toBe('circle');
        expect(theme.buttonStyle).toBe('solid');
        expect(theme.cardRadius).toBe(30);
      }
    }
  });
});

describe('coherent public material', () => {
  it('tints dark cards toward their palette instead of unrelated black', () => {
    const visual = resolveAppearance(appearance);
    const [red, , blue] = visual.surfaceRgb.split(' ').map(Number);
    expect(blue).toBeGreaterThan(red);
    expect(visual.canvasText).toBe('#f6eddf');
  });
  it('keeps light cards and their public canvas readable', () => {
    const visual = resolveAppearance({
      ...appearance,
      theme: 'frost',
      background_value: '#f0f3f8',
      background_type: 'color',
      text_color: '#101c68',
    });
    expect(
      visual.surfaceRgb
        .split(' ')
        .map(Number)
        .every((value) => value > 200),
    ).toBe(true);
    expect(visual.canvasText).toBe('#30251d');
  });
});
