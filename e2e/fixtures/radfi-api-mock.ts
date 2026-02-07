/**
 * RadFi API Mock for Playwright E2E Tests
 *
 * Uses Playwright's route interception to mock RadFi API responses.
 */

import { Page, Route } from '@playwright/test';

const RADFI_API_BASE = 'https://staging.api.radfi.co';

export interface MockApiOptions {
  authShouldFail?: boolean;
  etchShouldFail?: boolean;
  errorMessage?: string;
}

/**
 * Sets up API route interception for RadFi API calls.
 */
export async function setupApiMocks(
  page: Page,
  options: MockApiOptions = {}
): Promise<void> {
  // Mock authentication endpoint
  await page.route(`${RADFI_API_BASE}/api/auth/authenticate`, async (route: Route) => {
    if (options.authShouldFail) {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({
          error: options.errorMessage || 'Authentication failed',
        }),
      });
    } else {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            accessToken: 'mock_access_token_12345',
            refreshToken: 'mock_refresh_token_67890',
            expiresIn: 600,
          },
        }),
      });
    }
  });

  // Mock token refresh endpoint
  await page.route(`${RADFI_API_BASE}/api/auth/refresh`, async (route: Route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          accessToken: 'mock_refreshed_access_token',
          refreshToken: 'mock_refreshed_refresh_token',
          expiresIn: 600,
        },
      }),
    });
  });

  // Mock get etch address endpoint
  await page.route(`${RADFI_API_BASE}/api/etch/get-etch-address*`, async (route: Route) => {
    if (options.etchShouldFail) {
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({
          error: options.errorMessage || 'Failed to get etch address',
        }),
      });
    } else {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            etchAddress: 'bc1petchaddress1234567890abcdef1234567890abcdef1234567890abc',
            commitFee: 5000,
          },
        }),
      });
    }
  });

  // Mock commit transaction endpoint
  await page.route(`${RADFI_API_BASE}/api/etch/commit-tx`, async (route: Route) => {
    if (options.etchShouldFail) {
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({
          error: options.errorMessage || 'Failed to build commit transaction',
        }),
      });
    } else {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            psbt: 'base64_psbt_mock_commit_transaction',
            inputsToSign: [0, 1],
          },
        }),
      });
    }
  });

  // Mock submit etching endpoint
  await page.route(`${RADFI_API_BASE}/api/etch/submit-etching`, async (route: Route) => {
    if (options.etchShouldFail) {
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({
          error: options.errorMessage || 'Failed to submit etching',
        }),
      });
    } else {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            runeId: '840000:123',
            txId: 'mocktxid1234567890abcdef1234567890abcdef1234567890abcdef1234567890ab',
            runeName: 'MOCKRUNE',
          },
        }),
      });
    }
  });

  // Mock get etched runes endpoint
  await page.route(`${RADFI_API_BASE}/api/etch/runes*`, async (route: Route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [
          {
            runeId: '840000:123',
            name: 'MOCKRUNE',
            symbol: 'MR',
            supply: '1000000000',
            decimals: 8,
          },
        ],
      }),
    });
  });

  // Mock top holders endpoint
  await page.route(`${RADFI_API_BASE}/api/etch/top-holders*`, async (route: Route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [
          {
            address: 'bc1pholder1111111111111111111111111111111111111111111111111111',
            balance: '500000000',
            percentage: 50,
          },
          {
            address: 'bc1pholder2222222222222222222222222222222222222222222222222222',
            balance: '300000000',
            percentage: 30,
          },
        ],
      }),
    });
  });

  // Mock mempool fees endpoint
  await page.route(`${RADFI_API_BASE}/api/transactions/mempool-fee`, async (route: Route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          fastestFee: 50,
          halfHourFee: 40,
          hourFee: 30,
          economyFee: 20,
          minimumFee: 10,
        },
      }),
    });
  });

  // Mock build reward transaction endpoint
  await page.route(`${RADFI_API_BASE}/api/etch/build-get-reward-tx`, async (route: Route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          psbt: 'base64_psbt_mock_reward_transaction',
          inputsToSign: [0],
        },
      }),
    });
  });

  // Mock sign and broadcast endpoint
  await page.route(`${RADFI_API_BASE}/api/transactions/sign`, async (route: Route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          txId: 'mocktxid_broadcast_1234567890abcdef1234567890abcdef1234567890ab',
          confirmed: false,
        },
      }),
    });
  });
}

/**
 * Clears all API route interceptions.
 */
export async function clearApiMocks(page: Page): Promise<void> {
  await page.unroute(`${RADFI_API_BASE}/**`);
}

/**
 * Sets up authenticated state in localStorage.
 */
export async function setAuthenticatedState(page: Page): Promise<void> {
  await page.evaluate(() => {
    const expiresAt = Date.now() + 600 * 1000; // 10 minutes from now
    localStorage.setItem('radfi_access_token', 'mock_access_token_12345');
    localStorage.setItem('radfi_refresh_token', 'mock_refresh_token_67890');
    localStorage.setItem('radfi_token_expires', expiresAt.toString());
  });
}

/**
 * Clears authentication state from localStorage.
 */
export async function clearAuthState(page: Page): Promise<void> {
  await page.evaluate(() => {
    localStorage.removeItem('radfi_access_token');
    localStorage.removeItem('radfi_refresh_token');
    localStorage.removeItem('radfi_token_expires');
  });
}
