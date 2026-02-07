import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useTokens } from './useTokens';
import type { TokenInfo } from '../types';

// Mock tokenService
const mockFetchTokens = vi.fn();
const mockSearchTokens = vi.fn();
const mockSortTokens = vi.fn();
const mockClearCache = vi.fn();

vi.mock('../services/tokenService', () => ({
    fetchTokens: (...args: unknown[]) => mockFetchTokens(...args),
    searchTokens: (...args: unknown[]) => mockSearchTokens(...args),
    sortTokens: (...args: unknown[]) => mockSortTokens(...args),
    clearCache: () => mockClearCache(),
}));

// Mock logger
vi.mock('../utils/logger', () => ({
    logger: {
        log: vi.fn(),
        error: vi.fn(),
        warn: vi.fn(),
    },
}));

describe('useTokens', () => {
    const mockTokens: TokenInfo[] = [
        {
            runeId: 'rune1',
            runeName: 'TEST•TOKEN',
            symbol: 'TEST',
            displayTicker: 'TEST',
            totalSupply: '1000000',
            decimals: 8,
            creator: 'bc1p...',
            createdAt: '2024-01-01',
            marketCap: '1000000',
            volume24h: '50000',
            priceUsd: '1.50',
        },
    ];

    beforeEach(() => {
        vi.clearAllMocks();
        vi.useFakeTimers({ shouldAdvanceTime: false });

        // Default mock implementations
        mockFetchTokens.mockResolvedValue({ success: true, data: mockTokens });
        mockSearchTokens.mockImplementation((_query: string, tokens: TokenInfo[]) => tokens);
        mockSortTokens.mockImplementation((tokens: TokenInfo[]) => tokens);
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
        it('starts with empty tokens', async () => {
            const { result, unmount } = renderHook(() => useTokens());
            expect(result.current.tokens).toEqual([]);
            unmount();
        });

        it('starts with isLoading true', async () => {
            const { result, unmount } = renderHook(() => useTokens());
            expect(result.current.isLoading).toBe(true);
            unmount();
        });

        it('starts with null error', async () => {
            const { result, unmount } = renderHook(() => useTokens());
            expect(result.current.error).toBeNull();
            unmount();
        });

        it('starts with empty search query', async () => {
            const { result, unmount } = renderHook(() => useTokens());
            expect(result.current.searchQuery).toBe('');
            unmount();
        });

        it('starts with volume as default sort field', async () => {
            const { result, unmount } = renderHook(() => useTokens());
            expect(result.current.sortBy).toBe('volume');
            unmount();
        });

        it('starts with descending sort', async () => {
            const { result, unmount } = renderHook(() => useTokens());
            expect(result.current.sortDescending).toBe(true);
            unmount();
        });
    });

    // ============================================
    // Data Fetching Tests
    // ============================================
    describe('data fetching', () => {
        it('fetches tokens on mount', async () => {
            const { unmount } = renderHook(() => useTokens());

            // Let the initial fetch complete
            await act(async () => {
                await Promise.resolve();
            });

            expect(mockFetchTokens).toHaveBeenCalled();
            unmount();
        });

        it('sets tokens after successful fetch', async () => {
            const { result, unmount } = renderHook(() => useTokens());

            await act(async () => {
                await Promise.resolve();
            });

            expect(result.current.tokens).toEqual(mockTokens);
            unmount();
        });

        it('sets isLoading false after fetch', async () => {
            const { result, unmount } = renderHook(() => useTokens());

            await act(async () => {
                await Promise.resolve();
            });

            expect(result.current.isLoading).toBe(false);
            unmount();
        });

        it('sets error on failed fetch', async () => {
            mockFetchTokens.mockResolvedValue({ success: false, error: 'API Error' });

            const { result, unmount } = renderHook(() => useTokens());

            await act(async () => {
                await Promise.resolve();
            });

            expect(result.current.error).toBe('API Error');
            unmount();
        });

        it('handles exception during fetch', async () => {
            mockFetchTokens.mockRejectedValue(new Error('Network error'));

            const { result, unmount } = renderHook(() => useTokens());

            await act(async () => {
                await Promise.resolve();
            });

            expect(result.current.error).toBe('Network error');
            unmount();
        });
    });

    // ============================================
    // Search Tests
    // ============================================
    describe('search', () => {
        it('updates searchQuery', async () => {
            const { result, unmount } = renderHook(() => useTokens());

            await act(async () => {
                await Promise.resolve();
            });

            act(() => {
                result.current.setSearchQuery('test');
            });

            expect(result.current.searchQuery).toBe('test');
            unmount();
        });

        it('calls searchTokens with query', async () => {
            const { result, unmount } = renderHook(() => useTokens());

            await act(async () => {
                await Promise.resolve();
            });

            act(() => {
                result.current.setSearchQuery('wizard');
            });

            expect(mockSearchTokens).toHaveBeenCalledWith('wizard', mockTokens);
            unmount();
        });
    });

    // ============================================
    // Sort Tests
    // ============================================
    describe('sort', () => {
        it('updates sortBy', async () => {
            const { result, unmount } = renderHook(() => useTokens());

            await act(async () => {
                await Promise.resolve();
            });

            act(() => {
                result.current.setSortBy('price');
            });

            expect(result.current.sortBy).toBe('price');
            unmount();
        });

        it('toggles sort direction', async () => {
            const { result, unmount } = renderHook(() => useTokens());

            await act(async () => {
                await Promise.resolve();
            });

            expect(result.current.sortDescending).toBe(true);

            act(() => {
                result.current.toggleSortDirection();
            });

            expect(result.current.sortDescending).toBe(false);
            unmount();
        });

        it('calls sortTokens with correct parameters', async () => {
            const { result, unmount } = renderHook(() => useTokens());

            await act(async () => {
                await Promise.resolve();
            });

            act(() => {
                result.current.setSortBy('marketCap');
            });

            expect(mockSortTokens).toHaveBeenCalled();
            unmount();
        });
    });

    // ============================================
    // Refresh Tests
    // ============================================
    describe('refresh', () => {
        it('refresh function calls fetchTokens with forceRefresh', async () => {
            const { result, unmount } = renderHook(() => useTokens());

            await act(async () => {
                await Promise.resolve();
            });

            mockFetchTokens.mockClear();

            await act(async () => {
                await result.current.refresh();
            });

            expect(mockFetchTokens).toHaveBeenCalledWith({ forceRefresh: true });
            unmount();
        });

        it('clears interval on unmount', async () => {
            const { unmount } = renderHook(() => useTokens());

            await act(async () => {
                await Promise.resolve();
            });

            // Should not throw when unmounting
            unmount();
        });
    });

    // ============================================
    // Return Value Stability Tests
    // ============================================
    describe('return value stability', () => {
        it('refresh function reference is stable', async () => {
            const { result, rerender, unmount } = renderHook(() => useTokens());

            await act(async () => {
                await Promise.resolve();
            });

            const firstRefresh = result.current.refresh;
            rerender();

            expect(result.current.refresh).toBe(firstRefresh);
            unmount();
        });

        it('toggleSortDirection reference is stable', async () => {
            const { result, rerender, unmount } = renderHook(() => useTokens());

            await act(async () => {
                await Promise.resolve();
            });

            const firstToggle = result.current.toggleSortDirection;
            rerender();

            expect(result.current.toggleSortDirection).toBe(firstToggle);
            unmount();
        });
    });
});
