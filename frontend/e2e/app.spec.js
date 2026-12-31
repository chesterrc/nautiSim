import { expect, test } from '@playwright/test';

// Set E2E_REAL=1 to send /api to the real backend instead of mocking it.
const REAL = !!process.env.E2E_REAL;

async function mockApi(page) {
  const api = { online: true, tick: 0, requests: [] };
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    api.requests.push({ path, body: route.request().postDataJSON() });
    if (!api.online) return route.fulfill({ status: 500, body: '' }); // as the dev proxy does
    if (path === '/api/health') return route.fulfill({ json: { status: 'ok' } });
    if (path === '/api/reset') api.tick = 0;
    if (path === '/api/step') api.tick += 1;
    return route.fulfill({
      json: {
        tick: api.tick,
        bounds: { width: 1000, height: 600 },
        ships: [
          { id: 'a', x: 300 + api.tick * 40, y: 200, heading: 0, speed: 40 },
          { id: 'b', x: 700, y: 400, heading: Math.PI / 2, speed: 0 },
        ],
      },
    });
  });
  return api;
}

const tickText = (page) => page.getByText(/Tick \d+/);
const readTick = async (page) => Number((await tickText(page).textContent()).match(/Tick (\d+)/)[1]);
const button = (page, name) => page.getByRole('button', { name, exact: true });

async function open(page) {
  const api = REAL ? null : await mockApi(page);
  await page.goto('/');
  await expect(tickText(page)).toBeVisible();
  return api;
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

test('loads without page errors', async ({ page }) => {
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

test('step advances one tick and redraws the ships', async ({ page }) => {
  await open(page);
  const tick = await readTick(page);
  await page.waitForTimeout(300);
  const before = await page.locator('canvas').screenshot();
  await button(page, 'Step').click();
  await expect(tickText(page)).toContainText(`Tick ${tick + 1}`);
  if (!REAL) {
    // The mock moves a ship on every step; a real ship may be stationary.
    await expect
      .poll(async () => (await page.locator('canvas').screenshot()).equals(before))
      .toBe(false);
  }
});

test('reset returns to tick 0 and sends the seed', async ({ page }) => {
  const api = await open(page);
  await button(page, 'Step').click();
  await page.getByLabel('Seed').fill('7');
  await button(page, 'Reset').click();
  await expect(tickText(page)).toContainText('Tick 0');
  if (api) {
    expect(api.requests.find((request) => request.path === '/api/reset').body).toEqual({ seed: 7 });
  }
});

test('play advances until paused', async ({ page }) => {
  await open(page);
  const start = await readTick(page);
  await button(page, 'Play').click();
  await expect(button(page, 'Step')).toBeDisabled();
  await expect.poll(() => readTick(page)).toBeGreaterThan(start + 2);
  await button(page, 'Pause').click();
  await expect(button(page, 'Step')).toBeEnabled();
  await page.waitForTimeout(300); // let an in-flight step land
  const paused = await readTick(page);
  await page.waitForTimeout(500);
  expect(await readTick(page)).toBe(paused);
});

// The outage is simulated in the browser, so this also runs with E2E_REAL.
test('shows the unreachable message and recovers', async ({ page }) => {
  const api = await mockApi(page);
  api.online = false;
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('Cannot reach the backend');
  for (const name of ['Reset', 'Step', 'Play']) await expect(button(page, name)).toBeDisabled();

  api.online = true;
  await button(page, 'Retry now').click();
  await expect(tickText(page)).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(button(page, 'Step')).toBeEnabled();
});
