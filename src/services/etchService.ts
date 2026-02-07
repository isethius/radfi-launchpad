/**
 * Etch Service - Token Launch Workflow
 *
 * Handles the complete rune etching flow via RadFi API:
 * 1. Get etch address and fee estimate
 * 2. Build commit transaction
 * 3. Sign PSBT with wallet
 * 4. Submit etching with metadata
 */

import { logger } from '../utils/logger';
import { radfiApi } from './radfiApi';
import { signPsbt, getWalletState } from './walletService';
import type { LaunchConfig, LaunchResult, EtchCommitParams, EtchMetadata } from '../types';

// Default fee configuration - lowest available
const DEFAULT_FEE_CONFIG = {
  feeTier: 5000,              // 0.5% - lowest tier
  diamondHandRewardRate: 0.5, // 50% of 66.67% trading fees
  lpAllocation: 0.2,          // 20% to LP
  blockWithdrawals: false,
};

/**
 * Launches a new rune token via RadFi.
 *
 * @param config - Launch configuration from UI
 * @param onProgress - Progress callback
 * @returns Launch result with runeId and txId
 */
export async function launchToken(
  config: LaunchConfig,
  onProgress?: (step: string, detail?: string) => void
): Promise<LaunchResult> {
  logger.log('etchService.ts: Starting token launch for', config.runeName);

  const wallet = getWalletState();
  if (!wallet.connected) {
    return { success: false, error: 'Wallet not connected' };
  }

  try {
    // Step 1: Get etch address and fee estimate
    onProgress?.('Getting etch address and fee estimate...');
    logger.log('etchService.ts: Step 1 - Get etch address');

    const etchInfo = await radfiApi.getEtchAddress(
      config.runeName,
      config.inscriptionType,
      config.inscriptionContent
    );

    if (!etchInfo.success || !etchInfo.data) {
      return { success: false, error: etchInfo.error || 'Failed to get etch address' };
    }

    logger.log('etchService.ts: Etch address:', etchInfo.data.etchAddress);
    logger.log('etchService.ts: Fee estimate:', etchInfo.data.feeEstimate, 'sats');

    // Step 2: Build commit transaction
    onProgress?.('Building commit transaction...', `Fee: ${etchInfo.data.feeEstimate} sats`);
    logger.log('etchService.ts: Step 2 - Build commit transaction');

    const commitParams: EtchCommitParams = {
      runeName: config.runeName,
      inscriptionType: config.inscriptionType,
      inscriptionContent: config.inscriptionContent,
      userAddress: config.userAddress,
      feeTier: config.feeTier || DEFAULT_FEE_CONFIG.feeTier,
      diamondHandRewardRate: config.diamondHandRate ?? DEFAULT_FEE_CONFIG.diamondHandRewardRate,
      blockWithdrawals: DEFAULT_FEE_CONFIG.blockWithdrawals,
      addLpSatsRate: config.lpAllocation ?? DEFAULT_FEE_CONFIG.lpAllocation,
    };

    logger.log('etchService.ts: Commit params:', commitParams);

    const commitTx = await radfiApi.buildCommitTx(commitParams);

    if (!commitTx.success || !commitTx.data) {
      return { success: false, error: commitTx.error || 'Failed to build commit transaction' };
    }

    logger.log('etchService.ts: Commit PSBT received, inputs to sign:', commitTx.data.inputsToSign);

    // Step 3: Sign PSBT with wallet
    onProgress?.('Please sign the transaction in your wallet...');
    logger.log('etchService.ts: Step 3 - Sign PSBT');

    const signedPsbt = await signPsbt(
      commitTx.data.psbtBase64,
      commitTx.data.inputsToSign
    );

    logger.log('etchService.ts: PSBT signed successfully');

    // Step 4: Submit etching with metadata
    onProgress?.('Submitting etching to RadFi...');
    logger.log('etchService.ts: Step 4 - Submit etching');

    const metadata: EtchMetadata = {
      runeName: config.runeName,
      symbol: config.symbol,
      creator: config.userAddress,
      description: config.description,
      displayTicker: config.displayTicker,
      social: {
        x: config.twitter,
        telegram: config.telegram,
        website: config.website,
      },
    };

    const result = await radfiApi.submitEtching(signedPsbt, metadata);

    if (!result.success || !result.data) {
      return { success: false, error: result.error || 'Failed to submit etching' };
    }

    logger.log('etchService.ts: Token launched successfully!');
    logger.log('etchService.ts: Rune ID:', result.data.runeId);
    logger.log('etchService.ts: TX ID:', result.data.txId);

    onProgress?.('Token launched successfully!', `Rune ID: ${result.data.runeId}`);

    return {
      success: true,
      runeId: result.data.runeId,
      txId: result.data.txId,
    };
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Token launch failed';
    logger.error('etchService.ts: Launch error:', errorMessage);
    return { success: false, error: errorMessage };
  }
}

/**
 * Estimates the cost to launch a token.
 */
export async function estimateLaunchCost(
  runeName: string,
  inscriptionType: string = 'text',
  inscriptionContent: string = ''
): Promise<{ success: boolean; estimate?: number; breakdown?: { commitFee: number; revealFee: number }; error?: string }> {
  logger.log('etchService.ts: Estimating launch cost for', runeName);

  try {
    const result = await radfiApi.getEtchAddress(runeName, inscriptionType, inscriptionContent);

    if (!result.success || !result.data) {
      return { success: false, error: result.error || 'Failed to get estimate' };
    }

    return {
      success: true,
      estimate: result.data.feeEstimate,
      breakdown: {
        commitFee: result.data.commitFee,
        revealFee: result.data.revealFee,
      },
    };
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Estimation failed';
    return { success: false, error: errorMessage };
  }
}

/**
 * Validates a rune name.
 * RadFi rules: 13-26 uppercase letters A-Z, no numbers or special chars
 */
export function validateRuneName(name: string): { valid: boolean; error?: string } {
  if (!name) {
    return { valid: false, error: 'Rune name is required' };
  }

  // Remove any spacers (bullet points) that might be used
  const cleanName = name.replace(/[•·.]/g, '');

  if (cleanName.length < 1) {
    return { valid: false, error: 'Rune name must be at least 1 character' };
  }

  if (cleanName.length > 26) {
    return { valid: false, error: 'Rune name must be 26 characters or less' };
  }

  if (!/^[A-Z]+$/.test(cleanName)) {
    return { valid: false, error: 'Rune name must contain only uppercase letters A-Z' };
  }

  return { valid: true };
}

/**
 * Formats a rune name with proper spacer (bullet point).
 */
export function formatRuneName(name: string): string {
  // Remove existing spacers and convert to uppercase
  const clean = name.replace(/[•·.\s]/g, '').toUpperCase();
  return clean;
}

/**
 * Gets the fee tier label for display.
 */
export function getFeeTierLabel(feeTier: number): string {
  const percentage = feeTier / 10000;
  return `${percentage}%`;
}

/**
 * Available fee tiers for selection.
 */
export const FEE_TIERS = [
  { value: 5000, label: '0.5%', description: 'Lowest fee tier' },
  { value: 10000, label: '1%', description: 'Standard fee tier' },
  { value: 30000, label: '3%', description: 'Higher fee tier' },
  { value: 50000, label: '5%', description: 'Premium fee tier' },
];
