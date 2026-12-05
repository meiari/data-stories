/**
 * Static-layer caching.
 *
 * A 1080x1920 frame has a ~33ms budget at 30fps, and most of what it contains
 * (gridlines, axes, era bands, the ghosted full-series paths) is identical on
 * every frame. Redrawing it 1800 times per playthrough is the difference
 * between a player that scrubs smoothly on a phone and one that doesn't.
 *
 * The host supplies the surface — OffscreenCanvas in the browser, a Skia
 * canvas in Node — because the core may not construct either. Layers are keyed
 * by a content hash, so a layer is rebuilt exactly when something it depends on
 * changes (a toggled series, a resize, a theme switch) and never otherwise.
 */

/** An offscreen surface the host knows how to create and draw from. */
export interface LayerSurface {
  readonly width: number;
  readonly height: number;
  getContext(type: "2d"): CanvasRenderingContext2D | null;
  /** Something ctx.drawImage accepts — the concrete type differs per host. */
  readonly drawable: CanvasImageSource;
}

export type MakeLayerSurface = (w: number, h: number) => LayerSurface;

interface CachedLayer {
  key: string;
  surface: LayerSurface;
}

export class LayerCache {
  #layers = new Map<string, CachedLayer>();
  #make: MakeLayerSurface;

  constructor(make: MakeLayerSurface) {
    this.#make = make;
  }

  /**
   * Draw a cached layer into `ctx` at (0,0), rebuilding it first if `key` has
   * changed since last time. `paint` receives a cleared context sized w x h.
   *
   * `key` must name every input the layer's appearance depends on. Leaving one
   * out produces a stale layer that survives until the next unrelated change —
   * the kind of bug that reproduces only when scrubbing.
   */
  draw(
    ctx: CanvasRenderingContext2D,
    id: string,
    key: string,
    w: number,
    h: number,
    paint: (lctx: CanvasRenderingContext2D, w: number, h: number) => void,
  ): void {
    const iw = Math.max(1, Math.ceil(w));
    const ih = Math.max(1, Math.ceil(h));
    const fullKey = `${key}|${iw}x${ih}`;
    let entry = this.#layers.get(id);

    if (!entry || entry.key !== fullKey || entry.surface.width !== iw || entry.surface.height !== ih) {
      const surface = this.#make(iw, ih);
      const lctx = surface.getContext("2d");
      if (!lctx) throw new Error(`LayerCache: host returned no 2d context for layer "${id}"`);
      lctx.clearRect(0, 0, iw, ih);
      paint(lctx, iw, ih);
      entry = { key: fullKey, surface };
      this.#layers.set(id, entry);
    }

    ctx.drawImage(entry.surface.drawable, 0, 0);
  }

  /** Drop everything — used on resize or theme change. */
  clear(): void {
    this.#layers.clear();
  }

  get size(): number {
    return this.#layers.size;
  }
}
