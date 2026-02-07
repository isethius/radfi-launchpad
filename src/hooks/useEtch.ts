/**
 * useEtch Hook
 *
 * React hook for token etching/launching state management.
 */

import { useState, useCallback } from 'react';
import { launchToken, estimateLaunchCost, validateRuneName, formatRuneName } from '../services/etchService';
import type { LaunchConfig, LaunchResult } from '../types';

export interface UseEtchReturn {
  isLaunching: boolean;
  progress: string;
  progressDetail?: string;
  result: LaunchResult | null;
  error: string | null;
  launch: (config: LaunchConfig) => Promise<LaunchResult>;
  estimateCost: (runeName: string, inscriptionContent?: string) => Promise<{ estimate?: number; error?: string }>;
  validateName: (name: string) => { valid: boolean; error?: string };
  formatName: (name: string) => string;
  reset: () => void;
}

export function useEtch(): UseEtchReturn {
  const [isLaunching, setIsLaunching] = useState(false);
  const [progress, setProgress] = useState('');
  const [progressDetail, setProgressDetail] = useState<string | undefined>();
  const [result, setResult] = useState<LaunchResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const launch = useCallback(async (config: LaunchConfig): Promise<LaunchResult> => {
    setIsLaunching(true);
    setProgress('');
    setProgressDetail(undefined);
    setError(null);
    setResult(null);

    try {
      const launchResult = await launchToken(config, (step, detail) => {
        setProgress(step);
        setProgressDetail(detail);
      });

      setResult(launchResult);

      if (!launchResult.success) {
        setError(launchResult.error || 'Launch failed');
      }

      return launchResult;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Launch failed';
      setError(errorMessage);
      const failResult = { success: false, error: errorMessage };
      setResult(failResult);
      return failResult;
    } finally {
      setIsLaunching(false);
    }
  }, []);

  const estimateCost = useCallback(async (
    runeName: string,
    inscriptionContent?: string
  ): Promise<{ estimate?: number; error?: string }> => {
    const result = await estimateLaunchCost(runeName, 'text', inscriptionContent || '');
    return {
      estimate: result.estimate,
      error: result.error,
    };
  }, []);

  const validateName = useCallback((name: string) => {
    return validateRuneName(name);
  }, []);

  const formatName = useCallback((name: string) => {
    return formatRuneName(name);
  }, []);

  const reset = useCallback(() => {
    setIsLaunching(false);
    setProgress('');
    setProgressDetail(undefined);
    setResult(null);
    setError(null);
  }, []);

  return {
    isLaunching,
    progress,
    progressDetail,
    result,
    error,
    launch,
    estimateCost,
    validateName,
    formatName,
    reset,
  };
}

export default useEtch;
