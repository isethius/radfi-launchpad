import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
    createTradingWallet,
    getTradingWallet,
    checkTradingWallet,
    getTradingWalletBalance,
    getDepositAddress,
    clearWalletState,
    formatBtcBalance,
    formatTokenBalance,
} from './tradingWalletService';

// Mock radfiApi
const mockCreateTradingWallet = vi.fn();
const mockGetTradingWallet = vi.fn();
const mockGetTradingWalletBalance = vi.fn();

vi.mock('./radfiApi', () => ({
    radfiApi: {
        createTradingWallet: (params: unknown) => mockCreateTradingWallet(params),
        getTradingWallet: (address: string) => mockGetTradingWallet(address),
        getTradingWalletBalance: (address: string) => mockGetTradingWalletBalance(address),
    },
}));

// Mock logger
vi.mock('../utils/logger', () => ({
    logger: {
        log: vi.fn(),
        error: vi.fn(),
        warn: vi.fn(),
    },
}));

describe('tradingWalletService', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        clearWalletState();
    });

    afterEach(() => {
        vi.resetAllMocks();
    });

    // ============================================
    // createTradingWallet Tests
    // ============================================
    describe('createTradingWallet', () => {
        it('creates a wallet successfully', async () => {
            mockCreateTradingWallet.mockResolvedValue({
                success: true,
                data: { address: 'bc1p...wallet', publicKey: 'pubkey123' },
            });

            const result = await createTradingWallet('bc1p...user', 'pubkey123');

            expect(result.success).toBe(true);
            expect(result.wallet?.address).toBe('bc1p...wallet');
            expect(result.wallet?.created).toBe(true);
        });

        it('returns existing wallet if already created', async () => {
            mockCreateTradingWallet.mockResolvedValue({
                success: true,
                data: { address: 'bc1p...wallet', publicKey: 'pubkey123' },
            });

            // Create first
            await createTradingWallet('bc1p...user', 'pubkey123');

            // Second call should return existing
            const result = await createTradingWallet('bc1p...user', 'pubkey123');

            expect(result.success).toBe(true);
            expect(mockCreateTradingWallet).toHaveBeenCalledTimes(1); // Only called once
        });

        it('returns error on API failure', async () => {
            mockCreateTradingWallet.mockResolvedValue({
                success: false,
                error: 'API Error',
            });

            const result = await createTradingWallet('bc1p...user', 'pubkey123');

            expect(result.success).toBe(false);
            expect(result.error).toBe('API Error');
        });

        it('handles exception during creation', async () => {
            mockCreateTradingWallet.mockRejectedValue(new Error('Network error'));

            const result = await createTradingWallet('bc1p...user', 'pubkey123');

            expect(result.success).toBe(false);
            expect(result.error).toBe('Network error');
        });
    });

    // ============================================
    // getTradingWallet Tests
    // ============================================
    describe('getTradingWallet', () => {
        it('returns null when no wallet exists', () => {
            const result = getTradingWallet();
            expect(result).toBeNull();
        });

        it('returns wallet after creation', async () => {
            mockCreateTradingWallet.mockResolvedValue({
                success: true,
                data: { address: 'bc1p...wallet', publicKey: 'pubkey123' },
            });

            await createTradingWallet('bc1p...user', 'pubkey123');
            const result = getTradingWallet();

            expect(result).not.toBeNull();
            expect(result?.address).toBe('bc1p...wallet');
        });
    });

    // ============================================
    // checkTradingWallet Tests
    // ============================================
    describe('checkTradingWallet', () => {
        it('returns wallet if exists on server', async () => {
            mockGetTradingWallet.mockResolvedValue({
                success: true,
                data: {
                    address: 'bc1p...existing',
                    publicKey: 'pubkey123',
                    createdAt: '2024-01-01',
                },
            });

            const result = await checkTradingWallet('bc1p...user');

            expect(result.success).toBe(true);
            expect(result.wallet?.address).toBe('bc1p...existing');
        });

        it('returns success without wallet if none exists', async () => {
            mockGetTradingWallet.mockResolvedValue({
                success: false,
                error: 'Not found',
            });

            const result = await checkTradingWallet('bc1p...user');

            // Success true but no wallet - indicates no wallet exists
            expect(result.success).toBe(true);
            expect(result.wallet).toBeUndefined();
        });
    });

    // ============================================
    // getTradingWalletBalance Tests
    // ============================================
    describe('getTradingWalletBalance', () => {
        it('returns formatted balance', async () => {
            mockGetTradingWalletBalance.mockResolvedValue({
                success: true,
                data: {
                    btcBalance: 100000000, // 1 BTC
                    tokens: [
                        {
                            runeId: 'rune1',
                            runeName: 'TEST•TOKEN',
                            symbol: 'TEST',
                            balance: '1000000000',
                            decimals: 8,
                        },
                    ],
                },
            });

            const result = await getTradingWalletBalance('bc1p...wallet');

            expect(result.success).toBe(true);
            expect(result.balance?.btcBalanceFormatted).toBe('1 BTC');
            expect(result.balance?.tokens[0].balanceFormatted).toBe('10');
        });

        it('returns error on failure', async () => {
            mockGetTradingWalletBalance.mockResolvedValue({
                success: false,
                error: 'Balance fetch failed',
            });

            const result = await getTradingWalletBalance('bc1p...wallet');

            expect(result.success).toBe(false);
            expect(result.error).toBe('Balance fetch failed');
        });
    });

    // ============================================
    // getDepositAddress Tests
    // ============================================
    describe('getDepositAddress', () => {
        it('returns null when no wallet', () => {
            const result = getDepositAddress();
            expect(result).toBeNull();
        });

        it('returns address after wallet creation', async () => {
            mockCreateTradingWallet.mockResolvedValue({
                success: true,
                data: { address: 'bc1p...deposit', publicKey: 'pubkey123' },
            });

            await createTradingWallet('bc1p...user', 'pubkey123');
            const result = getDepositAddress();

            expect(result).toBe('bc1p...deposit');
        });
    });

    // ============================================
    // formatBtcBalance Tests
    // ============================================
    describe('formatBtcBalance', () => {
        it('formats zero as 0 BTC', () => {
            expect(formatBtcBalance(0)).toBe('0 BTC');
        });

        it('formats small amounts as sats', () => {
            expect(formatBtcBalance(1000)).toBe('1,000 sats');
        });

        it('formats 1 BTC correctly', () => {
            expect(formatBtcBalance(100000000)).toBe('1 BTC');
        });

        it('formats fractional BTC correctly', () => {
            expect(formatBtcBalance(50000000)).toBe('0.5 BTC');
        });

        it('formats large amounts correctly', () => {
            expect(formatBtcBalance(123456789012)).toBe('1234.56789012 BTC');
        });
    });

    // ============================================
    // formatTokenBalance Tests
    // ============================================
    describe('formatTokenBalance', () => {
        it('formats zero correctly', () => {
            expect(formatTokenBalance('0', 8)).toBe('0');
        });

        it('formats whole number correctly', () => {
            expect(formatTokenBalance('100000000', 8)).toBe('1');
        });

        it('formats with decimals correctly', () => {
            expect(formatTokenBalance('150000000', 8)).toBe('1.5');
        });

        it('formats large numbers with commas', () => {
            expect(formatTokenBalance('100000000000000', 8)).toBe('1,000,000');
        });

        it('handles different decimal places', () => {
            expect(formatTokenBalance('1000000', 6)).toBe('1');
            expect(formatTokenBalance('1500000', 6)).toBe('1.5');
        });
    });

    // ============================================
    // clearWalletState Tests
    // ============================================
    describe('clearWalletState', () => {
        it('clears wallet after creation', async () => {
            mockCreateTradingWallet.mockResolvedValue({
                success: true,
                data: { address: 'bc1p...wallet', publicKey: 'pubkey123' },
            });

            await createTradingWallet('bc1p...user', 'pubkey123');
            expect(getTradingWallet()).not.toBeNull();

            clearWalletState();
            expect(getTradingWallet()).toBeNull();
        });
    });
});
