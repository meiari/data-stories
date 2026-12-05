/**
 * Easing functions, all pure and all defined on [0,1].
 *
 * Note what is NOT here: easing applied to a data axis. Compressing quiet
 * stretches of a time axis so the "interesting" parts get more screen time is
 * an editorial claim about which years mattered. Easing belongs to chrome —
 * captions arriving, a highlight settling — never to the traversal of time
 * itself. `timeEase` in the spec accepts only "linear" for this reason.
 */
export type Easing = (t: number) => number;

export const linear: Easing = (t) => t;

export const easeOutCubic: Easing = (t) => 1 - Math.pow(1 - t, 3);
export const easeInCubic: Easing = (t) => t * t * t;
export const easeInOutCubic: Easing = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export const easeOutQuint: Easing = (t) => 1 - Math.pow(1 - t, 5);

/** Overshoots slightly then settles — for a value landing in place. */
export const easeOutBack: Easing = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

export const EASINGS = {
  linear,
  easeOutCubic,
  easeInCubic,
  easeInOutCubic,
  easeOutQuint,
  easeOutBack,
} as const;

export type EasingName = keyof typeof EASINGS;
