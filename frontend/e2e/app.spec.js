import { expect, test } from '@playwright/test';

// Set E2E_REAL=1 to send /api to the real backend instead of mocking it.
const REAL = !!process.env.E2E_REAL;

async function open(page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'nautiSIM' })).toBeVisible();
}

/** RGB of one point of the rendered page, given as fractions of the viewport. */
async function pixel(page, fx, fy) {
  const png = (await page.screenshot()).toString('base64');
  return page.evaluate(
    async ([data, fx, fy]) => {
      const blob = await (await fetch(`data:image/png;base64,${data}`)).blob();
      const image = await createImageBitmap(blob);
      const context = new OffscreenCanvas(image.width, image.height).getContext('2d');
      context.drawImage(image, 0, 0);
      return [...context.getImageData(image.width * fx, image.height * fy, 1, 1).data].slice(0, 3);
    },
    [png, fx, fy],
  );
}

test('loads without page errors or a backend status', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await open(page);
  await expect(page).toHaveTitle('nautiSIM');
  await expect(page.getByRole('status')).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(errors).toEqual([]);
});

const isOcean = ([red, , blue]) => blue - red > 100;
const isLand = ([red, green, blue]) => Math.abs(red - green) < 30 && blue < 110 && green > 50;

test('renders a globe with the oceans highlighted', async ({ page }) => {
  await open(page);
  const canvas = page.locator('canvas');
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box.width).toBeGreaterThan(500);
  expect(box.height).toBeGreaterThan(300);

  // The view starts over 20°N 0°E: the Sahara in the middle, the Atlantic to its west.
  await expect.poll(async () => isLand(await pixel(page, 0.5, 0.5))).toBe(true);
  expect(isOcean(await pixel(page, 0.345, 0.47))).toBe(true);
  // Outside the globe is neither.
  const space = await pixel(page, 0.1, 0.5);
  expect(isOcean(space) || isLand(space)).toBe(false);
});

test('rotates the globe by dragging', async ({ page }) => {
  await open(page);
  const canvas = page.locator('canvas');
  await page.waitForTimeout(300);
  const before = await canvas.screenshot();
  await page.mouse.move(800, 400);
  await page.mouse.down();
  await page.mouse.move(500, 300, { steps: 10 });
  await page.mouse.up();
  await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false);
});

// The UI does not call the backend yet; this keeps the dev server's /api proxy covered.
test('proxies /api to the real backend', async ({ request }) => {
  test.skip(!REAL, 'set E2E_REAL=1 with the backend running');
  const response = await request.get('/api/health');
  expect(await response.json()).toEqual({ status: 'ok' });
});

test('leaves right-click to the browser', async ({ page }) => {
  await open(page);
  await page.evaluate(() =>
    window.addEventListener('contextmenu', (event) => (window.menuEvent = event), true),
  );
  await page.mouse.click(800, 400, { button: 'right' });
  // The browser opens its menu unless something cancelled the event.
  expect(await page.evaluate(() => window.menuEvent?.defaultPrevented)).toBe(false);
});

test('does not move the camera with the right button', async ({ page }) => {
  await open(page);
  const canvas = page.locator('canvas');
  await page.waitForTimeout(300);
  const before = await canvas.screenshot();
  await page.mouse.move(800, 400);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(500, 300, { steps: 10 });
  await page.mouse.up({ button: 'right' });
  await page.waitForTimeout(300);
  expect((await canvas.screenshot()).equals(before)).toBe(true);
});

test('zooms with the wheel', async ({ page }) => {
  await open(page);
  const onGlobe = async () => {
    const colour = await pixel(page, 0.1, 0.5);
    return isOcean(colour) || isLand(colour);
  };
  await expect.poll(async () => isLand(await pixel(page, 0.5, 0.5))).toBe(true);
  expect(await onGlobe()).toBe(false); // space beside the globe
  await page.mouse.move(800, 400);
  for (let i = 0; i < 20; i++) await page.mouse.wheel(0, -600);
  await expect.poll(onGlobe).toBe(true); // close up, the globe fills the window
});
