# DataViz Engine · Data Stories

A portable **Canvas 2D animation engine** and three interactive stories built from
public data. The same frame-based drawing code powers a browser player, PNG
exports and silent MP4 videos.

**Status: experimental.** The engine is reusable source code; it is not a stable
npm package. The included stories and controls are currently in Japanese.

![Population story, rendered from the included data by the actual CLI](docs/images/population.png)

This is an actual frame exported by the project renderer, not a browser UI
screenshot. [Electricity](docs/images/electricity.png) and
[prosperity and longevity](docs/images/prosperity.png) show the other two designs.

## Why this project

I built this project to explore how a reusable animation timeline can support
short, carefully paced data stories. Each story has its own visual language,
while sharing deterministic frame selection, dates, chapter pauses and export
paths. The data layer keeps missing values, source coverage and interpolation
explicit.

## Included stories

| Story | Included data | Visual form | Duration |
| --- | --- | --- | --- |
| The Shape of a Population | Japan, 1960–2023; World Bank HNP / UN | Age-and-sex population pyramid | 40 seconds |
| How Electricity Is Made | Japan, 2000–2025; Ember | Generation mix and source shares | 34 seconds |
| Prosperity and Longevity | 12 displayed countries, 1990–2023; World Bank WDI | GDP/life-expectancy bubbles, with area proportional to population | 36 seconds |

The underlying comparison snapshot includes 20 countries; the app deliberately
shows 12. Data snapshots were retrieved on 2026-10-04. These are historical
observations and estimates, not forecasts or a live feed.

## What works

- Play, pause, replay, scrub, jump to year chapters and select 0.5×, 1× or 2× speed.
- Desktop and portrait chart layouts, browser PNG download and fullscreen controls.
- Keyboard playback controls, source links and HTML tables of annual observations.
- Frame-based rendering through `createEngine().renderFrame(ctx, frame)`.
- PNG frames, three-frame contact sheets and H.264 MP4 export through the CLI.
- A self-contained HTML build with bundled data, fonts, code and license notices.

There is no autoplay, loop or audio. Playback pauses when the document becomes
hidden. Switching stories resets the playhead.

## Run locally

Requirements: **Node.js 24.15+ LTS** (22.22.2+ in the Node 22 line is also supported), npm, and a modern browser.
The native Canvas dependency needs a compatible operating system/architecture.
No API keys, accounts or environment files are required.

From this project directory:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite (normally `http://127.0.0.1:5173`). Choose one
of the three tabs and press the central play button. Use the timeline or the
year buttons to navigate. Space toggles playback; left/right arrows move by one
second when focus is outside an input or control. Expand the data panel to see
source links and values for the current observation year.

## Build and export

```sh
npm run build                  # static app in dist/
npm run preview                # serve the production build locally
npm run build:standalone        # artifacts/data-stories.html
```

The standalone file embeds its assets. When a build is available in
[GitHub Releases](https://github.com/meiari/data-stories/releases), download
`data-stories.html` and open it locally. Its source links open external sites
when followed.

```sh
npm run catalog
npm run frame -- population artifacts/population.png
npm run frame -- population artifacts/population-mobile.png 1199 --mobile
npm run sheet -- electricity artifacts/electricity-sheet.png
npm run video -- electricity artifacts/electricity.mp4
```

The CLI creates `artifacts/`. Create any other output parent directory yourself.
Video export requires a separately installed **FFmpeg with `libx264`**. The
standard output is 1200×700 at 30 fps, H.264, without audio. Add `--mobile` for a
700×990 portrait export. There is no real-time rendering performance guarantee;
long exports can take time.

## Tests and data reproduction

```sh
npm test
python3 datasets/three-stories/build_datasets.py
```

`npm test` runs TypeScript checking, 77 existing unit/DOM tests and validation of
the three story datasets. Tests cover date boundaries, data alignment, seeking,
frame determinism in the native Canvas host and player controls in jsdom.
The Python command rebuilds the derived JSON from the saved source snapshots,
without network access.

TypeScript checking, all **77 tests**, and validation of all three datasets
passed on Node.js 24.22.3. The static and standalone builds and CLI PNG export
also succeeded.

A smoke check in Chrome for Testing 153 on Linux exercised story selection,
Canvas initialization, and playback and pause in the production build. The
standalone HTML opened locally and displayed all three story tabs.

## Reusing the engine

Start with [`src/core/engine.ts`](src/core/engine.ts),
[`src/core/spec.ts`](src/core/spec.ts) and
[`src/stories/model.ts`](src/stories/model.ts). A `HostEnv` supplies the drawing
surface and fonts; templates bind data and draw a selected frame. The browser
and CLI are two hosts of the same engine.

See [architecture and source layout](docs/architecture.md) for the module map.
There is no end-user chart editor or arbitrary-data upload interface. API
stability and a published npm distribution are future decisions, not current
features.

## Data and interpretation

- Intermediate animation frames interpolate between annual values. They are not extra observations; tables show the previous actual observation year.
- Population values are World Bank/UN estimates, not a direct Japanese census series. The 80+ age band has no upper bound.
- Electricity values describe generation in TWh, not consumption or installed capacity. Recent observations may be revised.
- GDP is per-capita GDP in constant 2021 PPP international dollars, not household income. The horizontal scale is logarithmic; bubble area represents population.
- Selected countries are an editorial comparison, not a representative sample. Country averages and correlation do not establish individual outcomes or causation.

[Data provenance](datasets/three-stories/provenance.md) describes the inputs,
transformations and checks. Updating upstream data requires reviewing schema,
licensing, retrieval dates and source hashes; the saved snapshots are the
supported reproducible inputs.

## Known limitations

The project is an early-stage implementation. The UI and chart annotations are
Japanese; English UI localization is not included. Canvas rendering and font
metrics may differ across browsers. Native Canvas installation depends on
available platform binaries. Fullscreen, downloads, touch interaction and
reduced-motion behavior still need broader browser testing. The supplied font
subsets cover the included stories; adding text can require regenerating them.

To rebuild the Noto font subsets, install Python `fonttools` and the Noto CJK
collections, set `NOTO_CJK_DIR` if they are outside the default system font
folder, and run `npm run fonts:subset`. This is optional for normal installation.

## License

Original code and documentation: **[MIT](LICENSE)**, copyright meiari.

Data: **CC BY 4.0**, with additional World Bank dataset terms where applicable.
Fonts: **SIL OFL 1.1**. External JavaScript packages keep their own licenses.
See [data and asset terms](DATA_LICENSES.md),
[third-party notices](THIRD_PARTY_NOTICES.md),
[font license](assets/fonts/OFL.txt) and the
[locked dependency inventory](docs/dependencies.md).

Keep the relevant source attribution and data-license terms with exported
charts and videos. Data providers do not endorse this project.
