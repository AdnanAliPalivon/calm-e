/** Is this a quick sideways swipe that nothing under the finger wants for itself? */
export function isTabSwipe(dx: number, dy: number, ms: number) {
  return Math.abs(dx) > 70 && Math.abs(dy) < Math.abs(dx) * 0.5 && ms < 700;
}

const OWN = "svg.dial, input, textarea, select, [role=slider], .carousel, .chips, .sheet, .scrim, .finish-card";
/** Leave the gesture alone when it starts on something that pans sideways itself. */
export function swipeAllowed(target: EventTarget | null) {
  let el = target instanceof Element ? target : null;
  if (!el || el.closest(OWN)) return false;
  for (; el && el !== document.body; el = el.parentElement) {
    const ox = getComputedStyle(el).overflowX;
    if ((ox === "auto" || ox === "scroll") && el.scrollWidth > el.clientWidth + 2) return false;
  }
  return true;
}
