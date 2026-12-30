import { expect, test } from '@playwright/test';

// Goes through every part of the app: web page, API, queue, worker, database and demo API.
test('a visitor breaks the demo API, sees the incident, and fixes it', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Try the demo' }).click();
  const payments = page.getByRole('button', { name: /Payments API/ });
  await expect(payments).toContainText('Healthy', { timeout: 30_000 });

  await page.getByRole('button', { name: 'Break it' }).click();
  await expect(payments).toContainText('Down', { timeout: 40_000 });
  await expect(page.getByText('Down for')).toBeVisible();

  await page.getByRole('button', { name: 'Fix it' }).click();
  await expect(payments).toContainText('Healthy', { timeout: 40_000 });

  await page.getByRole('link', { name: 'Incidents' }).click();
  await page.getByRole('link', { name: /Payments API: down/ }).first().click();
  await expect(page.getByText('Down after 3 failed checks in a row')).toBeVisible();
  await expect(page.getByText('The API is replying again')).toBeVisible();
});
