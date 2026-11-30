import { expect, test } from '@playwright/test';

test('all indexed sitemap pages have explicit HTML image alternatives', async ({ page }, testInfo) => {
  test.skip(process.env.TEST_INDEXED_IMAGE_ALT !== 'true', 'Requires an indexed production fixture.');
  test.setTimeout(180_000);

  const sitemap = await page.request.get('/sitemap.xml');
  expect(sitemap.ok()).toBe(true);
  const urls = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => new URL(url));
  expect(urls.length).toBeGreaterThan(0);
  expect(new Set(urls.map(url => url.href)).size).toBe(urls.length);

  const totals = {
    raw: { images: 0, missing: 0, empty: 0, emptyPages: 0 },
    browser: { images: 0, missing: 0, empty: 0, emptyPages: 0 },
  };
  for (const url of urls) {
    const path = url.pathname + url.search;
    const response = await page.goto(path, { waitUntil: 'load' });
    expect(response?.status(), path).toBe(200);
    const audit = await page.evaluate(html => {
      const scan = (root: Document) => Array.from(root.images, img => ({
        src: img.getAttribute('src'),
        alt: img.getAttribute('alt'),
        brandLabel: img.closest('a.brand')?.getAttribute('aria-label'),
      }));
      return { raw: scan(new DOMParser().parseFromString(html, 'text/html')), browser: scan(document) };
    }, await response!.text());

    for (const phase of ['raw', 'browser'] as const) {
      const images = audit[phase];
      const missing = images.filter(image => image.alt === null);
      const empty = images.filter(image => image.alt === '');
      expect(missing, path + ' (' + phase + ')').toEqual([]);
      expect(empty.filter(image =>
        !['/brand/editgoo-icon.png', '/brand/editgoo-wordmark.png'].includes(image.src ?? '') ||
        image.brandLabel !== 'Editgoo home'
      ), path + ' (' + phase + ') has unreviewed empty alternatives').toEqual([]);
      totals[phase].images += images.length;
      totals[phase].missing += missing.length;
      totals[phase].empty += empty.length;
      totals[phase].emptyPages += Number(empty.length > 0);
    }
    await expect(page.getByRole('link', { name: 'Editgoo home', exact: true }).first()).toHaveAttribute('href', '/');
  }
  console.log(testInfo.project.name, urls.length + ' sitemap pages', JSON.stringify(totals));
});

test('image upload and result previews retain descriptive alternatives', async ({ page }) => {
  await page.goto('/tools/resize-image');
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 120;
    canvas.height = 80;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#235690';
    context.fillRect(0, 0, 120, 80);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.locator('input[type=file]').setInputFiles({
    name: 'resize-sample.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64'),
  });
  await expect(page.getByRole('img', { name: 'Preview of resize-sample.png', exact: true })).toBeVisible();
  await page.getByLabel('Maximum width (px)').fill('60');
  await page.getByRole('button', { name: 'Process 1 file', exact: true }).click();
  await expect(page.getByRole('img', { name: 'Before image', exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: 'After image', exact: true })).toBeVisible();
  await expect(page.locator('img:not([alt])')).toHaveCount(0);
});

