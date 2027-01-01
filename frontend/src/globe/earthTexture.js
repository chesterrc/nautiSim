export const COLORS = { ocean: '#1583c7', land: '#4a4f45', coast: '#d5f1ff' };

/** Draw an equirectangular world map, 180°W at the left and 90°N at the top. */
export function drawEarth(context, width, height, polygons) {
  context.fillStyle = COLORS.ocean;
  context.fillRect(0, 0, width, height);

  context.fillStyle = COLORS.land;
  context.strokeStyle = COLORS.coast;
  context.lineWidth = width / 1500;
  for (const rings of polygons) {
    context.beginPath();
    for (const ring of rings) {
      ring.forEach(([lon, lat], i) => {
        const x = ((lon + 180) / 360) * width;
        const y = ((90 - lat) / 180) * height;
        if (i === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      });
      context.closePath();
    }
    context.fill('evenodd'); // keeps holes, such as the Caspian Sea, as water
    context.stroke();
  }
}
