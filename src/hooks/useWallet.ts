/**
 * useWallet Hook
 *
 * React hook for wallet connection state management.
 */

import { useState, useCallback, useEffect } from 'react';
import {
  connectWallet as connectWalletService,
  disconnectWallet as disconnectWalletService,
  restoreWalletConnection,
  isXverseInstalled,
  openXverseDownload,
} from '../services/walletService';
import type { ConnectedWallet } from '../types';

export interface UseWalletReturn {
  wallet: ConnectedWallet | null;
  isConnecting: boolean;
  error: string | null;
  connect: () => Promise<void>;
  disconnect: () => void;
  isInstalled: boolean;
  installWallet: () => void;
}

export function useWallet(): UseWalletReturn {
  const [wallet, setWallet] = useState<ConnectedWallet | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Check for existing connection on mount
  useEffect(() => {
    const restored = restoreWalletConnection();
    if (restored) {
      setWallet(restored);
    }
  }, []);

  const connect = useCallback(async () => {
    setIsConnecting(true);
    setError(null);

    try {
      const result = await connectWalletService();
      setWallet(result);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Connection failed';
      setError(errorMessage);
      setWallet(null);
    } finally {
      setIsConnecting(false);
    }
  }, []);

  const disconnect = useCallback(() => {
    disconnectWalletService();
    setWallet(null);
    setError(null);
  }, []);

  const installWallet = useCallback(() => {
    openXverseDownload();
  }, []);

  return {
    wallet,
    isConnecting,
    error,
    connect,
    disconnect,
    isInstalled: isXverseInstalled(),
    installWallet,
  };
}

export default useWallet;
