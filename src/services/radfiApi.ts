/**
 * RadFi API Client
 *
 * Handles all communication with the RadFi API including:
 * - Authentication (BIP322 + JWT)
 * - Rune etching (get address, commit, submit)
 * - Transactions (create, sign, broadcast)
 * - Token and pool queries
 */

import { logger } from '../utils/logger';
import type {
  AuthResult,
  EtchAddressResponse,
  EtchCommitParams,
  EtchCommitResponse,
  EtchMetadata,
  EtchSubmitResponse,
  TransactionResponse,
  SignTransactionResponse,
  MempoolFeeResponse,
  TokenInfo,
  PoolInfo,
  TopHolder,
} from '../types';

const RADFI_API = import.meta.env.VITE_RADFI_API || 'https://staging.api.radfi.co';

// Retry configuration
export const MAX_RETRIES = 3
export const BASE_DELAY_MS = 1000

export async function withRetry<T>(
  fn: () => Promise<T>,
  retries = MAX_RETRIES
): Promise<T> {
  let lastError: Error | null = null

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn()
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error))

      // Don't retry on auth errors (4xx)
      if (lastError.message.includes('401') ||
        lastError.message.includes('403') ||
        lastError.message.includes('400')) {
        throw lastError
      }

      if (attempt < retries) {
        // Exponential backoff with jitter
        const delay = BASE_DELAY_MS * Math.pow(2, attempt) + Math.random() * 500
        await new Promise(resolve => setTimeout(resolve, delay))
      }
    }
  }

  throw lastError
}

class RadFiApiClient {
  private accessToken: string | null = null;
  private refreshToken: string | null = null;
  private tokenExpiresAt: number = 0;

  // ============================================
  // Token Management
  // ============================================

  setTokens(accessToken: string, refreshToken: string, expiresIn: number = 600) {
    this.accessToken = accessToken;
    this.refreshToken = refreshToken;
    this.tokenExpiresAt = Date.now() + (expiresIn * 1000);

    // Persist to localStorage
    localStorage.setItem('radfi_access_token', accessToken);
    localStorage.setItem('radfi_refresh_token', refreshToken);
    localStorage.setItem('radfi_token_expires', this.tokenExpiresAt.toString());

    logger.log('radfiApi.ts: Tokens stored, expires in', expiresIn, 'seconds');
  }

  loadTokensFromStorage(): boolean {
    const accessToken = localStorage.getItem('radfi_access_token');
    const refreshToken = localStorage.getItem('radfi_refresh_token');
    const expiresAt = localStorage.getItem('radfi_token_expires');

    if (accessToken && refreshToken && expiresAt) {
      this.accessToken = accessToken;
      this.refreshToken = refreshToken;
      this.tokenExpiresAt = parseInt(expiresAt, 10);

      // Check if token is expired
      if (Date.now() >= this.tokenExpiresAt) {
        logger.log('radfiApi.ts: Stored token is expired');
        return false;
      }

      logger.log('radfiApi.ts: Loaded tokens from storage');
      return true;
    }

    return false;
  }

  clearTokens() {
    this.accessToken = null;
    this.refreshToken = null;
    this.tokenExpiresAt = 0;
    localStorage.removeItem('radfi_access_token');
    localStorage.removeItem('radfi_refresh_token');
    localStorage.removeItem('radfi_token_expires');
    logger.log('radfiApi.ts: Tokens cleared');
  }

  isAuthenticated(): boolean {
    return this.accessToken !== null && Date.now() < this.tokenExpiresAt;
  }

  getTokenExpiresAt(): number {
    return this.tokenExpiresAt;
  }

