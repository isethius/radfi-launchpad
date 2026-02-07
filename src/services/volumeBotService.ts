/**
 * Volume Bot Service
 *
 * Handles automated trading bot configuration, deployment, and monitoring.
 * The bot executes trades to generate volume for tokens.
 */

import { logger } from '../utils/logger';
import { radfiApi } from './radfiApi';

// ============================================
// Types
// ============================================

export type BotStrategy = 'ping-pong' | 'ladder' | 'random-walk';

export interface VolumeBotConfig {
    tokenId: string;
    tokenSymbol: string;
    depositAmountSats: number;        // BTC to allocate in satoshis
    strategy: BotStrategy;
    tradeIntervalSeconds: number;     // Time between trades
    tradeAmountPercent: number;       // % of deposit per trade (1-100)
    maxSlippageBps: number;           // Max slippage in basis points
    runDurationHours: number;         // How long to run (0 = indefinite)
}

export interface VolumeBot {
    id: string;
    config: VolumeBotConfig;
    status: 'pending' | 'running' | 'paused' | 'stopped' | 'completed';
    createdAt: string;
    startedAt?: string;
    stoppedAt?: string;
    stats: BotStats;
}

export interface BotStats {
    tradesExecuted: number;
    volumeGenerated: number;          // In satoshis
    feesSpent: number;                // In satoshis
    profitLoss: number;               // Net P&L in satoshis
    successRate: number;              // 0-100
    currentBalance: number;           // Remaining balance in satoshis
    lastTradeAt?: string;
}

export interface BotTradeEvent {
    timestamp: string;
    type: 'buy' | 'sell';
    amountBtc: number;
    amountTokens: string;
    pricePerToken: number;
    success: boolean;
    txId?: string;
    error?: string;
}

export interface CreateBotResult {
    success: boolean;
    bot?: VolumeBot;
    error?: string;
}

export interface BotListResult {
    success: boolean;
    bots?: VolumeBot[];
    error?: string;
}

// ============================================
// State
// ============================================

interface VolumeBotState {
    activeBots: Map<string, VolumeBot>;
    tradeHistory: Map<string, BotTradeEvent[]>;
}

const state: VolumeBotState = {
    activeBots: new Map(),
    tradeHistory: new Map(),
};

// ============================================
// Service Functions
// ============================================

/**
 * Creates and deploys a new volume bot.
 */
export async function createVolumeBot(config: VolumeBotConfig): Promise<CreateBotResult> {
    logger.log('volumeBotService.ts: Creating volume bot for', config.tokenSymbol);

    try {
        const result = await radfiApi.createVolumeBot(config);

        if (!result.success || !result.data) {
            return { success: false, error: result.error || 'Failed to create bot' };
        }

        const bot: VolumeBot = {
            id: result.data.botId,
            config,
            status: 'pending',
            createdAt: new Date().toISOString(),
            stats: {
                tradesExecuted: 0,
                volumeGenerated: 0,
                feesSpent: 0,
                profitLoss: 0,
                successRate: 100,
                currentBalance: config.depositAmountSats,
            },
        };

        state.activeBots.set(bot.id, bot);
        state.tradeHistory.set(bot.id, []);

        logger.log('volumeBotService.ts: Bot created with ID:', bot.id);
        return { success: true, bot };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        logger.error('volumeBotService.ts: Error creating bot:', errorMessage);
        return { success: false, error: errorMessage };
    }
}

/**
 * Starts a volume bot.
 */
export async function startVolumeBot(botId: string): Promise<{ success: boolean; error?: string }> {
    logger.log('volumeBotService.ts: Starting bot:', botId);

    const bot = state.activeBots.get(botId);
    if (!bot) {
        return { success: false, error: 'Bot not found' };
    }

    try {
        const result = await radfiApi.startVolumeBot(botId);

        if (!result.success) {
            return { success: false, error: result.error };
        }

        bot.status = 'running';
        bot.startedAt = new Date().toISOString();
        state.activeBots.set(botId, bot);

        logger.log('volumeBotService.ts: Bot started:', botId);
        return { success: true };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        return { success: false, error: errorMessage };
    }
}

