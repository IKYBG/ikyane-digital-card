import type { ReactNode } from 'react';
export function Collapse({
  open,
  children,
  id,
}: {
  open: boolean;
  children: ReactNode;
  id?: string;
}) {
  return (
    <div
      id={id}
      className="q-collapse"
      data-open={open}
      inert={!open}
      aria-hidden={!open}
    >
      <div>
        <div>{children}</div>
      </div>
    </div>
  );
}
