/**
 * Wallet Service - Xverse Integration for RadFi Launchpad
 *
 * Handles Xverse wallet connection and PSBT signing for Bitcoin L1 operations.
 * Adapted from YenTecSolutions wallet service.
 */

import Wallet, { AddressPurpose, setDefaultProvider } from 'sats-connect';
import { logger } from '../utils/logger';
import type { ConnectedWallet, WalletAccount } from '../types';

// Xverse provider ID - forces connection to Xverse
const XVERSE_PROVIDER_ID = "XverseProviders.BitcoinProvider";

// ============================================
// Wallet State
// ============================================

let walletState: ConnectedWallet = {
  paymentAddress: '',
  ordinalsAddress: '',
  publicKey: '',
  connected: false,
};

// ============================================
// Provider Detection
// ============================================

/**
 * Checks if Xverse wallet extension is available.
 */
function isXverseProviderAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return Boolean((window as any).XverseProviders?.BitcoinProvider);
}

/**
 * Wait for Xverse wallet provider to be injected.
 */
async function waitForProvider(timeout = 3000): Promise<boolean> {
  const startTime = Date.now();

  while (Date.now() - startTime < timeout) {
    if (isXverseProviderAvailable()) {
      return true;
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  return false;
}

// ============================================
// Public Functions
// ============================================

/**
 * Checks if Xverse wallet is installed.
 */
export function isXverseInstalled(): boolean {
  const has = isXverseProviderAvailable();
  logger.log('walletService.ts: Xverse provider check:', has);
  return has;
}

/**
 * Opens Xverse download page.
 */
export function openXverseDownload(): void {
  logger.log('walletService.ts: Opening Xverse download page');
  window.open('https://www.xverse.app/download', '_blank');
}

/**
 * Connects to Xverse wallet.
 * Requests both payment (native segwit) and ordinals (taproot) addresses.
 */
export async function connectWallet(): Promise<ConnectedWallet> {
  logger.log('walletService.ts: Initiating wallet connection...');

  // Wait for provider
  const providerAvailable = await waitForProvider();

  if (!providerAvailable) {
    logger.warn('walletService.ts: Xverse wallet not detected');
    throw new Error('Please install Xverse wallet to continue. Download at xverse.app/download');
  }

  try {
    // Force Xverse wallet specifically
    logger.log('walletService.ts: Setting default provider to Xverse...');
    setDefaultProvider(XVERSE_PROVIDER_ID);

    logger.log('walletService.ts: Calling Wallet.request(getAccounts)...');

    const response = await Wallet.request('getAccounts', {
      purposes: [AddressPurpose.Payment, AddressPurpose.Ordinals],
      message: 'RadFi Launchpad requests access to your wallet',
    });

    logger.log('walletService.ts: Wallet response status:', response.status);

    if (response.status === 'success') {
      const accounts = response.result as WalletAccount[];
      logger.log('walletService.ts: Received accounts:', accounts?.length || 0);

      // Find payment and ordinals addresses
      const paymentAccount = accounts.find(acc => acc.purpose === AddressPurpose.Payment);
      const ordinalsAccount = accounts.find(acc => acc.purpose === AddressPurpose.Ordinals);

      if (!paymentAccount || !ordinalsAccount) {
        throw new Error('Could not retrieve wallet addresses. Please approve the connection request.');
      }

      logger.log('walletService.ts: Payment:', paymentAccount.address.substring(0, 12) + '...');
      logger.log('walletService.ts: Taproot:', ordinalsAccount.address.substring(0, 12) + '...');

      walletState = {
        paymentAddress: paymentAccount.address,
        ordinalsAddress: ordinalsAccount.address,
        publicKey: ordinalsAccount.publicKey,
        connected: true,
      };

      // Persist connection state
      localStorage.setItem('radfi_wallet_connected', 'true');
      localStorage.setItem('radfi_ordinals_address', ordinalsAccount.address);
      localStorage.setItem('radfi_payment_address', paymentAccount.address);
      localStorage.setItem('radfi_public_key', ordinalsAccount.publicKey);

      return walletState;
    } else {
      const errorCode = response.error?.code;
      const errorMsg = response.error?.message || 'Unknown error';

      logger.error('walletService.ts: Connection failed - Code:', errorCode, 'Message:', errorMsg);

      if (errorCode === 4001 || errorMsg.toLowerCase().includes('reject')) {
        throw new Error('Connection request was rejected. Please try again and approve in Xverse.');
      }

      throw new Error(errorMsg);
    }
  } catch (error: unknown) {
    logger.error('walletService.ts: Connection error:', error);

    const errorMsg = error instanceof Error ? error.message.toLowerCase() : '';
    if (errorMsg.includes('reject') || errorMsg.includes('cancel') || errorMsg.includes('denied')) {
      throw new Error('Connection cancelled. Please approve the connection request in your wallet.');
    }

    throw new Error(error instanceof Error ? error.message : 'Failed to connect wallet');
  }
}

/**
 * Attempts to restore wallet connection from storage.
 */
export function restoreWalletConnection(): ConnectedWallet | null {
  const connected = localStorage.getItem('radfi_wallet_connected');
  if (connected !== 'true') return null;

  const ordinalsAddress = localStorage.getItem('radfi_ordinals_address');
  const paymentAddress = localStorage.getItem('radfi_payment_address');
  const publicKey = localStorage.getItem('radfi_public_key');

  if (ordinalsAddress && paymentAddress && publicKey) {
    walletState = {
      paymentAddress,
      ordinalsAddress,
      publicKey,
      connected: true,
    };
    logger.log('walletService.ts: Restored wallet connection from storage');
    return walletState;
  }

  return null;
}

/**
 * Disconnects the wallet.
 */
export function disconnectWallet(): void {
  logger.log('walletService.ts: Disconnecting wallet');
  walletState = {
    paymentAddress: '',
    ordinalsAddress: '',
    publicKey: '',
    connected: false,
  };

  localStorage.removeItem('radfi_wallet_connected');
  localStorage.removeItem('radfi_ordinals_address');
  localStorage.removeItem('radfi_payment_address');
  localStorage.removeItem('radfi_public_key');
}

/**
 * Returns current wallet state.
 */
export function getWalletState(): ConnectedWallet {
  return { ...walletState };
}

/**
 * Checks if wallet is connected.
 */
export function isWalletConnected(): boolean {
  return walletState.connected;
}

// ============================================
// PSBT Signing
// ============================================

/**
 * Signs a PSBT using the connected wallet.
 *
 * @param psbtBase64 - Base64 encoded PSBT
 * @param inputsToSign - Array of input indices to sign
 * @returns Signed PSBT in base64
 */
export async function signPsbt(
  psbtBase64: string,
  inputsToSign: number[]
): Promise<string> {
  logger.log('walletService.ts: Signing PSBT...');
  logger.log('walletService.ts: Inputs to sign:', inputsToSign);

  if (!walletState.connected) {
    throw new Error('Wallet not connected');
  }

  try {
    const response = await Wallet.request('signPsbt', {
      psbt: psbtBase64,
      signInputs: {
        [walletState.ordinalsAddress]: inputsToSign,
      },
      broadcast: false,
    });

    if (response.status === 'success') {
      logger.log('walletService.ts: PSBT signed successfully');
      return response.result.psbt;
    } else {
      const errorMsg = response.error?.message || 'PSBT signing failed';
      logger.error('walletService.ts: PSBT signing failed:', errorMsg);
      throw new Error(errorMsg);
    }
  } catch (error: unknown) {
    logger.error('walletService.ts: Error signing PSBT:', error);
    throw error;
  }
}

/**
 * Signs and broadcasts a PSBT.
 */
export async function signAndBroadcastPsbt(
  psbtBase64: string,
  inputsToSign: number[]
): Promise<string> {
  logger.log('walletService.ts: Signing and broadcasting PSBT...');

  if (!walletState.connected) {
    throw new Error('Wallet not connected');
  }

  try {
    const response = await Wallet.request('signPsbt', {
      psbt: psbtBase64,
      signInputs: {
        [walletState.ordinalsAddress]: inputsToSign,
      },
      broadcast: true,
    });

    if (response.status === 'success') {
      logger.log('walletService.ts: Transaction broadcast, txid:', response.result.txid);
      return response.result.txid || response.result.psbt;
    } else {
      const errorMsg = response.error?.message || 'Transaction failed';
      logger.error('walletService.ts: Transaction failed:', errorMsg);
      throw new Error(errorMsg);
    }
  } catch (error: unknown) {
    logger.error('walletService.ts: Error broadcasting transaction:', error);
    throw error;
  }
}

// ============================================
// Utility Functions
// ============================================

/**
 * Truncates an address for display.
 */
export function truncateAddress(address: string, chars: number = 6): string {
  if (!address) return '';
  if (address.length <= chars * 2 + 3) return address;
  return `${address.substring(0, chars)}...${address.substring(address.length - chars)}`;
}

/**
 * Validates a Taproot address format.
 */
export function isTaprootAddress(address: string): boolean {
  const taprootRegex = /^bc1p[ac-hj-np-z02-9]{58}$/i;
  return taprootRegex.test(address);
}

/**
 * Validates a Native Segwit address format.
 */
export function isNativeSegwitAddress(address: string): boolean {
  const segwitRegex = /^bc1q[ac-hj-np-z02-9]{38,58}$/i;
  return segwitRegex.test(address);
}
