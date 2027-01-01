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
