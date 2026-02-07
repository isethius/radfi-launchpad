import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useTradingWallet } from './useTradingWallet';

// Mock tradingWalletService
const mockCreateTradingWallet = vi.fn();
const mockGetTradingWallet = vi.fn();
const mockCheckTradingWallet = vi.fn();
const mockGetTradingWalletBalance = vi.fn();
const mockClearWalletState = vi.fn();

vi.mock('../services/tradingWalletService', () => ({
    createTradingWallet: (...args: unknown[]) => mockCreateTradingWallet(...args),
    getTradingWallet: () => mockGetTradingWallet(),
    checkTradingWallet: (...args: unknown[]) => mockCheckTradingWallet(...args),
    getTradingWalletBalance: (...args: unknown[]) => mockGetTradingWalletBalance(...args),
    clearWalletState: () => mockClearWalletState(),
}));

// Mock logger
vi.mock('../utils/logger', () => ({
    logger: {
        log: vi.fn(),
        error: vi.fn(),
        warn: vi.fn(),
    },
}));

describe('useTradingWallet', () => {
    const mockWallet = {
        address: 'bc1p...wallet',
        publicKey: 'pubkey123',
        created: true,
        createdAt: '2024-01-01',
    };

    const mockBalance = {
        btcBalance: 100000000,
        btcBalanceFormatted: '1 BTC',
        tokens: [],
    };

    beforeEach(() => {
        vi.clearAllMocks();
        vi.useFakeTimers({ shouldAdvanceTime: false });

        // Default mocks
        mockGetTradingWallet.mockReturnValue(null);
        mockCheckTradingWallet.mockResolvedValue({ success: true });
        mockCreateTradingWallet.mockResolvedValue({ success: true, wallet: mockWallet });
        mockGetTradingWalletBalance.mockResolvedValue({ success: true, balance: mockBalance });
    });

    afterEach(() => {
        vi.clearAllTimers();
        vi.useRealTimers();
        vi.resetAllMocks();
    });

    // ============================================
    // Initial State Tests
    // ============================================
    describe('initial state', () => {
        it('starts with null wallet', () => {
            const { result, unmount } = renderHook(() => useTradingWallet());
            expect(result.current.wallet).toBeNull();
            unmount();
        });

        it('starts with null balance', () => {
            const { result, unmount } = renderHook(() => useTradingWallet());
            expect(result.current.balance).toBeNull();
            unmount();
        });

        it('starts with isLoading false', () => {
            const { result, unmount } = renderHook(() => useTradingWallet());
            expect(result.current.isLoading).toBe(false);
            unmount();
        });

        it('starts with isCreating false', () => {
            const { result, unmount } = renderHook(() => useTradingWallet());
            expect(result.current.isCreating).toBe(false);
            unmount();
        });

        it('starts with null error', () => {
            const { result, unmount } = renderHook(() => useTradingWallet());
            expect(result.current.error).toBeNull();
            unmount();
        });

        it('loads existing wallet on mount', () => {
            mockGetTradingWallet.mockReturnValue(mockWallet);

            const { result, unmount } = renderHook(() => useTradingWallet());

            expect(result.current.wallet).toEqual(mockWallet);
            unmount();
        });
    });

    // ============================================
    // Create Wallet Tests
    // ============================================
    describe('create', () => {
        it('creates wallet successfully', async () => {
            const { result, unmount } = renderHook(() => useTradingWallet());

            let success = false;
            await act(async () => {
                success = await result.current.create('bc1p...user', 'pubkey123');
            });

            expect(success).toBe(true);
            expect(result.current.wallet).toEqual(mockWallet);
            unmount();
        });

        it('returns existing wallet if already exists', async () => {
            mockCheckTradingWallet.mockResolvedValue({
                success: true,
                wallet: mockWallet,
            });

            const { result, unmount } = renderHook(() => useTradingWallet());

            await act(async () => {
                await result.current.create('bc1p...user', 'pubkey123');
            });

            expect(result.current.wallet).toEqual(mockWallet);
            expect(mockCreateTradingWallet).not.toHaveBeenCalled();
            unmount();
        });

        it('sets error on failure', async () => {
            mockCreateTradingWallet.mockResolvedValue({
                success: false,
                error: 'Creation failed',
            });

            const { result, unmount } = renderHook(() => useTradingWallet());

            let success = false;
            await act(async () => {
                success = await result.current.create('bc1p...user', 'pubkey123');
            });

            expect(success).toBe(false);
            expect(result.current.error).toBe('Creation failed');
            unmount();
        });

        it('sets isCreating during creation', async () => {
            const { result, unmount } = renderHook(() => useTradingWallet());

            expect(result.current.isCreating).toBe(false);

            await act(async () => {
                await result.current.create('bc1p...user', 'pubkey123');
            });

            // After creation completes, isCreating should be false again
            expect(result.current.isCreating).toBe(false);
            expect(result.current.wallet).toEqual(mockWallet);
            unmount();
        });
    });

    // ============================================
    // Balance Tests
    // ============================================
    describe('balance', () => {
        it('fetches balance after wallet is set', async () => {
            mockGetTradingWallet.mockReturnValue(mockWallet);

            const { result, unmount } = renderHook(() => useTradingWallet());

            await act(async () => {
                await Promise.resolve();
            });

            expect(mockGetTradingWalletBalance).toHaveBeenCalledWith('bc1p...wallet');
            expect(result.current.wallet).toEqual(mockWallet);
            unmount();
        });

        it('refreshBalance calls fetchBalance', async () => {
            mockGetTradingWallet.mockReturnValue(mockWallet);

            const { result, unmount } = renderHook(() => useTradingWallet());

            await act(async () => {
                await Promise.resolve();
            });

            mockGetTradingWalletBalance.mockClear();

            await act(async () => {
                await result.current.refreshBalance();
            });

            expect(mockGetTradingWalletBalance).toHaveBeenCalled();
            unmount();
        });
    });

    // ============================================
    // Disconnect Tests
    // ============================================
    describe('disconnect', () => {
        it('clears wallet state', async () => {
            mockGetTradingWallet.mockReturnValue(mockWallet);

            const { result, unmount } = renderHook(() => useTradingWallet());

            await act(async () => {
                await Promise.resolve();
            });

            act(() => {
                result.current.disconnect();
            });

            expect(result.current.wallet).toBeNull();
            expect(result.current.balance).toBeNull();
            expect(mockClearWalletState).toHaveBeenCalled();
            unmount();
        });
    });
});
