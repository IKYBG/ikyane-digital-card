import { LivingWave } from './LivingWave';
import { resolveAppearance } from '@/lib/qard/appearance';
import type { QardData } from '@/types/database';
import { PublicAnalytics } from './PublicAnalytics';
import { QardLogo } from './QardLogo';
import { QardPreview } from './QardPreview';

export function PublicQard({ data }: { data: QardData }) {
  const customBackground = !(
    data.appearance.theme === 'apricot-paper' &&
    data.appearance.background_value ===
      'linear-gradient(145deg, #53331c, #936b45)'
  );
  const presentation = resolveAppearance(data.appearance);
  return (
    <div
      className={`public-qard-shell${customBackground ? ' custom-background' : ''}`}
      style={
        {
          '--public-background': presentation.background,
          '--public-ink': presentation.canvasText,
        } as React.CSSProperties
      }
    >
      {!customBackground && (
        <div className="public-tide" aria-hidden="true">
          <LivingWave />
        </div>
      )}
      <header className="public-brand">
        <QardLogo />
      </header>
      <QardPreview data={data} analyticsAttributes />
      <PublicAnalytics slug={data.profile.slug} />
    </div>
  );
}
