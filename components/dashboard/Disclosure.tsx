'use client';
import { useId, useRef, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { HeightMotion } from './HeightMotion';
export function Disclosure({
  title,
  description,
  children,
  className = '',
}: {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <section className={`qsettings-disclosure q-disclosure ${className}`}>
      <button
        ref={trigger}
        className="q-disclosure-trigger"
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
      >
        <span>
          <strong>{title}</strong>
          {description && <small>{description}</small>}
        </span>
        <ChevronDown size={18} />
      </button>
      <HeightMotion>
        <div id={id} hidden={!open}>
          {children}
        </div>
      </HeightMotion>
    </section>
  );
}
