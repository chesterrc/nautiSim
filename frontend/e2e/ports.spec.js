import { expect, test } from '@playwright/test';

/** Where a port's pin head is on the page in the opening view: from 3.2 radii, over 20°N 0°E. */
function onScreen(page, lat, lon) {
  const { width, height } = page.viewportSize(); // landscape, so the camera is not zoomed out
  const rad = Math.PI / 180;
  const x = Math.cos(lat * rad) * Math.cos(lon * rad);
  const y = Math.sin(lat * rad);
  const east = Math.cos(lat * rad) * Math.sin(lon * rad);
  const depth = 3.2 - (x * Math.cos(20 * rad) + y * Math.sin(20 * rad));
  const up = y * Math.cos(20 * rad) - x * Math.sin(20 * rad);
  const scale = height / 2 / Math.tan(22.5 * rad) / depth; // the field of view is 45°
  // 7 pixels up from the tip: the head of the pin.
  return [width / 2 + east * scale, height / 2 - up * scale - 7];
}

test('names a port on hover and hides the name away from pins', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();
  const label = page.getByRole('tooltip');
  await page.mouse.move(...onScreen(page, 33.6089, -7.6002));
  await expect(label).toHaveText('Port: Casablanca · City: Casablanca, Morocco');
  await page.mouse.move(640, 360); // the Sahara
  await expect(label).toBeHidden();
});

test('names a port on click', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();
  await page.mouse.click(...onScreen(page, 14.6822, -17.4251));
  await expect(page.getByRole('tooltip')).toHaveText('Port: Dakar · City: Dakar, Senegal');
});

const isPin = ([red, green, blue]) => red > 200 && green > 130 && blue < 80;

/** RGB of one pixel of the rendered page. */
async function pixel(page, [px, py]) {
  const png = (await page.screenshot()).toString('base64');
  return page.evaluate(
    async ([data, px, py]) => {
      const blob = await (await fetch(`data:image/png;base64,${data}`)).blob();
      const context = new OffscreenCanvas(1, 1).getContext('2d');
      context.drawImage(await createImageBitmap(blob), -px, -py);
      return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
    },
    [png, Math.round(px), Math.round(py)],
  );
}

test('draws pins on the near side of the globe only', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();
  const dakar = onScreen(page, 14.6822, -17.4251);
  await expect.poll(async () => isPin(await pixel(page, dakar))).toBe(true);
  // Where Tokyo and Auckland would show through the Earth.
  expect(isPin(await pixel(page, onScreen(page, 35.6247, 139.7885)))).toBe(false);
  expect(isPin(await pixel(page, onScreen(page, -36.8364, 174.7695)))).toBe(false);
});
