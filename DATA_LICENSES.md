# Data and visual output licenses

The root [MIT license](LICENSE) covers the original application code and
documentation. It does not replace the terms of the datasets, fonts or external
packages used by the application.

## Included datasets

The included snapshots were retrieved on 2026-10-04. They are fixed historical
inputs, not a live data feed. Dataset terms were reviewed on 2026-12-06.

| Files under `datasets/three-stories/` | Attribution | Terms |
| --- | --- | --- |
| `pyramid.json`, `originals/wb_pyramid*.json`, age and population metadata | The World Bank: Health Nutrition and Population Statistics: World Bank staff estimates using total population and United Nations Population Division, World Population Prospects age/sex distributions. Total population is from WDI. | CC BY 4.0 with the World Bank additional dataset terms |
| `bubbles.json`, `originals/wb_bubbles.json`, country, GDP and life-expectancy metadata | The World Bank: World Development Indicators: World Bank, UN Population Division, national statistical offices, Eurostat, OECD, ICP and IMF, as identified in the included indicator metadata. | CC BY 4.0 with the World Bank additional dataset terms |
| `energy.json`, `originals/ember_japan.csv` | Ember, Yearly Electricity Data. The included CSV contains Japan rows extracted from the global download. | CC BY 4.0 |

Sources and controlling terms:

- [World Bank HNP catalog](https://datacatalog.worldbank.org/search/dataset/0037652/health-nutrition-and-population-statistics)
- [World Bank WDI catalog](https://datacatalog.worldbank.org/search/dataset/0037712/world-development-indicators)
- [World Bank dataset terms](https://www.worldbank.org/ext/en/legal/terms-conditions/datasets), including attribution, third-party exceptions and dispute-resolution provisions. Preserve this URL and the same acknowledgment requirement when sharing the data.
- [Ember Yearly Electricity Data](https://ember-energy.org/data/yearly-electricity-data/)
- [Ember reuse terms](https://ember-energy.org/creative-commons/)
- [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/)

The saved indicator metadata identifies the original providers and does not
state an additional redistribution restriction for these selected indicators.
This review does not extend to other World Bank datasets or later updates.
Check their own metadata and terms before adding them.

The application selects countries and years, translates labels into Japanese,
computes shares, and interpolates chart positions between annual observations.
The saved source values are not replaced with invented observations. Animation
interpolation is a visual transformation, not additional measured data. No data
provider endorses this project.

## Fonts

`assets/fonts/story-sans.*` and `story-serif.*` are renamed subsets of Noto CJK,
licensed under the **SIL Open Font License 1.1**. Their copyright notices and
full license are in [assets/fonts/OFL.txt](assets/fonts/OFL.txt). Font changes
are limited to subsetting, format conversion and names. Preserve the OFL when
redistributing the font files. They are not MIT-licensed.

## PNGs, videos and the standalone HTML

Rendered charts contain the datasets above. When sharing a PNG or video,
preserve or accompany it with the relevant attribution, data-license link and
World Bank terms link; do not imply official endorsement. The original visual
composition is released under MIT, subject to the separate data rights.

The standalone HTML includes the original-code license, runtime dependency
notices, these data attributions and the font license in a readable disclosure.
Keep that disclosure when redistributing the file.

FFmpeg is an external tool installed by the user; its binary is not included.
The output command uses H.264 and requires a suitable FFmpeg build with
`libx264`. This project does not grant patent rights to video codecs.
