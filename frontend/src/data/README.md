# Map data

## land.json

Land polygons, used to draw the globe.

- Source: [Natural Earth](https://www.naturalearthdata.com/) 1:110m land,
  [`geojson/ne_110m_land.geojson`](https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/geojson/ne_110m_land.geojson),
  release v5.1.2, retrieved 2027-01-01.
- License: public domain; commercial use, modification and redistribution are
  allowed ([terms](https://www.naturalearthdata.com/about/terms-of-use/)).
- Credit (not required, shown on the page): "Made with Natural Earth."
- Changes: properties dropped and coordinates rounded to 2 decimals. The file is
  a list of polygons, each a list of `[longitude, latitude]` rings; rings after
  the first are holes.

The 1:110m scale leaves out small islands and narrows or closes some straits.
Natural Earth also publishes 1:50m and 1:10m versions.

## ports.json

One seaport or river port for each major city, drawn as pins on the globe.

- Source: [Natural Earth](https://www.naturalearthdata.com/) 1:10m
  [ports](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/ports/),
  populated places and countries, as `ne_10m_ports.geojson`,
  `ne_10m_populated_places_simple.geojson` and `ne_10m_admin_0_countries.geojson`
  from [`geojson/`](https://github.com/nvkelso/natural-earth-vector/tree/v5.1.2/geojson),
  release v5.1.2, retrieved 2027-01-01.
- License: public domain; commercial use, modification and redistribution are
  allowed ([terms](https://www.naturalearthdata.com/about/terms-of-use/)).
- Credit (not required, shown on the page): "Made with Natural Earth."
- Changes: selected and joined by `scripts/build-ports.mjs`, coordinates rounded
  to 4 decimals. To rebuild, download the three files to a folder outside the
  repository and run `node scripts/build-ports.mjs <folder>`.

### Which ports are "major"

"Major" refers to the city, not the port. A city qualifies if Natural Earth gives
it a population (`pop_max`) of at least 1,000,000 and has a port within 40 km.
Each city gets one port: the lowest `scalerank`, then the closest. The matches
were checked by hand; the script lists the ones rejected and the city names
corrected (for example, Callao rather than Lima).

### Limits

- This is not a ranking by traffic. The data has no cargo volume, and
  `scalerank` is only a display priority.
- Busy ports are missing when they are absent from the data, more than 40 km from
  a qualifying city, or next to a city below the population limit.
- Some positions are approximate. For example, the Alexandria and Tianjin pins
  are some way from those ports' main terminals.
- Port names are Natural Earth's and include older ones, such as Madras.

## lanes.json

Approximate shipping corridors, drawn on the globe as dotted lines. They are
illustrative, not for navigation, and are not current or cargo-only routes.
Each lane is a list of `[longitude, latitude]` points; `passages` are the
`[west, south, east, north]` boxes where a lane may cross drawn land.

- Source: World Bank
  [Global Shipping Traffic Density](https://datacatalog.worldbank.org/search/dataset/0037580/global-shipping-traffic-density),
  version 5, "Ship Density - Commercial"
  ([`shipdensity_commercial_.zip`](https://datacatalogfiles.worldbank.org/ddh-published/0037580/5/DR0045405/shipdensity_commercial_.zip),
  SHA-256 `0cfdce41d9934982bbc8f16bd92ce7545cc088839327cbaa9b0ed1469dda31e8`),
  retrieved 2027-01-01. The raster counts hourly AIS positions, moving or not,
  from January 2015 to February 2021 in 0.005 degree cells.
- "Commercial" is not cargo only. The package's
  [vessel type list](https://datacatalogfiles.worldbank.org/ddh-published/0037580/5/DR0045407/readme_ddh.txt)
  also puts tugs, dredgers, research, patrol and offshore supply vessels, among
  others, in this layer.
- License: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); commercial
  use, modification and redistribution are allowed with attribution and a note
  of changes. The dataset page and package readme list no further terms. The
  World Bank's
  [CC BY terms](https://datacatalog.worldbank.org/public-licenses?fragment=cc)
  add mediation and arbitration rules for disputes, and its site terms bar
  implying its endorsement or using its logos.
- Credit (shown on the page): the package has no set credit line, only "This data
  was obtained through a partnership with IMF, as part of IMF's World Seaborne
  Trade Monitoring System (Cerdeiro, Komaromi, Liu and Saeed, 2020)". The page
  shows, with the dataset name and license linked: "The World Bank: Global
  Shipping Traffic Density: IMF World Seaborne Trade Monitoring System
  (Cerdeiro, Komaromi, Liu and Saeed, 2020). Modified from the original; CC BY
  4.0." Its note also says that connected places are chosen by hand.
- The source raster (9.8 GB) is not in the repository.

### Which lanes are "most common"

The density data has no routes in it, so the choice has two parts:

1. **Which places are connected is a hand-made list**, not a ranking from the
   data: waypoints at main canals, straits, capes and port approaches, and the
   legs between them (`WAYPOINTS` and `LEGS` in the script).
2. **Where each leg runs comes from the data**: the path that best follows high
   AIS position density, on a 0.1 degree grid.

So a busy route that is not in the list does not appear, and a listed leg says
nothing about how its traffic compares with another's.

Lanes are kept off the land the globe draws (`land.json`), except in the
passages at the Strait of Gibraltar, the Suez Canal and Gulf of Suez, the
Singapore Strait and the Panama Canal, which that coarse map narrows or closes.

To rebuild, download and unzip the source outside the repository, then from
`frontend/`:

```
python -m pip install numpy scipy tifffile imagecodecs pillow
python scripts/build-lanes.py path/to/ShipDensity_Commercial1.tif
```
