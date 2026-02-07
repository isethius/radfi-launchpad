/**
 * Trading Wallet Service
 *
 * Handles creation and management of RadFi trading wallets (2-of-2 multisig).
 * These wallets are used for Volume Bot and Market Maker operations.
 */

import { logger } from '../utils/logger';
import { radfiApi } from './radfiApi';

// ============================================
// Types
// ============================================

export interface TradingWalletBalance {
    btcBalance: number;          // BTC balance in satoshis
    btcBalanceFormatted: string; // Human-readable BTC
    tokens: TokenBalance[];
}

export interface TokenBalance {
    runeId: string;
    runeName: string;
    symbol: string;
    balance: string;             // Token amount in base units
    balanceFormatted: string;    // Human-readable amount
}

export interface TradingWallet {
    address: string;             // Deposit address
    publicKey: string;           // User's public key in the multisig
    created: boolean;
    createdAt?: string;
}

export interface CreateWalletResult {
    success: boolean;
    wallet?: TradingWallet;
    error?: string;
}

export interface BalanceResult {
    success: boolean;
    balance?: TradingWalletBalance;
    error?: string;
}

// ============================================
// State
// ============================================

interface TradingWalletState {
    wallet: TradingWallet | null;
    isCreating: boolean;
}

const state: TradingWalletState = {
    wallet: null,
    isCreating: false,
};

// ============================================
// Service Functions
// ============================================

/**
 * Creates a new trading wallet with RadFi (2-of-2 multisig).
 * This creates a wallet where the user and RadFi each hold one key.
 */
export async function createTradingWallet(
    userAddress: string,
    userPublicKey: string
): Promise<CreateWalletResult> {
    if (state.isCreating) {
        return { success: false, error: 'Wallet creation already in progress' };
    }

    if (state.wallet?.created) {
        return { success: true, wallet: state.wallet };
    }

    state.isCreating = true;
    logger.log('tradingWalletService.ts: Creating trading wallet...');

    try {
        const result = await radfiApi.createTradingWallet({
            userAddress,
            userPublicKey,
        });

        if (!result.success || !result.data) {
            return { success: false, error: result.error || 'Failed to create trading wallet' };
        }

        state.wallet = {
            address: result.data.address,
            publicKey: userPublicKey,
            created: true,
            createdAt: new Date().toISOString(),
        };

        logger.log('tradingWalletService.ts: Trading wallet created:', state.wallet.address);
        return { success: true, wallet: state.wallet };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        logger.error('tradingWalletService.ts: Error creating wallet:', errorMessage);
        return { success: false, error: errorMessage };
    } finally {
        state.isCreating = false;
    }
}

/**
 * Gets the current trading wallet state.
 */
export function getTradingWallet(): TradingWallet | null {
    return state.wallet;
}

/**
 * Checks if a trading wallet exists for the user.
 */
export async function checkTradingWallet(userAddress: string): Promise<CreateWalletResult> {
    logger.log('tradingWalletService.ts: Checking for existing wallet...');

    try {
        const result = await radfiApi.getTradingWallet(userAddress);

        if (result.success && result.data) {
            state.wallet = {
                address: result.data.address,
                publicKey: result.data.publicKey || '',
                created: true,
                createdAt: result.data.createdAt,
            };
            return { success: true, wallet: state.wallet };
        }

        // No wallet exists
        return { success: true, wallet: undefined };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        return { success: false, error: errorMessage };
    }
}

/**
 * Gets the balance of the trading wallet.
 */
export async function getTradingWalletBalance(walletAddress: string): Promise<BalanceResult> {
    logger.log('tradingWalletService.ts: Fetching wallet balance...');

    try {
        const result = await radfiApi.getTradingWalletBalance(walletAddress);

        if (!result.success || !result.data) {
            return { success: false, error: result.error || 'Failed to fetch balance' };
        }

        const balance: TradingWalletBalance = {
            btcBalance: result.data.btcBalance,
            btcBalanceFormatted: formatBtcBalance(result.data.btcBalance),
            tokens: result.data.tokens.map((t: { runeId: string; runeName: string; symbol: string; balance: string; decimals: number }) => ({
                runeId: t.runeId,
                runeName: t.runeName,
                symbol: t.symbol,
                balance: t.balance,
                balanceFormatted: formatTokenBalance(t.balance, t.decimals),
            })),
        };

        logger.log('tradingWalletService.ts: Balance fetched:', balance.btcBalanceFormatted);
        return { success: true, balance };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        return { success: false, error: errorMessage };
    }
}

/**
 * Generates a deposit address for the trading wallet.
 */
export function getDepositAddress(): string | null {
    return state.wallet?.address || null;
}

/**
 * Clears the local wallet state.
 */
export function clearWalletState(): void {
    state.wallet = null;
    logger.log('tradingWalletService.ts: Wallet state cleared');
}

// ============================================
// Formatters
// ============================================

/**
 * Formats satoshi balance to BTC string.
 */
export function formatBtcBalance(satoshis: number): string {
    const btc = satoshis / 100_000_000;
    if (btc === 0) return '0 BTC';
    if (btc < 0.0001) return `${satoshis.toLocaleString()} sats`;
    return `${btc.toFixed(8).replace(/\.?0+$/, '')} BTC`;
}

/**
 * Formats token balance with decimals.
 */
export function formatTokenBalance(balance: string, decimals: number): string {
    const num = BigInt(balance);
    if (num === BigInt(0)) return '0';

    const divisor = BigInt(10 ** decimals);
    const whole = num / divisor;
    const remainder = num % divisor;

    if (remainder === BigInt(0)) {
        return whole.toLocaleString();
    }

    const decimalStr = remainder.toString().padStart(decimals, '0').replace(/0+$/, '');
    return `${whole.toLocaleString()}.${decimalStr}`;
}
