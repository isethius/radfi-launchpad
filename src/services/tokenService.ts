/**
 * Token Service
 *
 * Handles fetching and caching token data from RadFi API.
 */

import { logger } from '../utils/logger';
import { radfiApi } from './radfiApi';
import type { TokenInfo } from '../types';

// Cache configuration
const CACHE_TTL_MS = 30_000; // 30 seconds

interface TokenCache {
    tokens: TokenInfo[];
    lastFetched: number;
}

interface TokenServiceState {
    cache: TokenCache | null;
    isFetching: boolean;
}

const state: TokenServiceState = {
    cache: null,
    isFetching: false,
};

/**
 * Fetches all tokens from RadFi API with caching.
 */
export async function fetchTokens(options?: {
    forceRefresh?: boolean;
    pageSize?: number;
    sortBy?: string;
}): Promise<{ success: boolean; data?: TokenInfo[]; error?: string }> {
    const { forceRefresh = false } = options || {};

    // Return cached data if valid
    if (!forceRefresh && state.cache && Date.now() - state.cache.lastFetched < CACHE_TTL_MS) {
        logger.log('tokenService.ts: Returning cached tokens');
        return { success: true, data: state.cache.tokens };
    }

    // Prevent duplicate fetches
    if (state.isFetching) {
        logger.log('tokenService.ts: Fetch already in progress, waiting...');
        // Wait for current fetch to complete
        await new Promise(resolve => setTimeout(resolve, 100));
        if (state.cache) {
            return { success: true, data: state.cache.tokens };
        }
    }

    state.isFetching = true;
    logger.log('tokenService.ts: Fetching tokens from API...');

    try {
        const result = await radfiApi.getTokens();

        if (!result.success || !result.data) {
            return { success: false, error: result.error || 'Failed to fetch tokens' };
        }

        // Store in cache
        state.cache = {
            tokens: result.data,
            lastFetched: Date.now(),
        };

        logger.log(`tokenService.ts: Fetched ${result.data.length} tokens`);
        return { success: true, data: result.data };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        logger.error('tokenService.ts: Error fetching tokens:', errorMessage);
        return { success: false, error: errorMessage };
    } finally {
        state.isFetching = false;
    }
}

/**
 * Fetches details for a specific token.
 */
export async function getTokenDetails(
    runeId: string
): Promise<{ success: boolean; data?: TokenInfo; error?: string }> {
    logger.log(`tokenService.ts: Fetching details for ${runeId}`);

    // Check cache first
    if (state.cache) {
        const cached = state.cache.tokens.find(t => t.runeId === runeId);
        if (cached) {
            logger.log('tokenService.ts: Found token in cache');
            return { success: true, data: cached };
        }
    }

    try {
        const result = await radfiApi.getTokenDetails(runeId);
        return result;
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        return { success: false, error: errorMessage };
    }
}

/**
 * Searches tokens by name or symbol.
 */
export function searchTokens(query: string, tokens: TokenInfo[]): TokenInfo[] {
    if (!query.trim()) {
        return tokens;
    }

    const lowerQuery = query.toLowerCase().trim();
    return tokens.filter(token =>
        token.runeName.toLowerCase().includes(lowerQuery) ||
        token.symbol.toLowerCase().includes(lowerQuery) ||
        token.displayTicker?.toLowerCase().includes(lowerQuery)
    );
}

/**
 * Sorts tokens by a given field.
 */
export function sortTokens(
    tokens: TokenInfo[],
    sortBy: 'price' | 'volume' | 'marketCap' | 'name',
    descending: boolean = true
): TokenInfo[] {
    const sorted = [...tokens];

    sorted.sort((a, b) => {
        let comparison = 0;

        switch (sortBy) {
            case 'price':
                comparison = parseFloat(a.priceUsd || '0') - parseFloat(b.priceUsd || '0');
                break;
            case 'volume':
                comparison = parseFloat(a.volume24h || '0') - parseFloat(b.volume24h || '0');
                break;
            case 'marketCap':
                comparison = parseFloat(a.marketCap || '0') - parseFloat(b.marketCap || '0');
                break;
            case 'name':
                comparison = a.runeName.localeCompare(b.runeName);
                break;
        }

        return descending ? -comparison : comparison;
    });

    return sorted;
}

/**
 * Formats a price for display.
 */
export function formatPrice(priceUsd: string | undefined): string {
    if (!priceUsd) return '$0.00';

    const price = parseFloat(priceUsd);
    if (price < 0.01) {
        return `$${price.toFixed(6)}`;
    } else if (price < 1) {
        return `$${price.toFixed(4)}`;
    } else if (price < 1000) {
        return `$${price.toFixed(2)}`;
    } else {
        return `$${price.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
    }
}

/**
 * Formats volume or market cap for display.
 */
export function formatLargeNumber(value: string | undefined): string {
    if (!value) return '$0';

    const num = parseFloat(value);
    if (num >= 1_000_000_000) {
        return `$${(num / 1_000_000_000).toFixed(2)}B`;
    } else if (num >= 1_000_000) {
        return `$${(num / 1_000_000).toFixed(2)}M`;
    } else if (num >= 1_000) {
        return `$${(num / 1_000).toFixed(2)}K`;
    } else {
        return `$${num.toFixed(2)}`;
    }
}

/**
 * Clears the token cache.
 */
export function clearCache(): void {
    state.cache = null;
    logger.log('tokenService.ts: Cache cleared');
}

/**
 * Returns whether the cache is valid.
 */
export function isCacheValid(): boolean {
    return state.cache !== null && Date.now() - state.cache.lastFetched < CACHE_TTL_MS;
}
