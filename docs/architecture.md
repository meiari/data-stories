# Engine and story structure

This is a source project and a working set of animation examples. It is not
published as a stable npm library.

`src/core/engine.ts` exposes `createEngine()` and a frame-based
`renderFrame(ctx, frame)` interface. The host supplies a Canvas 2D context,
font aliases, motion preference and a layer-surface factory through `HostEnv`.
The portable core does not import browser globals or Node rendering APIs.

`VideoSpec` describes the logical dimensions, frame rate, duration, theme and
editorial pacing. `Timeline` maps frames to dates and named dwell points.
Templates supply data binding, drawing and readout/inspection hooks (which may return empty results).
The current three templates implement their own visual compositions.

| Area | Responsibility |
| --- | --- |
| `src/core/` | Video specification, timeline, frame rendering, layer cache, dates, formatting and themes |
| `src/data/` | Schemas and frequency-aware alignment, with explicit missing, uncovered and stale values |
| `src/stories/catalog.ts` | The three story definitions, data selection, duration and chapter points |
| `src/stories/model.ts` | Story data types, validation, interpolation and an engine factory |
| `src/templates/story-draw.ts` | Population pyramid, electricity composition and prosperity/longevity drawing |
| `src/web/` | Browser playback controls, readout tables and PNG download |
| `src/cli/` | Native Canvas rendering, contact sheets and FFmpeg export |

## Reuse

For a similar data story, start with `src/stories/model.ts` and
`src/stories/catalog.ts`. Reuse `createEngine`, `VideoSpec`, `Timeline` and the
data alignment modules when building a different template. The current app
switches between three known stories; it has no upload UI or template editor.

Rendering the same frame repeatedly is tested within the native Canvas host.
Browser and native text rasterization can differ; cross-browser pixel equality
is not promised. The boundary tests check restrictions on portable-core APIs.

`motion: "reduced"` is part of the host contract. Data animation still occurs
when the user explicitly starts playback. Canvas output also has HTML data
tables, but a full accessibility audit has not been completed.
