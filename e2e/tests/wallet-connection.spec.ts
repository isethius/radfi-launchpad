/**
 * Wallet Connection E2E Tests
 *
 * Tests for Xverse wallet connection, disconnection, and persistence.
 */

import { test, expect } from '@playwright/test';
import {
  injectWalletMock,
  setConnectedWalletState,
} from '../fixtures/wallet-mock';
import { setupApiMocks, setAuthenticatedState } from '../fixtures/radfi-api-mock';

test.describe('Wallet Connection', () => {
  test.beforeEach(async ({ page }) => {
    await setupApiMocks(page);
  });

  test('shows wallet connect prompt when not connected', async ({ page }) => {
    await injectWalletMock(page);
    await page.goto('/');

    // Should show the connect wallet UI
    await expect(page.getByRole('button', { name: /connect.*wallet/i })).toBeVisible();
    await expect(page.getByText(/connect.*xverse/i)).toBeVisible();
  });

  test('shows install prompt when Xverse is not installed', async ({ page }) => {
    // Don't inject wallet mock - simulates no extension
    await page.goto('/');

    // Should show install button
    await expect(page.getByRole('button', { name: /install.*xverse/i })).toBeVisible();
  });

  test('successfully connects wallet', async ({ page }) => {
    await injectWalletMock(page);
    await page.goto('/');

    // Click connect button
    await page.getByRole('button', { name: /connect.*wallet/i }).click();

    // Should show connected state with truncated address
    await expect(page.getByText(/bc1pte.*ab/i)).toBeVisible({ timeout: 5000 });

    // Tab navigation should be visible after connection
    await expect(page.getByRole('button', { name: /create token/i })).toBeVisible();
  });

  test('handles connection rejection gracefully', async ({ page }) => {
    await injectWalletMock(page, {
      shouldReject: true,
      rejectMessage: 'User rejected the request',
    });
    await page.goto('/');

    // Click connect button
    await page.getByRole('button', { name: /connect.*wallet/i }).click();

    // Should show error message
    await expect(page.getByText(/reject/i)).toBeVisible({ timeout: 5000 });

    // Should still show connect button
    await expect(page.getByRole('button', { name: /connect.*wallet/i })).toBeVisible();
  });

  test('persists connection across page reloads', async ({ page }) => {
    await injectWalletMock(page);

    // Set up pre-connected state
    await page.goto('/');
    await setConnectedWalletState(page);
    await setAuthenticatedState(page);

    // Reload page
    await page.reload();

    // Should automatically restore connection
    await expect(page.getByText(/bc1pte.*ab/i)).toBeVisible({ timeout: 5000 });

    // Tab navigation should be visible
    await expect(page.getByRole('button', { name: /create token/i })).toBeVisible();
  });

  test('successfully disconnects wallet', async ({ page }) => {
    await injectWalletMock(page);

    // Set up pre-connected state
    await page.goto('/');
    await setConnectedWalletState(page);
    await setAuthenticatedState(page);
    await page.reload();

    // Wait for connected state
    await expect(page.getByText(/bc1pte.*ab/i)).toBeVisible({ timeout: 5000 });

    // Click disconnect button
    await page.getByRole('button', { name: /disconnect/i }).click();

    // Should return to connect wallet UI
    await expect(page.getByRole('button', { name: /connect.*wallet/i })).toBeVisible();

    // Local storage should be cleared
    const isConnected = await page.evaluate(() =>
      localStorage.getItem('radfi_wallet_connected')
    );
    expect(isConnected).toBeNull();
  });
});
