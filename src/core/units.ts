/** Small numeric helpers and the vertical safe areas of a 9:16 frame. */

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Map v from [a0,a1] to [b0,b1], clamped. Returns b0 for a degenerate input range. */
export function remap(v: number, a0: number, a1: number, b0: number, b1: number): number {
  if (a1 === a0) return b0;
  return b0 + ((clamp(v, Math.min(a0, a1), Math.max(a0, a1)) - a0) / (a1 - a0)) * (b1 - b0);
}

/** 0→1 ramp over [from,to], clamped at both ends. */
export function ramp(v: number, from: number, to: number): number {
  if (to === from) return v >= to ? 1 : 0;
  return clamp((v - from) / (to - from), 0, 1);
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function inset(r: Rect, dx: number, dy = dx): Rect {
  return { x: r.x + dx, y: r.y + dy, w: r.w - dx * 2, h: r.h - dy * 2 };
}

/**
 * Regions a vertical short-form player covers with its own UI. Content drawn
 * here can be hidden behind platform chrome or, in our own player, behind the
 * transport controls — so nothing load-bearing goes in them.
 */
export const SAFE_AREA = {
  /** Platform UI (clock, close button) sits over the top of a 9:16 frame. */
  top: 0.06,
  /** Captions, handles and the transport bar sit over the bottom. */
  bottom: 0.1,
  side: 0.04,
} as const;

export function safeArea(w: number, h: number): Rect {
  return {
    x: Math.round(w * SAFE_AREA.side),
    y: Math.round(h * SAFE_AREA.top),
    w: Math.round(w * (1 - SAFE_AREA.side * 2)),
    h: Math.round(h * (1 - SAFE_AREA.top - SAFE_AREA.bottom)),
  };
}
