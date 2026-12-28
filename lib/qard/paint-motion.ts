/** A route commit can take longer than the animation's acceleration phase on
 * WebKit. Hold frame zero through that work and start on the rendering clock.
 * A retargeted or cancelled animation must never be revived by the callback. */
export function playAfterLayout(animation: Animation) {
  animation.pause();
  animation.currentTime = 0;
  requestAnimationFrame(() => {
    if (animation.playState === 'paused') animation.play();
  });
  return animation;
}
