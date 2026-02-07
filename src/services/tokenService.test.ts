import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
    fetchTokens,
    getTokenDetails,
    searchTokens,
    sortTokens,
    formatPrice,
    formatLargeNumber,
    clearCache,
    isCacheValid,
} from './tokenService';
import type { TokenInfo } from '../types';

// Mock radfiApi
const mockGetTokens = vi.fn();
const mockGetTokenDetails = vi.fn();

vi.mock('./radfiApi', () => ({
    radfiApi: {
        getTokens: () => mockGetTokens(),
        getTokenDetails: (runeId: string) => mockGetTokenDetails(runeId),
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

describe('tokenService', () => {
    const mockTokens: TokenInfo[] = [
        {
            runeId: 'rune1',
            runeName: 'BITCOIN•WIZARD',
            symbol: 'WIZARD',
            displayTicker: 'WIZARD',
            totalSupply: '1000000',
            decimals: 8,
            creator: 'bc1p...',
            createdAt: '2024-01-01',
            marketCap: '1000000',
            volume24h: '50000',
            priceUsd: '1.50',
        },
        {
            runeId: 'rune2',
            runeName: 'MAGIC•RUNE',
            symbol: 'MAGIC',
            displayTicker: 'MAGIC',
            totalSupply: '500000',
            decimals: 8,
            creator: 'bc1p...',
            createdAt: '2024-01-02',
            marketCap: '500000',
            volume24h: '100000',
            priceUsd: '0.50',
        },
        {
            runeId: 'rune3',
            runeName: 'ALPHA•TOKEN',
            symbol: 'ALPHA',
            displayTicker: 'ALPHA',
            totalSupply: '2000000',
            decimals: 8,
            creator: 'bc1p...',
            createdAt: '2024-01-03',
            marketCap: '2000000',
            volume24h: '25000',
            priceUsd: '0.005',
        },
    ];

    beforeEach(() => {
        vi.clearAllMocks();
        clearCache(); // Reset cache between tests
    });

    afterEach(() => {
        vi.resetAllMocks();
    });

    // ============================================
    // fetchTokens Tests
    // ============================================
    describe('fetchTokens', () => {
        it('fetches tokens from API on first call', async () => {
            mockGetTokens.mockResolvedValue({ success: true, data: mockTokens });

            const result = await fetchTokens();

            expect(result.success).toBe(true);
            expect(result.data).toEqual(mockTokens);
            expect(mockGetTokens).toHaveBeenCalledTimes(1);
        });

        it('returns cached tokens on subsequent calls', async () => {
            mockGetTokens.mockResolvedValue({ success: true, data: mockTokens });

            // First call - fetches from API
            await fetchTokens();
            // Second call - should use cache
            const result = await fetchTokens();

            expect(result.success).toBe(true);
            expect(result.data).toEqual(mockTokens);
            expect(mockGetTokens).toHaveBeenCalledTimes(1); // Only called once
        });

        it('force refresh bypasses cache', async () => {
            mockGetTokens.mockResolvedValue({ success: true, data: mockTokens });

            await fetchTokens();
            await fetchTokens({ forceRefresh: true });

            expect(mockGetTokens).toHaveBeenCalledTimes(2);
        });

        it('returns error on API failure', async () => {
            mockGetTokens.mockResolvedValue({ success: false, error: 'API Error' });

            const result = await fetchTokens();

            expect(result.success).toBe(false);
            expect(result.error).toBe('API Error');
        });

        it('handles exception during fetch', async () => {
            mockGetTokens.mockRejectedValue(new Error('Network error'));

            const result = await fetchTokens();

            expect(result.success).toBe(false);
            expect(result.error).toBe('Network error');
        });
    });

    // ============================================
    // getTokenDetails Tests
    // ============================================
    describe('getTokenDetails', () => {
        it('returns token from cache if available', async () => {
            mockGetTokens.mockResolvedValue({ success: true, data: mockTokens });

            // Populate cache
            await fetchTokens();

            const result = await getTokenDetails('rune1');

            expect(result.success).toBe(true);
            expect(result.data?.runeId).toBe('rune1');
            expect(mockGetTokenDetails).not.toHaveBeenCalled();
        });

        it('fetches from API if not in cache', async () => {
            mockGetTokenDetails.mockResolvedValue({ success: true, data: mockTokens[0] });

            const result = await getTokenDetails('rune1');

            expect(result.success).toBe(true);
            expect(mockGetTokenDetails).toHaveBeenCalledWith('rune1');
        });

        it('returns error on failure', async () => {
            mockGetTokenDetails.mockResolvedValue({ success: false, error: 'Not found' });

            const result = await getTokenDetails('nonexistent');

            expect(result.success).toBe(false);
            expect(result.error).toBe('Not found');
        });
    });

    // ============================================
    // searchTokens Tests
    // ============================================
    describe('searchTokens', () => {
        it('returns all tokens when query is empty', () => {
            const result = searchTokens('', mockTokens);
            expect(result).toHaveLength(mockTokens.length);
        });

        it('filters by runeName', () => {
            const result = searchTokens('wizard', mockTokens);
            expect(result).toHaveLength(1);
            expect(result[0].runeName).toBe('BITCOIN•WIZARD');
        });

        it('filters by symbol', () => {
            const result = searchTokens('MAGIC', mockTokens);
            expect(result).toHaveLength(1);
            expect(result[0].symbol).toBe('MAGIC');
        });

        it('is case insensitive', () => {
            const result = searchTokens('AlPhA', mockTokens);
            expect(result).toHaveLength(1);
            expect(result[0].symbol).toBe('ALPHA');
        });

        it('returns empty array when no matches', () => {
            const result = searchTokens('nonexistent', mockTokens);
            expect(result).toHaveLength(0);
        });

        it('handles partial matches', () => {
            const result = searchTokens('TOKEN', mockTokens);
            expect(result).toHaveLength(1);
        });
    });

    // ============================================
    // sortTokens Tests
    // ============================================
    describe('sortTokens', () => {
        it('sorts by price descending by default', () => {
            const result = sortTokens(mockTokens, 'price');
            expect(result[0].priceUsd).toBe('1.50');
            expect(result[2].priceUsd).toBe('0.005');
        });

        it('sorts by price ascending', () => {
            const result = sortTokens(mockTokens, 'price', false);
            expect(result[0].priceUsd).toBe('0.005');
            expect(result[2].priceUsd).toBe('1.50');
        });

        it('sorts by volume descending', () => {
            const result = sortTokens(mockTokens, 'volume');
            expect(result[0].volume24h).toBe('100000');
        });

        it('sorts by marketCap descending', () => {
            const result = sortTokens(mockTokens, 'marketCap');
            expect(result[0].marketCap).toBe('2000000');
        });

        it('sorts by name ascending', () => {
            const result = sortTokens(mockTokens, 'name', false);
            expect(result[0].runeName).toBe('ALPHA•TOKEN');
        });

        it('does not mutate original array', () => {
            const original = [...mockTokens];
            sortTokens(mockTokens, 'price');
            expect(mockTokens).toEqual(original);
        });
    });

    // ============================================
    // formatPrice Tests
    // ============================================
    describe('formatPrice', () => {
        it('formats undefined as $0.00', () => {
            expect(formatPrice(undefined)).toBe('$0.00');
        });

        it('formats very small prices with 6 decimals', () => {
            expect(formatPrice('0.000123')).toBe('$0.000123');
        });

        it('formats small prices with 4 decimals', () => {
            expect(formatPrice('0.1234')).toBe('$0.1234');
        });

        it('formats medium prices with 2 decimals', () => {
            expect(formatPrice('12.345')).toBe('$12.35');
        });

        it('formats large prices with commas', () => {
            expect(formatPrice('1234567')).toBe('$1,234,567');
        });
    });

    // ============================================
    // formatLargeNumber Tests
    // ============================================
    describe('formatLargeNumber', () => {
        it('formats undefined as $0', () => {
            expect(formatLargeNumber(undefined)).toBe('$0');
        });

        it('formats billions', () => {
            expect(formatLargeNumber('1500000000')).toBe('$1.50B');
        });

        it('formats millions', () => {
            expect(formatLargeNumber('2500000')).toBe('$2.50M');
        });

        it('formats thousands', () => {
            expect(formatLargeNumber('5000')).toBe('$5.00K');
        });

        it('formats small numbers', () => {
            expect(formatLargeNumber('123.45')).toBe('$123.45');
        });
    });

    // ============================================
    // Cache Tests
    // ============================================
    describe('cache management', () => {
        it('clearCache invalidates the cache', async () => {
            mockGetTokens.mockResolvedValue({ success: true, data: mockTokens });

            await fetchTokens();
            expect(isCacheValid()).toBe(true);

            clearCache();
            expect(isCacheValid()).toBe(false);
        });

        it('isCacheValid returns false after cache cleared', () => {
            expect(isCacheValid()).toBe(false);
        });

        it('isCacheValid returns true after successful fetch', async () => {
            mockGetTokens.mockResolvedValue({ success: true, data: mockTokens });

            await fetchTokens();

            expect(isCacheValid()).toBe(true);
        });
    });
});