  // ============================================
  // HTTP Helpers
  // ============================================

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${RADFI_API}${endpoint}`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...options.headers as Record<string, string>,
    };

    // Add auth header if we have a token
    if (this.accessToken) {
      headers['Authorization'] = `Bearer ${this.accessToken}`;
    }

    logger.log(`radfiApi.ts: ${options.method || 'GET'} ${endpoint}`);

    const response = await withRetry(() => fetch(url, {
      ...options,
      headers,
    }));

    const data = await response.json();

    if (!response.ok) {
      logger.error('radfiApi.ts: API error:', data);
      throw new Error(data.message || data.error || `API error: ${response.status}`);
    }

    return data;
  }

  private async get<T>(endpoint: string, params?: Record<string, string>): Promise<T> {
    let url = endpoint;
    if (params) {
      const searchParams = new URLSearchParams(params);
      url += `?${searchParams.toString()}`;
    }
    return this.request<T>(url, { method: 'GET' });
  }

  private async post<T>(endpoint: string, body: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  // ============================================
  // Authentication
  // ============================================

  async authenticate(
    message: string,
    signature: string,
    address: string,
    publicKey: string
  ): Promise<AuthResult> {
    try {
      const response = await this.post<{
        data: {
          accessToken: string;
          refreshToken: string;
          expiresIn?: number;
        };
      }>('/api/auth/authenticate', {
        message,
        signature,
        address,
        publicKey,
      });

      const { accessToken, refreshToken, expiresIn } = response.data;
      this.setTokens(accessToken, refreshToken, expiresIn || 600);

      return {
        success: true,
        accessToken,
        refreshToken,
        expiresAt: this.tokenExpiresAt,
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Authentication failed';
      logger.error('radfiApi.ts: Authentication failed:', errorMessage);
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  async refreshAccessToken(): Promise<AuthResult> {
    if (!this.refreshToken) {
      return { success: false, error: 'No refresh token available' };
    }

    try {
      const response = await this.post<{
        data: {
          accessToken: string;
          refreshToken: string;
          expiresIn?: number;
        };
      }>('/api/auth/refresh', {
        refreshToken: this.refreshToken,
      });

      const { accessToken, refreshToken, expiresIn } = response.data;
      this.setTokens(accessToken, refreshToken, expiresIn || 600);

      return {
        success: true,
        accessToken,
        refreshToken,
        expiresAt: this.tokenExpiresAt,
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Token refresh failed';
      this.clearTokens();
      return { success: false, error: errorMessage };
    }
  }

  // ============================================
  // Etching Endpoints
  // ============================================

  async getEtchAddress(
    runeName: string,
    inscriptionType: string,
    inscriptionContent: string
  ): Promise<EtchAddressResponse> {
    try {
      const response = await this.get<{ data: EtchAddressResponse['data'] }>(
        '/api/etch/get-etch-address',
        { runeName, inscriptionType, inscriptionContent }
      );
      return { success: true, data: response.data };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to get etch address';
      return { success: false, error: errorMessage };
    }
  }

  async buildCommitTx(params: EtchCommitParams): Promise<EtchCommitResponse> {
    try {
      const response = await this.post<{ data: EtchCommitResponse['data'] }>(
        '/api/etch/commit-tx',
        params
      );
      return { success: true, data: response.data };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to build commit transaction';
      return { success: false, error: errorMessage };
    }
  }

  async submitEtching(
    signedBase64Psbt: string,
    metadata: EtchMetadata
  ): Promise<EtchSubmitResponse> {
    try {
      const response = await this.post<{ data: EtchSubmitResponse['data'] }>(
        '/api/etch/submit-etching',
        { signedBase64Psbt, ...metadata }
      );
      return { success: true, data: response.data };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to submit etching';
      return { success: false, error: errorMessage };
    }
  }

  async getEtchedRunes(userAddress?: string): Promise<{ success: boolean; data?: TokenInfo[]; error?: string }> {
    try {
      const params = userAddress ? { userAddress } : undefined;
      const response = await this.get<{ data: TokenInfo[] }>('/api/etch/runes', params);
      return { success: true, data: response.data };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to get etched runes';
      return { success: false, error: errorMessage };
    }
  }

  async getTopHolders(runeId: string, limit: number = 100): Promise<{ success: boolean; data?: TopHolder[]; error?: string }> {
    try {
      const response = await this.get<{ data: TopHolder[] }>(
        '/api/etch/top-holders',
        { runeId, limit: limit.toString() }
      );
      return { success: true, data: response.data };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to get top holders';
      return { success: false, error: errorMessage };
    }
  }

  async buildRewardTx(runeId: string, userAddress: string): Promise<TransactionResponse> {
    try {
      const response = await this.post<{ data: TransactionResponse['data'] }>(
        '/api/etch/build-get-reward-tx',
        { runeId, userAddress }
      );
      return { success: true, data: response.data };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to build reward transaction';
      return { success: false, error: errorMessage };
    }
  }

  // ============================================
  // Transaction Endpoints
  // ============================================

  async createTransaction(
    type: string,
    params: Record<string, unknown>
  ): Promise<TransactionResponse> {
    try {
      const response = await this.post<{ data: TransactionResponse['data'] }>(
        '/api/transactions',
        { type, params }
      );
      return { success: true, data: response.data };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to create transaction';
      return { success: false, error: errorMessage };
    }
  }

  async signAndBroadcast(
    userAddress: string,
    signedBase64Tx: string
  ): Promise<SignTransactionResponse> {
    try {
      const response = await this.post<{ data: SignTransactionResponse['data'] }>(
        '/api/transactions/sign',
        { userAddress, signedBase64Tx }
      );
      return { success: true, data: response.data };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to sign and broadcast transaction';
      return { success: false, error: errorMessage };
    }
  }

  async getMempoolFees(): Promise<MempoolFeeResponse> {
    try {
      const response = await this.get<{ data: MempoolFeeResponse['data'] }>(
        '/api/transactions/mempool-fee'
      );
      return { success: true, data: response.data };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to get mempool fees';
      return { success: false, error: errorMessage };
    }
  }

  // ============================================
  // Token & Pool Endpoints
  // ============================================

  async getTokens(): Promise<{ success: boolean; data?: TokenInfo[]; error?: string }> {
    try {
      const response = await this.get<{ data: TokenInfo[] }>('/api/tokens');
      return { success: true, data: response.data };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to get tokens';
      return { success: false, error: errorMessage };
    }
  }

  async getTokenDetails(runeId: string): Promise<{ success: boolean; data?: TokenInfo; error?: string }> {
    try {
      const response = await this.get<{ data: TokenInfo }>(
        '/api/tokens/details',
        { runeId }
      );
      return { success: true, data: response.data };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to get token details';
      return { success: false, error: errorMessage };
    }
  }

  async getPools(): Promise<{ success: boolean; data?: PoolInfo[]; error?: string }> {
    try {
      const response = await this.get<{ data: PoolInfo[] }>('/api/pools');
      return { success: true, data: response.data };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to get pools';
      return { success: false, error: errorMessage };
    }
  }

  async simulatePoolMigration(runeId: string): Promise<{ success: boolean; data?: Record<string, unknown>; error?: string }> {
    try {
      const response = await this.post<{ data: Record<string, unknown> }>(
        '/api/pools/simulate-migration',
        { runeId }
      );
      return { success: true, data: response.data };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to simulate pool migration';
      return { success: false, error: errorMessage };
    }
  }

  // ============================================
  // Trading Wallet Endpoints
  // ============================================

  async createTradingWallet(params: {
    userAddress: string;
    userPublicKey: string;
  }): Promise<{ success: boolean; data?: { address: string; publicKey: string }; error?: string }> {
    try {
      const response = await this.post<{ data: { address: string; publicKey: string } }>(
        '/api/trading-wallet/create',
        params
      );
      return { success: true, data: response.data };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to create trading wallet';
      return { success: false, error: errorMessage };
    }
  }

  async getTradingWallet(userAddress: string): Promise<{
    success: boolean;
    data?: { address: string; publicKey: string; createdAt: string };
    error?: string;
  }> {
    try {
      const response = await this.get<{ data: { address: string; publicKey: string; createdAt: string } }>(
        '/api/trading-wallet',
        { userAddress }
      );
      return { success: true, data: response.data };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to get trading wallet';
      return { success: false, error: errorMessage };
    }
  }

  async getTradingWalletBalance(walletAddress: string): Promise<{
    success: boolean;
    data?: {
      btcBalance: number;
      tokens: Array<{
        runeId: string;
        runeName: string;
        symbol: string;
        balance: string;
        decimals: number;
      }>;
    };
    error?: string;
  }> {
    try {
      const response = await this.get<{
        data: {
          btcBalance: number;
          tokens: Array<{
            runeId: string;
            runeName: string;
            symbol: string;
            balance: string;
            decimals: number;
          }>;
        };
      }>('/api/trading-wallet/balance', { walletAddress });
      return { success: true, data: response.data };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to get wallet balance';
      return { success: false, error: errorMessage };
    }
  }

  // ============================================
  // Volume Bot Endpoints
  // ============================================

  async createVolumeBot(config: {
    tokenId: string;
    tokenSymbol: string;
    depositAmountSats: number;
    strategy: string;
    tradeIntervalSeconds: number;
    tradeAmountPercent: number;
    maxSlippageBps: number;
    runDurationHours: number;
  }): Promise<{ success: boolean; data?: { botId: string }; error?: string }> {
    try {
      const response = await this.post<{ data: { botId: string } }>(
        '/api/volume-bot/create',
        config
      );
      return { success: true, data: response.data };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to create volume bot';
      return { success: false, error: errorMessage };
    }
  }

  async startVolumeBot(botId: string): Promise<{ success: boolean; error?: string }> {
    try {
      await this.post<{ data: unknown }>('/api/volume-bot/start', { botId });
      return { success: true };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to start volume bot';
      return { success: false, error: errorMessage };
    }
  }

  async stopVolumeBot(botId: string): Promise<{ success: boolean; error?: string }> {
    try {
      await this.post<{ data: unknown }>('/api/volume-bot/stop', { botId });
      return { success: true };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to stop volume bot';
      return { success: false, error: errorMessage };
    }
  }

  async getVolumeBotStatus(botId: string): Promise<{
    success: boolean;
    data?: {
      status: 'pending' | 'running' | 'paused' | 'stopped' | 'completed';
      stats: {
        tradesExecuted: number;
        volumeGenerated: number;
        feesSpent: number;
        profitLoss: number;
        successRate: number;
        currentBalance: number;
        lastTradeAt?: string;
      };
    };
    error?: string;
  }> {
    try {
      const response = await this.get<{
        data: {
          status: 'pending' | 'running' | 'paused' | 'stopped' | 'completed';
          stats: {
            tradesExecuted: number;
            volumeGenerated: number;
            feesSpent: number;
            profitLoss: number;
            successRate: number;
            currentBalance: number;
            lastTradeAt?: string;
          };
        };
      }>('/api/volume-bot/status', { botId });
      return { success: true, data: response.data };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to get bot status';
      return { success: false, error: errorMessage };
    }
  }

  async getVolumeBots(): Promise<{
    success: boolean;
    data?: Array<{
      id: string;
      config: Record<string, unknown>;
      status: string;
      createdAt: string;
      stats: Record<string, unknown>;
    }>;
    error?: string;
  }> {
    try {
      const response = await this.get<{
        data: Array<{
          id: string;
          config: Record<string, unknown>;
          status: string;
          createdAt: string;
          stats: Record<string, unknown>;
        }>;
      }>('/api/volume-bot/list');
      return { success: true, data: response.data };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to get volume bots';
      return { success: false, error: errorMessage };
    }
  }

  async getVolumeBotTrades(botId: string): Promise<{
    success: boolean;
    data?: Array<{
      timestamp: string;
      type: 'buy' | 'sell';
      amountBtc: number;
      amountTokens: string;
      pricePerToken: number;
      success: boolean;
      txId?: string;
      error?: string;
    }>;
    error?: string;
  }> {
    try {
      const response = await this.get<{
        data: Array<{
          timestamp: string;
          type: 'buy' | 'sell';
          amountBtc: number;
          amountTokens: string;
          pricePerToken: number;
          success: boolean;
          txId?: string;
          error?: string;
        }>;
      }>('/api/volume-bot/trades', { botId });
      return { success: true, data: response.data };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to get bot trades';
      return { success: false, error: errorMessage };
    }
  }

  // ============================================
  // Market Maker Endpoints
  // ============================================

  async createMarketMaker(config: {
    tokenId: string;
    tokenSymbol: string;
    depositBtcSats: number;
    depositTokenAmount: string;
    spreadBps: number;
    rebalanceThreshold: number;
    strategy: string;
    maxPositionSize: number;
  }): Promise<{ success: boolean; data?: { mmId: string }; error?: string }> {
    try {
      const response = await this.post<{ data: { mmId: string } }>(
        '/api/market-maker/create',
        config
      );
      return { success: true, data: response.data };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to create market maker';
      return { success: false, error: errorMessage };
    }
  }

  async startMarketMaker(mmId: string): Promise<{ success: boolean; error?: string }> {
    try {
      await this.post<{ data: unknown }>('/api/market-maker/start', { mmId });
      return { success: true };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to start market maker';
      return { success: false, error: errorMessage };
    }
  }

  async stopMarketMaker(mmId: string): Promise<{ success: boolean; error?: string }> {
    try {
      await this.post<{ data: unknown }>('/api/market-maker/stop', { mmId });
      return { success: true };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to stop market maker';
      return { success: false, error: errorMessage };
    }
  }

  async getMarketMakerStatus(mmId: string): Promise<{
    success: boolean;
    data?: {
      status: string;
      stats: Record<string, unknown>;
    };
    error?: string;
  }> {
    try {
      const response = await this.get<{
        data: {
          status: string;
          stats: Record<string, unknown>;
        };
      }>('/api/market-maker/status', { mmId });
      return { success: true, data: response.data };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to get market maker status';
      return { success: false, error: errorMessage };
    }
  }

  async getMarketMakers(): Promise<{
    success: boolean;
    data?: Array<Record<string, unknown>>;
    error?: string;
  }> {
    try {
      const response = await this.get<{
        data: Array<Record<string, unknown>>;
      }>('/api/market-maker/list');
      return { success: true, data: response.data };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to get market makers';
      return { success: false, error: errorMessage };
    }
  }
}

// Export singleton instance
export const radfiApi = new RadFiApiClient();
export default radfiApi;
