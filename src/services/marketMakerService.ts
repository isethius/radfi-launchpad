/**
 * Market Maker Service
 *
 * Handles automated liquidity provision and market making.
 * Provides two-sided liquidity to earn trading fees.
 */

import { logger } from '../utils/logger';
import { radfiApi } from './radfiApi';

// ============================================
// Types
// ============================================

export type MMStrategy = 'constant-spread' | 'dynamic-spread' | 'inventory-balanced';

export interface MarketMakerConfig {
    tokenId: string;
    tokenSymbol: string;
    depositBtcSats: number;          // BTC deposit in satoshis
    depositTokenAmount: string;      // Token deposit amount
    spreadBps: number;               // Bid-ask spread in basis points
    rebalanceThreshold: number;      // % imbalance to trigger rebalance
    strategy: MMStrategy;
    maxPositionSize: number;         // Max % of pool to provide
}

export interface MarketMaker {
    id: string;
    config: MarketMakerConfig;
    status: 'pending' | 'active' | 'paused' | 'stopped';
    createdAt: string;
    startedAt?: string;
    stoppedAt?: string;
    stats: MMStats;
}

export interface MMStats {
    feesEarnedBtc: number;           // In satoshis
    feesEarnedToken: string;         // Token amount
    tradesProvided: number;          // Number of trades facilitated
    volumeProvided: number;          // Total volume in satoshis
    currentBtcBalance: number;       // Current BTC position
    currentTokenBalance: string;     // Current token position
    impermanentLoss: number;         // IL in basis points
    apy: number;                     // Annualized yield %
}

export interface CreateMMResult {
    success: boolean;
    marketMaker?: MarketMaker;
    error?: string;
}

// ============================================
// State
// ============================================

interface MarketMakerState {
    activeMarketMakers: Map<string, MarketMaker>;
}

const state: MarketMakerState = {
    activeMarketMakers: new Map(),
};

// ============================================
// Service Functions
// ============================================

/**
 * Creates a new market maker position.
 */
export async function createMarketMaker(config: MarketMakerConfig): Promise<CreateMMResult> {
    logger.log('marketMakerService.ts: Creating market maker for', config.tokenSymbol);

    try {
        const result = await radfiApi.createMarketMaker(config);

        if (!result.success || !result.data) {
            return { success: false, error: result.error || 'Failed to create market maker' };
        }

        const mm: MarketMaker = {
            id: result.data.mmId,
            config,
            status: 'pending',
            createdAt: new Date().toISOString(),
            stats: {
                feesEarnedBtc: 0,
                feesEarnedToken: '0',
                tradesProvided: 0,
                volumeProvided: 0,
                currentBtcBalance: config.depositBtcSats,
                currentTokenBalance: config.depositTokenAmount,
                impermanentLoss: 0,
                apy: 0,
            },
        };

        state.activeMarketMakers.set(mm.id, mm);

        logger.log('marketMakerService.ts: Market maker created with ID:', mm.id);
        return { success: true, marketMaker: mm };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        logger.error('marketMakerService.ts: Error creating market maker:', errorMessage);
        return { success: false, error: errorMessage };
    }
}

/**
 * Starts/activates a market maker.
 */
export async function startMarketMaker(mmId: string): Promise<{ success: boolean; error?: string }> {
    logger.log('marketMakerService.ts: Starting market maker:', mmId);

    const mm = state.activeMarketMakers.get(mmId);
    if (!mm) {
        return { success: false, error: 'Market maker not found' };
    }

    try {
        const result = await radfiApi.startMarketMaker(mmId);

        if (!result.success) {
            return { success: false, error: result.error };
        }

        mm.status = 'active';
        mm.startedAt = new Date().toISOString();
        state.activeMarketMakers.set(mmId, mm);

        logger.log('marketMakerService.ts: Market maker started:', mmId);
        return { success: true };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        return { success: false, error: errorMessage };
    }
}

/**
 * Stops a market maker and withdraws liquidity.
 */
export async function stopMarketMaker(mmId: string): Promise<{ success: boolean; error?: string }> {
    logger.log('marketMakerService.ts: Stopping market maker:', mmId);

    const mm = state.activeMarketMakers.get(mmId);
    if (!mm) {
        return { success: false, error: 'Market maker not found' };
    }

    try {
        const result = await radfiApi.stopMarketMaker(mmId);

        if (!result.success) {
            return { success: false, error: result.error };
        }

        mm.status = 'stopped';
        mm.stoppedAt = new Date().toISOString();
        state.activeMarketMakers.set(mmId, mm);

        logger.log('marketMakerService.ts: Market maker stopped:', mmId);
        return { success: true };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        return { success: false, error: errorMessage };
    }
}

/**
 * Gets status and stats for a market maker.
 */
export async function getMarketMakerStatus(mmId: string): Promise<{ success: boolean; marketMaker?: MarketMaker; error?: string }> {
    try {
        const result = await radfiApi.getMarketMakerStatus(mmId);

        if (!result.success || !result.data) {
            return { success: false, error: result.error };
        }

        const existingMM = state.activeMarketMakers.get(mmId);
        if (existingMM) {
            existingMM.status = result.data.status as MarketMaker['status'];
            existingMM.stats = result.data.stats as unknown as MMStats;
            state.activeMarketMakers.set(mmId, existingMM);
        }

        return { success: true, marketMaker: existingMM };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        return { success: false, error: errorMessage };
    }
}

/**
 * Gets all active market makers.
 */
export async function getActiveMarketMakers(): Promise<{ success: boolean; marketMakers?: MarketMaker[]; error?: string }> {
    try {
        const result = await radfiApi.getMarketMakers();

        if (!result.success || !result.data) {
            return { success: false, error: result.error };
        }

        const mms = result.data as unknown as MarketMaker[];
        mms.forEach(mm => {
            state.activeMarketMakers.set(mm.id, mm);
        });

        return { success: true, marketMakers: mms };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        return { success: false, error: errorMessage };
    }
}

/**
 * Gets a market maker from local state.
 */
export function getMarketMaker(mmId: string): MarketMaker | undefined {
    return state.activeMarketMakers.get(mmId);
}

/**
 * Gets all market makers from local state.
 */
export function getAllMarketMakers(): MarketMaker[] {
    return Array.from(state.activeMarketMakers.values());
}

/**
 * Clears local state.
 */
export function clearMarketMakerState(): void {
    state.activeMarketMakers.clear();
}

// ============================================
// Utility Functions
// ============================================

/**
 * Formats APY for display.
 */
export function formatAPY(apy: number): string {
    if (apy === 0) return '0%';
    if (apy < 1) return `${apy.toFixed(2)}%`;
    if (apy < 100) return `${apy.toFixed(1)}%`;
    return `${Math.round(apy)}%`;
}

/**
 * Gets strategy display name.
 */
export function getMMStrategyName(strategy: MMStrategy): string {
    switch (strategy) {
        case 'constant-spread':
            return 'Constant Spread';
        case 'dynamic-spread':
            return 'Dynamic Spread';
        case 'inventory-balanced':
            return 'Inventory Balanced';
        default:
            return strategy;
    }
}

/**
 * Gets strategy description.
 */
export function getMMStrategyDescription(strategy: MMStrategy): string {
    switch (strategy) {
        case 'constant-spread':
            return 'Maintains a fixed bid-ask spread regardless of market conditions';
        case 'dynamic-spread':
            return 'Adjusts spread based on volatility and trading volume';
        case 'inventory-balanced':
            return 'Skews quotes to maintain balanced inventory positions';
        default:
            return '';
    }
}
