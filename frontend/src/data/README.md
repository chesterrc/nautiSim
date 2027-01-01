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
