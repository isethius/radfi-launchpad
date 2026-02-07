/**
 * Affiliate Fee / Flywheel Service
 *
 * Configures and manages affiliate fees that power the flywheel mechanism.
 * RadFi's affiliate system allows collecting fees on swaps that can fund:
 * - LP rewards
 * - Token buybacks
 * - Treasury
 * - Holder airdrops
 */

import { logger } from '../utils/logger';
import type { FlywheelConfig, AffiliateSwapParams } from '../types';

// Environment config
const PARTNER_FEE_BPS = parseInt(import.meta.env.VITE_PARTNER_FEE_BPS || '5000', 10);
const PARTNER_FEE_RECIPIENT = import.meta.env.VITE_PARTNER_FEE_RECIPIENT || '';

// Default flywheel configuration
export const DEFAULT_FLYWHEEL_CONFIG: FlywheelConfig = {
  enabled: true,
  affiliateFeeBps: 10000, // 1%
  allocation: {
    lpRewards: 40,
    buybacks: 30,
    treasury: 20,
    holderAirdrops: 10,
  },
};

// Launchpad fee configuration - our competitive advantage
export const LAUNCHPAD_FEE_CONFIG = {
  // RadFi pool fee tier (minimum allowed)
  poolFeeTier: 5000, // 0.5% - lowest tier

  // Our launchpad fee via affiliate system
  partnerFeeBps: PARTNER_FEE_BPS, // Default 0.5%
  partnerFeeRecipient: PARTNER_FEE_RECIPIENT,

  // Marketing message
  competitiveAdvantage: {
    ourFee: '0.5%',
    competitorAvg: '1-5%',
    creatorShare: '99.5%',
  },
};

/**
 * Converts basis points to percentage.
 */
export function bpsToPercentage(bps: number): number {
  return bps / 10000;
}

/**
 * Converts percentage to basis points.
 */
export function percentageToBps(percentage: number): number {
  return Math.round(percentage * 10000);
}

/**
 * Formats basis points for display.
 */
export function formatBps(bps: number): string {
  const percentage = bps / 10000;
  return `${percentage}%`;
}

/**
 * Calculates affiliate fee amount from input.
 * Formula: floor((amountIn * partnerFeeBps) / 1,000,000)
 */
export function calculateAffiliateFee(amountIn: bigint, partnerFeeBps: number): bigint {
  return (amountIn * BigInt(partnerFeeBps)) / BigInt(1_000_000);
}

/**
 * Gets affiliate swap parameters for RadFi API.
 */
export function getAffiliateSwapParams(config?: Partial<FlywheelConfig>): AffiliateSwapParams {
  const feeBps = config?.affiliateFeeBps ?? LAUNCHPAD_FEE_CONFIG.partnerFeeBps;
  const recipient = LAUNCHPAD_FEE_CONFIG.partnerFeeRecipient;

  if (!recipient) {
    logger.warn('affiliateFees.ts: No partner fee recipient configured');
  }

  return {
    partnerFeeBps: feeBps,
    partnerFeeRecipient: recipient,
  };
}

/**
 * Validates flywheel allocation percentages.
 * Total must equal 100.
 */
export function validateFlywheelAllocation(allocation: FlywheelConfig['allocation']): {
  valid: boolean;
  error?: string;
} {
  const total = allocation.lpRewards + allocation.buybacks + allocation.treasury + allocation.holderAirdrops;

  if (total !== 100) {
    return {
      valid: false,
      error: `Allocation must total 100%, currently ${total}%`,
    };
  }

  if (Object.values(allocation).some(v => v < 0)) {
    return {
      valid: false,
      error: 'Allocation percentages cannot be negative',
    };
  }

  return { valid: true };
}

/**
 * Calculates flywheel distribution from collected fees.
 */
export function calculateFlywheelDistribution(
  totalFees: bigint,
  allocation: FlywheelConfig['allocation']
): {
  lpRewards: bigint;
  buybacks: bigint;
  treasury: bigint;
  holderAirdrops: bigint;
} {
  const lpRewards = (totalFees * BigInt(allocation.lpRewards)) / BigInt(100);
  const buybacks = (totalFees * BigInt(allocation.buybacks)) / BigInt(100);
  const treasury = (totalFees * BigInt(allocation.treasury)) / BigInt(100);
  const holderAirdrops = (totalFees * BigInt(allocation.holderAirdrops)) / BigInt(100);

  return { lpRewards, buybacks, treasury, holderAirdrops };
}

/**
 * Gets comparative fee information for marketing.
 */
export function getCompetitiveInfo(): {
  feature: string;
  ourLaunchpad: string;
  competitors: string;
}[] {
  return [
    { feature: 'Pool Fee', ourLaunchpad: '0.5% (min)', competitors: '1-3%' },
    { feature: 'Launchpad Fee', ourLaunchpad: '0.5%', competitors: '1-5%' },
    { feature: 'Creator Share', ourLaunchpad: '99%+', competitors: '95-98%' },
    { feature: 'Auto Airdrop', ourLaunchpad: 'Yes', competitors: 'Mostly No' },
    { feature: 'Flywheel', ourLaunchpad: 'Yes', competitors: 'No' },
    { feature: 'Diamond Hands', ourLaunchpad: 'Yes (via RadFi)', competitors: 'No' },
    { feature: 'Bitcoin L1', ourLaunchpad: 'Yes', competitors: 'Some L2' },
  ];
}

/**
 * Creates a flywheel config from user inputs.
 */
export function createFlywheelConfig(
  enabled: boolean,
  feeBps: number,
  lpRewards: number,
  buybacks: number,
  treasury: number,
  holderAirdrops: number
): FlywheelConfig {
  return {
    enabled,
    affiliateFeeBps: feeBps,
    allocation: {
      lpRewards,
      buybacks,
      treasury,
      holderAirdrops,
    },
  };
}

/**
 * Presets for common flywheel configurations.
 */
export const FLYWHEEL_PRESETS = {
  balanced: {
    name: 'Balanced',
    description: 'Even distribution across all uses',
    config: {
      enabled: true,
      affiliateFeeBps: 10000,
      allocation: { lpRewards: 25, buybacks: 25, treasury: 25, holderAirdrops: 25 },
    },
  },
  lpFocused: {
    name: 'LP Focused',
    description: 'Maximize liquidity provider rewards',
    config: {
      enabled: true,
      affiliateFeeBps: 10000,
      allocation: { lpRewards: 50, buybacks: 20, treasury: 20, holderAirdrops: 10 },
    },
  },
  buybackHeavy: {
    name: 'Buyback Heavy',
    description: 'Focus on token price support',
    config: {
      enabled: true,
      affiliateFeeBps: 10000,
      allocation: { lpRewards: 20, buybacks: 50, treasury: 20, holderAirdrops: 10 },
    },
  },
  holderRewards: {
    name: 'Holder Rewards',
    description: 'Reward loyal token holders',
    config: {
      enabled: true,
      affiliateFeeBps: 10000,
      allocation: { lpRewards: 30, buybacks: 20, treasury: 10, holderAirdrops: 40 },
    },
  },
};
