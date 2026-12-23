const fs = require('node:fs');
const { test, expect, chromium } = require('@playwright/test');

const browserAvailable = fs.existsSync(chromium.executablePath());

test.skip(!browserAvailable, 'Skipped: Playwright Chromium is not installed in this environment.');

test('calculator workflow: evaluate, inspect, differentiate, graph, and restore history', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Infix expression').fill('x^2 + 3*x + 1');
  await page.getByLabel('Numeric assignments').fill('x = 2');
  await expect(page.getByRole('heading', { name: 'Result' })).toBeVisible();
  await expect(page.locator('output')).toHaveText('11');
  await expect(page.getByText('x ^ 2 + 3 * x + 1', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Expression tree' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Traversal', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Derivative' })).toBeVisible();
  await expect(page.getByText('2 * x + (0 * x + 3)', { exact: true })).toBeVisible();
  await expect(page.locator('.graph-line').first()).toBeVisible();
  const historyEntry = page.getByRole('button', { name: /x\^2 \+ 3\*x \+ 1.*11/ });
  await expect(historyEntry).toBeVisible();
  await page.getByLabel('Infix expression').fill('9');
  await historyEntry.click();
  await expect(page.getByLabel('Infix expression')).toHaveValue('x^2 + 3*x + 1');
  await expect(page.getByLabel('Numeric assignments')).toHaveValue('x = 2');
});
