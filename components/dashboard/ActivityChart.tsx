'use client';
import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
type Day = { key: string; label: string; views: number; clicks: number };
export function ActivityChart({ days }: { days: Day[] }) {
  const [selected, setSelected] = useState(days.length - 1);
  const max = Math.max(1, ...days.flatMap((day) => [day.views, day.clicks]));
  const day = days[selected];
  return (
    <div className="activity-chart">
      <div className="activity-legend">
        <span>● Vues</span>
        <span>○ Clics</span>
      </div>
      <div className="activity-summary">
        <button
          type="button"
          aria-label="Jour précédent"
          disabled={selected === 0}
          onClick={() => setSelected((value) => Math.max(0, value - 1))}
        >
          <ChevronLeft size={18} />
        </button>
        <output aria-live="polite">
          {day?.label} · {day?.views ?? 0} vues · {day?.clicks ?? 0} clics
        </output>
        <button
          type="button"
          aria-label="Jour suivant"
          disabled={selected === days.length - 1}
          onClick={() =>
            setSelected((value) => Math.min(days.length - 1, value + 1))
          }
        >
          <ChevronRight size={18} />
        </button>
      </div>
      <div
        className="bar-chart"
        aria-label="Activité par jour. Utilisez les flèches pour parcourir les dates."
      >
        {days.map((item, index) => (
          <button
            key={item.key}
            type="button"
            tabIndex={selected === index ? 0 : -1}
            aria-pressed={selected === index}
            aria-label={`${item.label}, ${item.views} vues, ${item.clicks} clics`}
            onClick={() => setSelected(index)}
            onFocus={() => setSelected(index)}
            onKeyDown={(event) => {
              let next = index;
              if (event.key === 'ArrowRight')
                next = Math.min(days.length - 1, index + 1);
              else if (event.key === 'ArrowLeft') next = Math.max(0, index - 1);
              else if (event.key === 'Home') next = 0;
              else if (event.key === 'End') next = days.length - 1;
              else return;
              event.preventDefault();
              setSelected(next);
              (
                event.currentTarget.parentElement?.children[next] as HTMLElement
              )?.focus();
            }}
          >
            <span
              style={{ height: `${Math.max(3, (item.views / max) * 100)}%` }}
            />
            <i
              style={{ height: `${Math.max(2, (item.clicks / max) * 100)}%` }}
            />
          </button>
        ))}
      </div>
      <div className="activity-dates">
        <span>{days[0]?.label}</span>
        <span>{days.at(-1)?.label}</span>
      </div>
    </div>
  );
}
