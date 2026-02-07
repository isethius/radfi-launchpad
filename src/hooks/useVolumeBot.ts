/**
 * useVolumeBot Hook
 *
 * React hook for managing volume bot state and operations.
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import {
    createVolumeBot,
    startVolumeBot,
    stopVolumeBot,
    getBotStatus,
    getActiveBots,
    getAllBots,
    type VolumeBot,
    type VolumeBotConfig,
} from '../services/volumeBotService';
import { logger } from '../utils/logger';
import { playSound, playSuccessFanfare } from '../utils/audioService';

// Polling interval for bot status (5 seconds)
const STATUS_POLL_MS = 5000;

export interface UseVolumeBotReturn {
    // State
    bots: VolumeBot[];
    selectedBot: VolumeBot | null;
    isLoading: boolean;
    isCreating: boolean;
    error: string | null;

    // Actions
    create: (config: VolumeBotConfig) => Promise<VolumeBot | null>;
    start: (botId: string) => Promise<boolean>;
    stop: (botId: string) => Promise<boolean>;
    refresh: () => Promise<void>;
    selectBot: (botId: string | null) => void;
}

export function useVolumeBot(): UseVolumeBotReturn {
    const [bots, setBots] = useState<VolumeBot[]>([]);
    const [selectedBotId, setSelectedBotId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [isCreating, setIsCreating] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    // Get selected bot from bots list
    const selectedBot = bots.find(b => b.id === selectedBotId) || null;

    // Load bots on mount
    useEffect(() => {
        loadBots();
    }, []);

    // Poll status for running bots
    useEffect(() => {
        const runningBots = bots.filter(b => b.status === 'running');
        if (runningBots.length === 0) {
            if (pollTimerRef.current) {
                clearInterval(pollTimerRef.current);
                pollTimerRef.current = null;
            }
            return;
        }

        pollTimerRef.current = setInterval(() => {
            runningBots.forEach(bot => refreshBotStatus(bot.id));
        }, STATUS_POLL_MS);

        return () => {
            if (pollTimerRef.current) {
                clearInterval(pollTimerRef.current);
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [bots]);

    const loadBots = async () => {
        setIsLoading(true);
        try {
            const result = await getActiveBots();
            if (result.success && result.bots) {
                setBots(result.bots);
            } else {
                // Fall back to local state
                setBots(getAllBots());
            }
        } catch {
            logger.error('useVolumeBot: Error loading bots');
            setBots(getAllBots());
        } finally {
            setIsLoading(false);
        }
    };

    const refreshBotStatus = async (botId: string) => {
        const result = await getBotStatus(botId);
        if (result.success && result.bot) {
            setBots(prev => prev.map(b => b.id === botId ? result.bot! : b));

            // Play sounds on trade completion
            const prevBot = bots.find(b => b.id === botId);
            if (prevBot && result.bot.stats.tradesExecuted > prevBot.stats.tradesExecuted) {
                playSound('trade-success');
            }
        }
    };

    const create = useCallback(async (config: VolumeBotConfig): Promise<VolumeBot | null> => {
        setIsCreating(true);
        setError(null);

        try {
            const result = await createVolumeBot(config);
            if (result.success && result.bot) {
                setBots(prev => [...prev, result.bot!]);
                playSound('bot-start');
                return result.bot;
            } else {
                setError(result.error || 'Failed to create bot');
                playSound('trade-fail');
                return null;
            }
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Unknown error';
            setError(message);
            logger.error('useVolumeBot: Error creating bot:', message);
            return null;
        } finally {
            setIsCreating(false);
        }
    }, []);

    const start = useCallback(async (botId: string): Promise<boolean> => {
        setError(null);

        try {
            const result = await startVolumeBot(botId);
            if (result.success) {
                setBots(prev => prev.map(b =>
                    b.id === botId ? { ...b, status: 'running' as const, startedAt: new Date().toISOString() } : b
                ));
                playSound('bot-start');
                return true;
            } else {
                setError(result.error || 'Failed to start bot');
                return false;
            }
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Unknown error';
            setError(message);
            return false;
        }
    }, []);

    const stop = useCallback(async (botId: string): Promise<boolean> => {
        setError(null);

        try {
            const result = await stopVolumeBot(botId);
            if (result.success) {
                setBots(prev => prev.map(b =>
                    b.id === botId ? { ...b, status: 'stopped' as const, stoppedAt: new Date().toISOString() } : b
                ));
                playSound('bot-stop');

                // Play fanfare if profitable
                const bot = bots.find(b => b.id === botId);
                if (bot && bot.stats.profitLoss > 0) {
                    playSuccessFanfare();
                }
                return true;
            } else {
                setError(result.error || 'Failed to stop bot');
                return false;
            }
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Unknown error';
            setError(message);
            return false;
        }
    }, [bots]);

    const refresh = useCallback(async () => {
        await loadBots();
    }, []);

    const selectBot = useCallback((botId: string | null) => {
        setSelectedBotId(botId);
    }, []);

    return {
        bots,
        selectedBot,
        isLoading,
        isCreating,
        error,
        create,
        start,
        stop,
        refresh,
        selectBot,
    };
}

export default useVolumeBot;
