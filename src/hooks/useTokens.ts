/**
 * useTokens Hook
 *
 * React hook for token list state management with search, sort, and auto-refresh.
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import {
    fetchTokens,
    searchTokens,
    sortTokens,
} from '../services/tokenService';
import { logger } from '../utils/logger';
import type { TokenInfo } from '../types';

// Auto-refresh interval (30 seconds)
const REFRESH_INTERVAL_MS = 30_000;

export type SortField = 'price' | 'volume' | 'marketCap' | 'name';

export interface UseTokensReturn {
    // Token data
    tokens: TokenInfo[];
    filteredTokens: TokenInfo[];
    isLoading: boolean;
    error: string | null;

    // Search & Sort
    searchQuery: string;
    sortBy: SortField;
    sortDescending: boolean;
    setSearchQuery: (query: string) => void;
    setSortBy: (field: SortField) => void;
    toggleSortDirection: () => void;

    // Actions
    refresh: () => Promise<void>;
}

export function useTokens(): UseTokensReturn {
    const [tokens, setTokens] = useState<TokenInfo[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [sortBy, setSortBy] = useState<SortField>('volume');
    const [sortDescending, setSortDescending] = useState(true);
    const refreshTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    // Fetch tokens from API
    const loadTokens = useCallback(async (forceRefresh = false) => {
        setIsLoading(true);
        setError(null);

        try {
            const result = await fetchTokens({ forceRefresh });

            if (result.success && result.data) {
                setTokens(result.data);
            } else {
                setError(result.error || 'Failed to fetch tokens');
            }
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Unknown error';
            setError(message);
            logger.error('useTokens: Error loading tokens:', message);
        } finally {
            setIsLoading(false);
        }
    }, []);

    // Initial load
    useEffect(() => {
        loadTokens();
    }, [loadTokens]);

    // Auto-refresh timer
    useEffect(() => {
        refreshTimerRef.current = setInterval(() => {
            loadTokens(true);
        }, REFRESH_INTERVAL_MS);

        return () => {
            if (refreshTimerRef.current) {
                clearInterval(refreshTimerRef.current);
            }
        };
    }, [loadTokens]);

    // Manual refresh
    const refresh = useCallback(async () => {
        await loadTokens(true);
    }, [loadTokens]);

    // Toggle sort direction
    const toggleSortDirection = useCallback(() => {
        setSortDescending(prev => !prev);
    }, []);

    // Filtered and sorted tokens (computed)
    const filteredTokens = sortTokens(
        searchTokens(searchQuery, tokens),
        sortBy,
        sortDescending
    );

    return {
        tokens,
        filteredTokens,
        isLoading,
        error,
        searchQuery,
        sortBy,
        sortDescending,
        setSearchQuery,
        setSortBy,
        toggleSortDirection,
        refresh,
    };
}

export default useTokens;
