/**
 * useRadFiAuth Hook
 *
 * React hook for RadFi authentication state management.
 * Includes proactive token refresh to prevent mid-session auth loss.
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import { authenticateWithRadFi, signOut, isAuthenticated as checkAuth, refreshTokenIfNeeded } from '../services/authService';
import { radfiApi } from '../services/radfiApi';
import { logger } from '../utils/logger';
import type { ConnectedWallet } from '../types';

// Refresh tokens at 90% of their lifetime (540s for 600s tokens)
const TOKEN_REFRESH_THRESHOLD = 0.9;

export interface UseRadFiAuthReturn {
  isAuthenticated: boolean;
  isAuthenticating: boolean;
  error: string | null;
  authenticate: (wallet: ConnectedWallet) => Promise<boolean>;
  logout: () => void;
}

export function useRadFiAuth(): UseRadFiAuthReturn {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Schedule proactive token refresh
  const scheduleTokenRefresh = useCallback(() => {
    // Clear any existing timer
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }

    const expiresAt = radfiApi.getTokenExpiresAt();
    if (!expiresAt) return;

    const now = Date.now();
    const timeUntilExpiry = expiresAt - now;

    // Schedule refresh at 90% of remaining lifetime
    const refreshDelay = Math.max(0, timeUntilExpiry * TOKEN_REFRESH_THRESHOLD);

    if (refreshDelay > 0) {
      logger.log('useRadFiAuth: Scheduling token refresh in', Math.round(refreshDelay / 1000), 'seconds');

      refreshTimerRef.current = setTimeout(async () => {
        logger.log('useRadFiAuth: Proactive token refresh triggered');
        const success = await refreshTokenIfNeeded();

        if (success) {
          logger.log('useRadFiAuth: Token refreshed successfully');
          // Schedule next refresh
          scheduleTokenRefresh();
        } else {
          logger.log('useRadFiAuth: Token refresh failed, user will need to re-authenticate');
          setIsAuthenticated(false);
          setError('Session expired. Please sign in again.');
        }
      }, refreshDelay);
    }
  }, []);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
      }
    };
  }, []);

  // Check for existing auth on mount
  useEffect(() => {
    const hasAuth = radfiApi.loadTokensFromStorage() && checkAuth();
    setIsAuthenticated(hasAuth);

    if (hasAuth) {
      // Schedule refresh for existing session
      scheduleTokenRefresh();
    }
  }, [scheduleTokenRefresh]);

  const authenticate = useCallback(async (wallet: ConnectedWallet): Promise<boolean> => {
    if (!wallet.connected) {
      setError('Wallet not connected');
      return false;
    }

    setIsAuthenticating(true);
    setError(null);

    try {
      const result = await authenticateWithRadFi(
        wallet.ordinalsAddress,
        wallet.publicKey
      );

      if (result.success) {
        setIsAuthenticated(true);
        // Schedule proactive refresh
        scheduleTokenRefresh();
        return true;
      } else {
        setError(result.error || 'Authentication failed');
        setIsAuthenticated(false);
        return false;
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Authentication failed';
      setError(errorMessage);
      setIsAuthenticated(false);
      return false;
    } finally {
      setIsAuthenticating(false);
    }
  }, [scheduleTokenRefresh]);

  const logout = useCallback(() => {
    // Clear refresh timer
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }

    signOut();
    setIsAuthenticated(false);
    setError(null);
  }, []);

  return {
    isAuthenticated,
    isAuthenticating,
    error,
    authenticate,
    logout,
  };
}

export default useRadFiAuth;
