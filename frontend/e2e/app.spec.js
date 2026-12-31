import { expect, test } from '@playwright/test';

// Set E2E_REAL=1 to send /api to the real backend instead of mocking it.
const REAL = !!process.env.E2E_REAL;

async function mockHealth(page) {
  const api = { online: true };
  await page.route('**/api/health', (route) =>
    api.online
      ? route.fulfill({ json: { status: 'ok' } })
      : route.fulfill({ status: 500, body: '' }), // as the dev proxy does
  );
  return api;
}

async function open(page) {
  if (!REAL) await mockHealth(page);
  await page.goto('/');
  await expect(page.getByRole('status')).toHaveText('Connected to the backend.');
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

test('loads and shows it is connected, without page errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await open(page);
  await expect(page).toHaveTitle('nautiSIM');
  await expect(page.getByRole('heading', { name: 'nautiSIM' })).toBeVisible();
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

// The outage is simulated in the browser, so this also runs with E2E_REAL.
test('shows the unreachable message and recovers', async ({ page }) => {
  const api = await mockHealth(page);
  api.online = false;
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('Cannot reach the backend');

  api.online = true;
  await expect(page.getByRole('status')).toHaveText('Connected to the backend.');
  await expect(page.getByRole('alert')).toHaveCount(0);
});
