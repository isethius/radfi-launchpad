/**
 * Xverse Wallet Mock for Playwright E2E Tests
 *
 * Injects a mock XverseProviders.BitcoinProvider into the page
 * to simulate wallet interactions without a real wallet extension.
 */

import { Page } from '@playwright/test';

export interface MockWalletOptions {
  paymentAddress?: string;
  ordinalsAddress?: string;
  publicKey?: string;
  shouldReject?: boolean;
  rejectMessage?: string;
}

const DEFAULT_MOCK_WALLET = {
  paymentAddress: 'bc1qtest1234567890abcdef1234567890abcdef12',
  ordinalsAddress: 'bc1ptest1234567890abcdef1234567890abcdef1234567890abcdef1234ab',
  publicKey: '02' + '0'.repeat(64),
};

/**
 * Injects the Xverse wallet mock into the page.
 */
export async function injectWalletMock(
  page: Page,
  options: MockWalletOptions = {}
): Promise<void> {
  const config = { ...DEFAULT_MOCK_WALLET, ...options };

  await page.addInitScript((cfg) => {
    // Mock sats-connect Wallet.request
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const mockRequest = async (method: string, _params?: unknown) => {
      // Simulate network delay
      await new Promise((resolve) => setTimeout(resolve, 100));

      if (cfg.shouldReject) {
        return {
          status: 'error',
          error: {
            code: 4001,
            message: cfg.rejectMessage || 'User rejected the request',
          },
        };
      }

      switch (method) {
        case 'getAccounts':
          return {
            status: 'success',
            result: [
              {
                address: cfg.paymentAddress,
                publicKey: cfg.publicKey,
                purpose: 'payment',
              },
              {
                address: cfg.ordinalsAddress,
                publicKey: cfg.publicKey,
                purpose: 'ordinals',
              },
            ],
          };

        case 'signPsbt':
          return {
            status: 'success',
            result: {
              psbt: 'signed_psbt_base64_mock',
              txid: 'mocktxid1234567890abcdef1234567890abcdef1234567890abcdef1234567890ab',
            },
          };

        case 'signMessage':
          return {
            status: 'success',
            result: {
              signature: 'mock_bip322_signature_base64',
              address: cfg.ordinalsAddress,
            },
          };

        default:
          return {
            status: 'error',
            error: {
              code: -32601,
              message: `Method ${method} not supported`,
            },
          };
      }
    };

    // Inject XverseProviders
    (window as unknown as Record<string, unknown>).XverseProviders = {
      BitcoinProvider: {
        request: mockRequest,
      },
    };
  }, config);
}

/**
 * Removes the wallet mock from the page.
 */
export async function removeWalletMock(page: Page): Promise<void> {
  await page.evaluate(() => {
    delete (window as unknown as Record<string, unknown>).XverseProviders;
  });
}

/**
 * Sets up localStorage to simulate a previously connected wallet.
 */
export async function setConnectedWalletState(
  page: Page,
  options: MockWalletOptions = {}
): Promise<void> {
  const config = { ...DEFAULT_MOCK_WALLET, ...options };

  await page.evaluate((cfg) => {
    localStorage.setItem('radfi_wallet_connected', 'true');
    localStorage.setItem('radfi_ordinals_address', cfg.ordinalsAddress!);
    localStorage.setItem('radfi_payment_address', cfg.paymentAddress!);
    localStorage.setItem('radfi_public_key', cfg.publicKey!);
  }, config);
}

/**
 * Clears wallet connection state from localStorage.
 */
export async function clearWalletState(page: Page): Promise<void> {
  await page.evaluate(() => {
    localStorage.removeItem('radfi_wallet_connected');
    localStorage.removeItem('radfi_ordinals_address');
    localStorage.removeItem('radfi_payment_address');
    localStorage.removeItem('radfi_public_key');
  });
}

export { DEFAULT_MOCK_WALLET };
