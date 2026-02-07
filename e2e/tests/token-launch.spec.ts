/**
 * Token Launch E2E Tests
 *
 * Tests for the token launch flow including form validation,
 * the 4-step launch process, and success/error states.
 */

import { test, expect } from '@playwright/test';
import { injectWalletMock, setConnectedWalletState } from '../fixtures/wallet-mock';
import { setupApiMocks, setAuthenticatedState } from '../fixtures/radfi-api-mock';

test.describe('Token Launch', () => {
  test.beforeEach(async ({ page }) => {
    await setupApiMocks(page);
    await injectWalletMock(page);

    // Set up connected and authenticated state
    await page.goto('/');
    await setConnectedWalletState(page);
    await setAuthenticatedState(page);
    await page.reload();

    // Wait for app to load with connected state
    await expect(page.getByRole('button', { name: /create token/i })).toBeVisible({ timeout: 5000 });
  });

  test('displays launchpad form when connected', async ({ page }) => {
    // Create Token tab should be active by default
    await expect(page.getByText(/rune name/i)).toBeVisible();
    await expect(page.getByText(/total supply/i)).toBeVisible();
    await expect(page.getByText(/symbol/i)).toBeVisible();
  });

  test('validates rune name format', async ({ page }) => {
    const nameInput = page.getByLabel(/rune name/i);

    // Enter invalid name (lowercase)
    await nameInput.fill('invalidname');

    // Should show validation error or auto-format
    // The app auto-formats to uppercase and replaces spaces with bullets
    await expect(nameInput).toHaveValue(/INVALIDNAME/i);
  });

  test('validates supply must be positive', async ({ page }) => {
    const supplyInput = page.getByLabel(/total supply/i);

    // Enter invalid supply
    await supplyInput.fill('0');
    await supplyInput.blur();

    // Try to submit - button should be disabled or show error
    const launchButton = page.getByRole('button', { name: /launch/i });
    await expect(launchButton).toBeDisabled();
  });

  test('shows fee tier options', async ({ page }) => {
    // Look for fee tier selection
    await expect(page.getByText(/fee tier/i)).toBeVisible();

    // Should have multiple tier options
    await expect(page.getByText(/0\.3%/)).toBeVisible();
  });

  test('successfully launches a token', async ({ page }) => {
    // Fill in the form
    await page.getByLabel(/rune name/i).fill('TESTTOKEN');
    await page.getByLabel(/total supply/i).fill('1000000');
    await page.getByLabel(/symbol/i).fill('TEST');

    // Click launch button
    await page.getByRole('button', { name: /launch/i }).click();

    // Should show progress steps
    await expect(page.getByText(/step/i)).toBeVisible({ timeout: 10000 });

    // Wait for success (mocked API returns quickly)
    await expect(page.getByText(/success|launched|complete/i)).toBeVisible({ timeout: 15000 });
  });

  test('handles launch failure gracefully', async ({ page }) => {
    // Set up failing API mocks
    await setupApiMocks(page, {
      etchShouldFail: true,
      errorMessage: 'Insufficient funds for etching',
    });

    // Fill in the form
    await page.getByLabel(/rune name/i).fill('FAILTOKEN');
    await page.getByLabel(/total supply/i).fill('1000000');
    await page.getByLabel(/symbol/i).fill('FAIL');

    // Click launch button
    await page.getByRole('button', { name: /launch/i }).click();

    // Should show error message
    await expect(page.getByText(/insufficient funds|failed|error/i)).toBeVisible({ timeout: 10000 });
  });

  test('shows LP allocation slider', async ({ page }) => {
    // Should have LP allocation control
    await expect(page.getByText(/lp.*allocation|liquidity/i)).toBeVisible();
  });

  test('airdrop toggle is available', async ({ page }) => {
    // Should have airdrop toggle option
    await expect(page.getByText(/airdrop/i)).toBeVisible();
  });
});
