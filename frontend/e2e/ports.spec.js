import { expect, test } from '@playwright/test';

/** Where a port's pin head is on the page in the opening view: from 3.2 radii, over 20°N 0°E. */
function onScreen(page, lat, lon) {
  const { width, height } = page.viewportSize();
  const rad = Math.PI / 180;
  const x = Math.cos(lat * rad) * Math.cos(lon * rad);
  const y = Math.sin(lat * rad);
  const east = Math.cos(lat * rad) * Math.sin(lon * rad);
  const depth = 3.2 - (x * Math.cos(20 * rad) + y * Math.sin(20 * rad));
  const up = y * Math.cos(20 * rad) - x * Math.sin(20 * rad);
  // The field of view is 45°; in a portrait window the camera zooms out to fit the width.
  const scale = Math.min(width, height) / 2 / Math.tan(22.5 * rad) / depth;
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

const BOSTON = [42.3636, -71.0355]; // near the left of the globe, with a long label
const DOHA = [25.2981, 51.5557]; // towards the right

/** Wait for the whole label to be in the window, with none of its text cut off. */
async function expectWholeLabel(page) {
  await expect
    .poll(() =>
      page.getByRole('tooltip').evaluate((label) => {
        const box = label.getBoundingClientRect();
        const { clientWidth, clientHeight } = document.documentElement;
        return (
          box.left >= 0 &&
          box.top >= 0 &&
          box.right <= clientWidth &&
          box.bottom <= clientHeight &&
          label.scrollWidth <= label.clientWidth
        );
      }),
    )
    .toBe(true);
}

test('wraps the label and keeps it in a narrow window, near either edge', async ({ page }) => {
  await page.setViewportSize({ width: 280, height: 600 });
  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();
  const label = page.getByRole('tooltip');
  for (const [port, name] of [[BOSTON, 'Boston'], [DOHA, 'Doha']]) {
    await page.mouse.move(...onScreen(page, ...port));
    await expect(label).toContainText(`Port: ${name}`);
    await expectWholeLabel(page);
  }
  await page.mouse.move(...onScreen(page, ...BOSTON));
  expect((await label.boundingBox()).height).toBeGreaterThan(35); // more than one line
});

test('resizes and moves an open label with the window', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();
  await page.mouse.click(...onScreen(page, ...BOSTON));
  const label = page.getByRole('tooltip');
  await expect(label).toContainText('Port: Boston');
  const wide = await label.boundingBox();

  await page.setViewportSize({ width: 280, height: 600 });
  await expectWholeLabel(page);
  await expect.poll(async () => (await label.boundingBox()).width).toBeLessThan(wide.width);
});