/**
 * Stops a volume bot and withdraws remaining funds.
 */
export async function stopVolumeBot(botId: string): Promise<{ success: boolean; error?: string }> {
    logger.log('volumeBotService.ts: Stopping bot:', botId);

    const bot = state.activeBots.get(botId);
    if (!bot) {
        return { success: false, error: 'Bot not found' };
    }

    try {
        const result = await radfiApi.stopVolumeBot(botId);

        if (!result.success) {
            return { success: false, error: result.error };
        }

        bot.status = 'stopped';
        bot.stoppedAt = new Date().toISOString();
        state.activeBots.set(botId, bot);

        logger.log('volumeBotService.ts: Bot stopped:', botId);
        return { success: true };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        return { success: false, error: errorMessage };
    }
}

/**
 * Fetches the current status and stats for a bot.
 */
export async function getBotStatus(botId: string): Promise<{ success: boolean; bot?: VolumeBot; error?: string }> {
    try {
        const result = await radfiApi.getVolumeBotStatus(botId);

        if (!result.success || !result.data) {
            return { success: false, error: result.error };
        }

        // Update local state
        const existingBot = state.activeBots.get(botId);
        if (existingBot) {
            existingBot.status = result.data.status;
            existingBot.stats = result.data.stats;
            state.activeBots.set(botId, existingBot);
        }

        return { success: true, bot: existingBot };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        return { success: false, error: errorMessage };
    }
}

/**
 * Gets all active bots for the user.
 */
export async function getActiveBots(): Promise<BotListResult> {
    try {
        const result = await radfiApi.getVolumeBots();

        if (!result.success || !result.data) {
            return { success: false, error: result.error };
        }

        // Update local state - cast API response to VolumeBot type
        const bots = result.data as unknown as VolumeBot[];
        bots.forEach((bot) => {
            state.activeBots.set(bot.id, bot);
        });

        return { success: true, bots };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        return { success: false, error: errorMessage };
    }
}

/**
 * Gets trade history for a bot.
 */
export async function getBotTradeHistory(botId: string): Promise<{ success: boolean; trades?: BotTradeEvent[]; error?: string }> {
    try {
        const result = await radfiApi.getVolumeBotTrades(botId);

        if (!result.success || !result.data) {
            return { success: false, error: result.error };
        }

        state.tradeHistory.set(botId, result.data);
        return { success: true, trades: result.data };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        return { success: false, error: errorMessage };
    }
}

/**
 * Gets a bot from local state.
 */
export function getBot(botId: string): VolumeBot | undefined {
    return state.activeBots.get(botId);
}

/**
 * Gets all bots from local state.
 */
export function getAllBots(): VolumeBot[] {
    return Array.from(state.activeBots.values());
}

/**
 * Clears local bot state.
 */
export function clearBotState(): void {
    state.activeBots.clear();
    state.tradeHistory.clear();
}

// ============================================
// Utility Functions
// ============================================

/**
 * Formats BTC amount for display.
 */
export function formatBotBtcAmount(satoshis: number): string {
    const btc = satoshis / 100_000_000;
    if (btc === 0) return '0 BTC';
    if (btc < 0.0001) return `${satoshis.toLocaleString()} sats`;
    return `${btc.toFixed(8).replace(/\.?0+$/, '')} BTC`;
}

/**
 * Gets strategy display name.
 */
export function getStrategyName(strategy: BotStrategy): string {
    switch (strategy) {
        case 'ping-pong':
            return 'Ping-Pong';
        case 'ladder':
            return 'Ladder';
        case 'random-walk':
            return 'Random Walk';
        default:
            return strategy;
    }
}

/**
 * Gets strategy description.
 */
export function getStrategyDescription(strategy: BotStrategy): string {
    switch (strategy) {
        case 'ping-pong':
            return 'Alternates between buy and sell orders at regular intervals';
        case 'ladder':
            return 'Places multiple orders at different price levels';
        case 'random-walk':
            return 'Executes random buy/sell orders within price bounds';
        default:
            return '';
    }
}
