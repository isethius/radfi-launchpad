/**
 * useTradingWallet Hook
 *
 * React hook for managing trading wallet state.
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import {
    createTradingWallet,
    getTradingWallet,
    checkTradingWallet,
    getTradingWalletBalance,
    clearWalletState,
    type TradingWallet,
    type TradingWalletBalance,
} from '../services/tradingWalletService';
import { logger } from '../utils/logger';

// Balance refresh interval (30 seconds)
const BALANCE_REFRESH_MS = 30_000;

export interface UseTradingWalletReturn {
    // Wallet state
    wallet: TradingWallet | null;
    balance: TradingWalletBalance | null;
    isLoading: boolean;
    isCreating: boolean;
    error: string | null;

    // Actions
    create: (userAddress: string, userPublicKey: string) => Promise<boolean>;
    refreshBalance: () => Promise<void>;
    disconnect: () => void;
}

export function useTradingWallet(): UseTradingWalletReturn {
    const [wallet, setWallet] = useState<TradingWallet | null>(null);
    const [balance, setBalance] = useState<TradingWalletBalance | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [isCreating, setIsCreating] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const balanceTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    // Load existing wallet on mount
    useEffect(() => {
        const existingWallet = getTradingWallet();
        if (existingWallet) {
            setWallet(existingWallet);
        }
    }, []);

    // Fetch balance when wallet changes
    const fetchBalance = useCallback(async () => {
        if (!wallet?.address) return;

        setIsLoading(true);
        try {
            const result = await getTradingWalletBalance(wallet.address);
            if (result.success && result.balance) {
                setBalance(result.balance);
                setError(null);
            } else {
                setError(result.error || 'Failed to fetch balance');
            }
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Unknown error';
            setError(message);
            logger.error('useTradingWallet: Error fetching balance:', message);
        } finally {
            setIsLoading(false);
        }
    }, [wallet?.address]);

    // Fetch balance on wallet change and start refresh timer
    useEffect(() => {
        if (wallet?.address) {
            fetchBalance();

            // Set up balance refresh timer
            balanceTimerRef.current = setInterval(() => {
                fetchBalance();
            }, BALANCE_REFRESH_MS);
        }

        return () => {
            if (balanceTimerRef.current) {
                clearInterval(balanceTimerRef.current);
            }
        };
    }, [wallet?.address, fetchBalance]);

    // Create wallet
    const create = useCallback(async (userAddress: string, userPublicKey: string): Promise<boolean> => {
        setIsCreating(true);
        setError(null);

        try {
            // First check if wallet already exists
            const checkResult = await checkTradingWallet(userAddress);
            if (checkResult.success && checkResult.wallet) {
                setWallet(checkResult.wallet);
                return true;
            }

            // Create new wallet
            const result = await createTradingWallet(userAddress, userPublicKey);
            if (result.success && result.wallet) {
                setWallet(result.wallet);
                return true;
            } else {
                setError(result.error || 'Failed to create wallet');
                return false;
            }
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Unknown error';
            setError(message);
            logger.error('useTradingWallet: Error creating wallet:', message);
            return false;
        } finally {
            setIsCreating(false);
        }
    }, []);

    // Refresh balance manually
    const refreshBalance = useCallback(async () => {
        await fetchBalance();
    }, [fetchBalance]);

    // Disconnect/clear wallet
    const disconnect = useCallback(() => {
        clearWalletState();
        setWallet(null);
        setBalance(null);
        setError(null);
        if (balanceTimerRef.current) {
            clearInterval(balanceTimerRef.current);
        }
        logger.log('useTradingWallet: Wallet disconnected');
    }, []);

    return {
        wallet,
        balance,
        isLoading,
        isCreating,
        error,
        create,
        refreshBalance,
        disconnect,
    };
}

export default useTradingWallet;
