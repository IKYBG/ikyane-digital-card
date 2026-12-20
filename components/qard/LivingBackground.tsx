/** Ambient daylight is composited by CSS, without a global pointer/RAF loop. */
export function LivingBackground() {
  return <div className="dashboard-background-shade" aria-hidden="true" />;
}
