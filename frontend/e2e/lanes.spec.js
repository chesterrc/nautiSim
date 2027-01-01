import { expect, test } from '@playwright/test';

/** How many pixels of the canvas are the lanes' yellow. */
async function laneColoured(page) {
  const png = (await page.locator('canvas').screenshot()).toString('base64');
  return page.evaluate(async (data) => {
    const blob = await (await fetch(`data:image/png;base64,${data}`)).blob();
    const image = await createImageBitmap(blob);
    const context = new OffscreenCanvas(image.width, image.height).getContext('2d');
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, image.width, image.height).data;
    let count = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const [red, green, blue] = pixels.subarray(i, i + 3);
      if (red > 220 && green > 180 && blue < 140) count++;
    }
    return count;
  }, png);
}

test('draws the shipping lanes and says they are not for navigation', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(/not for navigation/)).toBeVisible();
  await expect.poll(() => laneColoured(page)).toBeGreaterThan(200);
});
