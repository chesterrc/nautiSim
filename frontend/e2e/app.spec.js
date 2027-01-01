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

test('renders the ocean on a 3D canvas', async ({ page }) => {
  await open(page);
  const canvas = page.locator('canvas');
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box.width).toBeGreaterThan(500);
  expect(box.height).toBeGreaterThan(300);

  // The middle of the view is water: blue, and darker than the pale sky.
  await expect
    .poll(async () => {
      const [red, , blue] = await pixel(page, 0.55, 0.55);
      return red < 100 && blue - red > 40;
    })
    .toBe(true);
});

test('orbits the camera by dragging', async ({ page }) => {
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

for (const [name, key] of [['pans with Shift and the left button', 'Shift'], ['zooms with the wheel']]) {
  test(name, async ({ page }) => {
    await open(page);
    const canvas = page.locator('canvas');
    await page.waitForTimeout(300);
    const before = await canvas.screenshot();
    await page.mouse.move(800, 400);
    if (key) {
      await page.keyboard.down(key);
      await page.mouse.down();
      await page.mouse.move(500, 300, { steps: 10 });
      await page.mouse.up();
      await page.keyboard.up(key);
    } else {
      await page.mouse.wheel(0, 600);
    }
    await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false);
  });
}
