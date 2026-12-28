import type { ReactNode } from 'react';
export function Collapse({
  open,
  children,
  id,
  unclip = false,
}: {
  open: boolean;
  children: ReactNode;
  id?: string;
  unclip?: boolean;
}) {
  return (
    <div
      id={id}
      className="q-collapse"
      data-open={open}
      data-unclip={unclip || undefined}
      inert={!open}
      aria-hidden={!open}
    >
      <div>
        <div>{children}</div>
      </div>
    </div>
  );
}
