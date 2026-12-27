const query = window.matchMedia("(prefers-reduced-motion: reduce)");

/** Read every frame, so changing the phone's setting works straight away. */
export const prefersReducedMotion = () => query.matches;
