// ============================================
// Wallet Types
// ============================================

export interface WalletAccount {
  address: string;
  publicKey: string;
  purpose: 'payment' | 'ordinals';
}

export interface ConnectedWallet {
  paymentAddress: string;      // Native Segwit for payments (bc1q...)
  ordinalsAddress: string;     // Taproot for ordinals/runes (bc1p...)
  publicKey: string;
  connected: boolean;
}

// ============================================
// RadFi API Types
// ============================================

export interface AuthResult {
  success: boolean;
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  error?: string;
}

export interface EtchAddressResponse {
  success: boolean;
  data?: {
    etchAddress: string;
    feeEstimate: number;
    commitFee: number;
    revealFee: number;
  };
  error?: string;
}

export interface EtchCommitParams {
  runeName: string;
  inscriptionType: string;
  inscriptionContent: string;
  userAddress: string;
  feeTier: number;               // 5000 = 0.5%, 10000 = 1%, up to 100000
  diamondHandRewardRate: number; // 0-1, share of 66.67% trading fees
  blockWithdrawals: boolean;     // Prevent withdrawals from RadFi
  addLpSatsRate: number;         // 0-1, % of raised funds for LP
}

export interface EtchCommitResponse {
  success: boolean;
  data?: {
    psbtBase64: string;
    inputsToSign: number[];
    commitTxId?: string;
    feeRate: number;
  };
  error?: string;
}

export interface EtchMetadata {
  runeName: string;
  symbol: string;
  creator: string;
  description: string;
  displayTicker: string;
  social: {
    x?: string;
    telegram?: string;
    website?: string;
  };
}

export interface EtchSubmitResponse {
  success: boolean;
  data?: {
    runeId: string;
    txId: string;
    blockHeight?: number;
  };
  error?: string;
}

export interface TransactionParams {
  type: 'swap' | 'init-liquidity-pool' | 'provide-liquidity' | 'withdraw-liquidity' | 'collect-fee' | 'transfer';
  params: Record<string, unknown>;
}

export interface TransactionResponse {
  success: boolean;
  data?: {
    psbtBase64: string;
    inputsToSign: number[];
    feeRate: number;
  };
  error?: string;
}

export interface SignTransactionResponse {
  success: boolean;
  data?: {
    txId: string;
    broadcasted: boolean;
  };
  error?: string;
}

export interface MempoolFeeResponse {
  success: boolean;
  data?: {
    fastestFee: number;
    halfHourFee: number;
    hourFee: number;
    economyFee: number;
  };
  error?: string;
}

// ============================================
// Launch Configuration Types
// ============================================

export interface LaunchConfig {
  // Token Details
  runeName: string;
  symbol: string;
  description: string;
  displayTicker: string;

  // Inscription
  inscriptionType: 'text' | 'image';
  inscriptionContent: string;

  // Fee Configuration
  feeTier: number;              // 5000 = 0.5%
  diamondHandRate: number;      // 0-1
  lpAllocation: number;         // 0-1, default 0.2 (20%)

  // Social Links
  twitter?: string;
  telegram?: string;
  website?: string;

  // User Info
  userAddress: string;
}

export interface LaunchResult {
  success: boolean;
  runeId?: string;
  txId?: string;
  error?: string;
}

// ============================================
// Airdrop Types
// ============================================

export interface RawRecipient {
  rawAddress: string;
  rawAmount?: string;
}

export interface NormalizedRecipient {
  receiverAddress: string;  // Taproot address (bc1p...)
  tokenAmount: bigint;
  originalAddress: string;
  humanReadableAmount: string;
}

export interface AirdropConfig {
  runeId: string;
  recipients: RawRecipient[];
  uniformAmount?: string;        // Used if recipient doesn't have custom amount
  decimals: number;
}

export interface AirdropProgress {
  completed: number;
  total: number;
  successful: number;
  failed: number;
  currentRecipient?: string;
}

export interface AirdropResult {
  success: boolean;
  totalSent: number;
  totalFailed: number;
  results: TransferResult[];
}

export interface TransferResult {
  success: boolean;
  recipient: string;
  amount: string;
  txId?: string;
  error?: string;
}

// ============================================
// Flywheel / Affiliate Fee Types
// ============================================

export interface FlywheelConfig {
  enabled: boolean;

  // Affiliate fee on swaps
  affiliateFeeBps: number;        // 10000 = 1%

  // How affiliate fees are distributed
  allocation: {
    lpRewards: number;            // % to LP stakers
    buybacks: number;             // % to token buybacks
    treasury: number;             // % to project treasury
    holderAirdrops: number;       // % to holder rewards
  };
}

export interface AffiliateSwapParams {
  partnerFeeBps: number;
  partnerFeeRecipient: string;
}

// ============================================
// UI State Types
// ============================================

export type TabType = 'launch' | 'airdrop' | 'flywheel' | 'tokens' | 'trading';

export interface ConsoleMessage {
  id: string;
  timestamp: Date;
  type: 'info' | 'success' | 'error' | 'warning';
  message: string;
}

export interface AppState {
  wallet: ConnectedWallet | null;
  authenticated: boolean;
  activeTab: TabType;
  consoleMessages: ConsoleMessage[];
  isLoading: boolean;
  loadingMessage?: string;
}

// ============================================
// Token / Pool Types
// ============================================

export interface TokenInfo {
  runeId: string;
  runeName: string;
  symbol: string;
  displayTicker: string;
  totalSupply: string;
  decimals: number;
  creator: string;
  createdAt: string;
  marketCap?: string;
  volume24h?: string;
  priceUsd?: string;
}

export interface PoolInfo {
  poolId: string;
  runeId: string;
  runeName: string;
  tvl: string;
  volume24h: string;
  feeTier: number;
  lpTokenSupply: string;
}

export interface TopHolder {
  address: string;
  balance: string;
  percentage: number;
  rank: number;
}
