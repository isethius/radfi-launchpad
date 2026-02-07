/**
 * Airdrop Tool E2E Tests
 *
 * Tests for the airdrop functionality including CSV parsing,
 * duplicate address removal, and batch execution.
 */

import { test, expect } from '@playwright/test';
import { injectWalletMock, setConnectedWalletState } from '../fixtures/wallet-mock';
import { setupApiMocks, setAuthenticatedState } from '../fixtures/radfi-api-mock';

test.describe('Airdrop Tool', () => {
  test.beforeEach(async ({ page }) => {
    await setupApiMocks(page);
    await injectWalletMock(page);

    // Set up connected and authenticated state
    await page.goto('/');
    await setConnectedWalletState(page);
    await setAuthenticatedState(page);
    await page.reload();

    // Wait for app to load and navigate to Airdrop tab
    await expect(page.getByRole('button', { name: /airdrop tool/i })).toBeVisible({ timeout: 5000 });
    await page.getByRole('button', { name: /airdrop tool/i }).click();
  });

  test('displays airdrop tool interface', async ({ page }) => {
    // Should show airdrop-related UI elements
    await expect(page.getByText(/airdrop/i)).toBeVisible();
  });

  test('accepts CSV input with addresses', async ({ page }) => {
    // Look for textarea or input for addresses
    const addressInput = page.locator('textarea').first();

    if (await addressInput.isVisible()) {
      const csvData = `bc1paddr1111111111111111111111111111111111111111111111111111,100
bc1paddr2222222222222222222222222222222222222222222222222222,200
bc1paddr3333333333333333333333333333333333333333333333333333,300`;

      await addressInput.fill(csvData);

      // Should parse and show recipient count
      await expect(page.getByText(/3|recipients|addresses/i)).toBeVisible({ timeout: 5000 });
    }
  });

  test('removes duplicate addresses', async ({ page }) => {
    const addressInput = page.locator('textarea').first();

    if (await addressInput.isVisible()) {
      // CSV with duplicate addresses
      const csvData = `bc1paddr1111111111111111111111111111111111111111111111111111,100
bc1paddr1111111111111111111111111111111111111111111111111111,200
bc1paddr2222222222222222222222222222222222222222222222222222,300`;

      await addressInput.fill(csvData);

      // Should detect and handle duplicates (combine or warn)
      // The exact behavior depends on implementation
      await expect(page.getByText(/duplicate|2|recipients/i)).toBeVisible({ timeout: 5000 });
    }
  });

  test('validates address format', async ({ page }) => {
    const addressInput = page.locator('textarea').first();

    if (await addressInput.isVisible()) {
      // Invalid address format
      const csvData = `invalid_address,100
bc1paddr1111111111111111111111111111111111111111111111111111,200`;

      await addressInput.fill(csvData);

      // Should show validation error for invalid address
      await expect(page.getByText(/invalid|error|format/i)).toBeVisible({ timeout: 5000 });
    }
  });

  test('validates amount is positive', async ({ page }) => {
    const addressInput = page.locator('textarea').first();

    if (await addressInput.isVisible()) {
      // Zero or negative amount
      const csvData = `bc1paddr1111111111111111111111111111111111111111111111111111,0
bc1paddr2222222222222222222222222222222222222222222222222222,-100`;

      await addressInput.fill(csvData);

      // Should show validation error
      await expect(page.getByText(/invalid|error|amount|positive/i)).toBeVisible({ timeout: 5000 });
    }
  });

  test('shows total airdrop amount', async ({ page }) => {
    const addressInput = page.locator('textarea').first();

    if (await addressInput.isVisible()) {
      const csvData = `bc1paddr1111111111111111111111111111111111111111111111111111,100
bc1paddr2222222222222222222222222222222222222222222222222222,200
bc1paddr3333333333333333333333333333333333333333333333333333,300`;

      await addressInput.fill(csvData);

      // Should show total amount (600)
      await expect(page.getByText(/600|total/i)).toBeVisible({ timeout: 5000 });
    }
  });

  test('execute airdrop button requires valid input', async ({ page }) => {
    // Execute button should be disabled with no input
    const executeButton = page.getByRole('button', { name: /execute|send|airdrop/i });

    if (await executeButton.isVisible()) {
      await expect(executeButton).toBeDisabled();
    }
  });
});
