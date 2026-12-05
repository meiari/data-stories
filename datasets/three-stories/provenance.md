# Data provenance and reproducibility

The included snapshot records a retrieval date of **2026-10-04**. The public
source providers aggregate official statistics and estimates; the files are
not all direct measurements by the distributing institution.

## What is included

| Derived file | Shape | Values |
| --- | --- | --- |
| `pyramid.json` | Japan; 1960–2023; 17 age groups; two sexes | 2,176 age/sex values |
| `energy.json` | Japan; 2000–2025; eight disjoint generation sources | 208 source values |
| `bubbles.json` | 20 countries; 1990–2023; GDP, life expectancy, population | 2,040 values |

The app selects 12 of the 20 comparison countries in `src/stories/catalog.ts`.

`originals/` includes the World Bank API responses, indicator metadata and the
Japan extract of the Ember CSV. The global Ember CSV and methodology PDF are
not redistributed. `source_manifest.json` lists the included source files,
public URLs, byte counts and SHA-256 hashes. The Ember entry describes the hash
of the included Japan extract, not the original global download.

`build_datasets.py` converts the saved sources to the three derived datasets and
`validation.json`, using the Python standard library. Run it without network:

```sh
python3 datasets/three-stories/build_datasets.py
```

`fetch_sources.py` and `fetch_urls_more.json` are optional maintenance helpers.
They request current upstream bytes and can overwrite local snapshots. They do
not by themselves establish a reviewed new data release: update retrieval
dates, hashes and provenance, and recheck upstream schema and terms before
publishing refreshed data. Keep a copy of a known snapshot for reproducibility.

## Population pyramid

Attribution: **The World Bank: Health Nutrition and Population Statistics:
World Bank staff estimates using World Bank total population and United
Nations Population Division, World Population Prospects age/sex distributions.**

- [HNP dataset](https://databank.worldbank.org/source/health-nutrition-and-population-statistics), API source 16.
- [HNP catalog and license](https://datacatalog.worldbank.org/search/dataset/0037652/health-nutrition-and-population-statistics).
- [UN World Population Prospects](https://population.un.org/wpp/).

Japan (`JPN`), 1960–2023. `SP.POP.0004.MA` through `SP.POP.7579.MA`, plus
`SP.POP.80UP.MA`, and corresponding `.FE` indicators provide the 17 groups.
The 80+ band is open-ended. Male and female arrays use `[year][age group]` and
retain the API population counts.

The separate total series is `SP.POP.TOTL` from WDI source 2. Under-15 and 65+
shares sum the relevant age groups and divide by the same year's total.
These are resident, midyear estimates; do not label them as Japan's direct
census counts. The saved API metadata reports a 2026-07-01 update. No confidence
intervals are included.

Offline validation checks all 2,176 age/sex values. The maximum difference
between the sum of age/sex counts and the published total is four people,
consistent with integer rounding. There are no missing selected values.

## Electricity generation

Attribution: **Ember, Yearly Electricity Data**.

- [Dataset](https://ember-energy.org/data/yearly-electricity-data/).
- [Global CSV source](https://files.ember-energy.org/public-downloads/generation/outputs/release_generation_yearly_global.csv).
- [Methodology](https://files.ember-energy.org/public-downloads/ember_electricity_data_methodology.pdf).
- [Ember reuse terms](https://ember-energy.org/creative-commons/).

The included extract contains Japan rows. The chart uses calendar years
2000–2025 and the `Generation (TWh)` column. It describes electricity generation,
not consumption or capacity. One TWh is one trillion watt-hours.

The eight disjoint series are Coal, Gas, Other fossil, Nuclear, Hydro,
Bioenergy, Wind and Solar. Aggregate categories such as Total generation,
Clean, Fossil and Renewables are not stacked again. Shares are computed from
the sum of these eight categories. No separate Japan `Other renewables` row
exists in the saved source; this is not a claim that geothermal generation is
zero.

Ember aggregates provider data, including Energy Institute data for Japan.
Recent years can include estimates and later revisions. The snapshot has no
per-observation estimate flags or confidence intervals; 2025 is not described
as final. Offline validation checks all 208 values and their sums against
Total generation for each of the 26 years, with zero difference at the saved
precision.

## Prosperity and longevity

Attribution: **The World Bank: World Development Indicators**. Provider details
are retained in the saved indicator metadata.

- [WDI dataset](https://databank.worldbank.org/source/world-development-indicators), API source 2.
- [WDI catalog and license](https://datacatalog.worldbank.org/search/dataset/0037712/world-development-indicators).
- [`NY.GDP.PCAP.PP.KD`](https://data.worldbank.org/indicator/NY.GDP.PCAP.PP.KD): GDP per capita, constant 2021 PPP international dollars. Source organizations include ICP, World Bank, Eurostat, OECD and IMF.
- [`SP.DYN.LE00.IN`](https://data.worldbank.org/indicator/SP.DYN.LE00.IN): period life expectancy at birth, in years, from UN, national statistical and Eurostat sources.
- [`SP.POP.TOTL`](https://data.worldbank.org/indicator/SP.POP.TOTL): resident midyear population estimates.

The underlying selection includes Japan, China, India, South Korea, Indonesia,
Vietnam, Bangladesh, the United States, Mexico, Brazil, the United Kingdom,
Germany, France, Russia, Türkiye, South Africa, Nigeria, Ethiopia, Egypt and
Australia. All selected countries have values for 1990–2023. They are an
editorial selection, not a probability sample. The saved API metadata reports
an update of 2026-07-13.

Source values are retained without rounding in `gdp`, `life` and `population`
arrays. Japanese names and broad region labels are editorial additions;
`worldBankRegion` preserves the source's region label at retrieval.

The chart uses log GDP on the horizontal axis, life expectancy on the vertical
axis and area proportional to population. GDP is not a household wage or
income. National averages hide within-country variation. Correlation does not
establish causation. The source contains estimates but no confidence intervals.

Offline validation checks all 2,040 values, positivity and absence of missing
selected values. Displaying 12 countries does not change the saved 20-country
source snapshot.

## Licenses and interpretation

HNP and WDI catalog pages identify CC BY 4.0. World Bank data also carry the
[additional dataset terms](https://www.worldbank.org/ext/en/legal/terms-conditions/datasets),
including acknowledgment and third-party exceptions. The saved metadata for
these selected indicators does not state an additional redistribution
restriction. This finding does not extend to other indicators or new releases.
Ember identifies CC BY 4.0 for its data.

Preserve provider attribution, the [CC BY 4.0 link](https://creativecommons.org/licenses/by/4.0/),
changes made, and the World Bank terms link when applicable. See
[DATA_LICENSES.md](../../DATA_LICENSES.md). No provider is represented as
endorsing this visualization.

Positions and shapes interpolate between annual values. The interpolation is
part of the animation, not an additional statistical observation. The readout
table uses the preceding observation year. Population sides use matching
scales, electricity shares are calculated over the same eight categories, and
the bubble chart states its log-axis and area encoding.
