/**
 * Authentication Service
 *
 * Handles BIP322 message signing for RadFi authentication.
 * Uses Xverse wallet for signature generation.
 */

import Wallet, { MessageSigningProtocols } from 'sats-connect';
import { radfiApi } from './radfiApi';
import { logger } from '../utils/logger';
import type { AuthResult } from '../types';

// Message template for signing
const SIGN_MESSAGE_TEMPLATE = (timestamp: number) =>
  `Sign in to RadFi Launchpad\nTimestamp: ${timestamp}\nNonce: ${Math.random().toString(36).substring(2)}`;

/**
 * Authenticates with RadFi using BIP322 signature.
 *
 * Flow:
 * 1. Generate message with timestamp
 * 2. Request BIP322 signature from Xverse wallet
 * 3. Submit to RadFi API
 * 4. Store JWT tokens
 */
export async function authenticateWithRadFi(
  walletAddress: string,
  publicKey: string
): Promise<AuthResult> {
  logger.log('authService.ts: Starting authentication for', walletAddress.substring(0, 12) + '...');

  // Check if we have valid stored tokens
  if (radfiApi.loadTokensFromStorage() && radfiApi.isAuthenticated()) {
    logger.log('authService.ts: Using stored authentication');
    return { success: true };
  }

  // Generate message to sign
  const timestamp = Date.now();
  const message = SIGN_MESSAGE_TEMPLATE(timestamp);
  logger.log('authService.ts: Message to sign:', message);

  try {
    // Request BIP322 signature from wallet
    logger.log('authService.ts: Requesting BIP322 signature...');
    const signResult = await Wallet.request('signMessage', {
      address: walletAddress,
      message,
      protocol: MessageSigningProtocols.BIP322,
    });

    if (signResult.status !== 'success') {
      const errorMsg = signResult.error?.message || 'Signature request failed';
      logger.error('authService.ts: Signature failed:', errorMsg);
      return { success: false, error: errorMsg };
    }

    const signature = signResult.result.signature;
    logger.log('authService.ts: Signature obtained, length:', signature.length);

    // Submit to RadFi API
    logger.log('authService.ts: Submitting to RadFi API...');
    const authResult = await radfiApi.authenticate(
      message,
      signature,
      walletAddress,
      publicKey
    );

    if (authResult.success) {
      logger.log('authService.ts: Authentication successful!');
    } else {
      logger.error('authService.ts: Authentication failed:', authResult.error);
    }

    return authResult;
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Authentication failed';
    logger.error('authService.ts: Error during authentication:', errorMessage);

    // Check for user rejection
    if (errorMessage.toLowerCase().includes('reject') ||
        errorMessage.toLowerCase().includes('cancel') ||
        errorMessage.toLowerCase().includes('denied')) {
      return {
        success: false,
        error: 'Signature request was rejected. Please approve to continue.'
      };
    }

    return { success: false, error: errorMessage };
  }
}

/**
 * Signs out and clears stored tokens.
 */
export function signOut(): void {
  logger.log('authService.ts: Signing out');
  radfiApi.clearTokens();
}

/**
 * Checks if user is currently authenticated.
 */
export function isAuthenticated(): boolean {
  return radfiApi.isAuthenticated();
}

/**
 * Refreshes the access token if needed.
 */
export async function refreshTokenIfNeeded(): Promise<boolean> {
  if (radfiApi.isAuthenticated()) {
    return true;
  }

  logger.log('authService.ts: Token expired, attempting refresh...');
  const result = await radfiApi.refreshAccessToken();
  return result.success;
}
