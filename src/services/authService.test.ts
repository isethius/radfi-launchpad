import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { authenticateWithRadFi, signOut, isAuthenticated, refreshTokenIfNeeded } from './authService'

// Mock sats-connect
const mockWalletRequest = vi.fn()
vi.mock('sats-connect', () => ({
  default: {
    request: (method: string, params: unknown) => mockWalletRequest(method, params),
  },
  MessageSigningProtocols: {
    BIP322: 'BIP322',
  },
}))

// Mock radfiApi
const mockRadfiApi = {
  loadTokensFromStorage: vi.fn(),
  isAuthenticated: vi.fn(),
  authenticate: vi.fn(),
  clearTokens: vi.fn(),
  refreshAccessToken: vi.fn(),
}

vi.mock('./radfiApi', () => ({
  radfiApi: {
    loadTokensFromStorage: () => mockRadfiApi.loadTokensFromStorage(),
    isAuthenticated: () => mockRadfiApi.isAuthenticated(),
    authenticate: (...args: unknown[]) => mockRadfiApi.authenticate(...args),
    clearTokens: () => mockRadfiApi.clearTokens(),
    refreshAccessToken: () => mockRadfiApi.refreshAccessToken(),
  },
}))

// Mock logger
vi.mock('../utils/logger', () => ({
  logger: {
    log: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
  },
}))

describe('authService', () => {
  const testWalletAddress = 'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0'
  const testPublicKey = 'testpubkey123abc'

  beforeEach(() => {
    vi.clearAllMocks()
    mockRadfiApi.loadTokensFromStorage.mockReturnValue(false)
    mockRadfiApi.isAuthenticated.mockReturnValue(false)
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  // ============================================
  // authenticateWithRadFi Tests
  // ============================================
  describe('authenticateWithRadFi', () => {
    describe('with existing valid tokens', () => {
      it('returns success when valid tokens exist in storage', async () => {
        mockRadfiApi.loadTokensFromStorage.mockReturnValue(true)
        mockRadfiApi.isAuthenticated.mockReturnValue(true)

        const result = await authenticateWithRadFi(testWalletAddress, testPublicKey)

        expect(result.success).toBe(true)
        expect(mockWalletRequest).not.toHaveBeenCalled()
      })

      it('does not request new signature when tokens are valid', async () => {
        mockRadfiApi.loadTokensFromStorage.mockReturnValue(true)
        mockRadfiApi.isAuthenticated.mockReturnValue(true)

        await authenticateWithRadFi(testWalletAddress, testPublicKey)

        expect(mockWalletRequest).not.toHaveBeenCalled()
        expect(mockRadfiApi.authenticate).not.toHaveBeenCalled()
      })
    })

    describe('new authentication flow', () => {
      it('requests BIP322 signature from wallet', async () => {
        mockWalletRequest.mockResolvedValue({
          status: 'success',
          result: { signature: 'test_signature_base64' },
        })
        mockRadfiApi.authenticate.mockResolvedValue({ success: true })

        await authenticateWithRadFi(testWalletAddress, testPublicKey)

        expect(mockWalletRequest).toHaveBeenCalledWith('signMessage', expect.objectContaining({
          address: testWalletAddress,
          message: expect.stringContaining('Sign in to RadFi Launchpad'),
          protocol: 'BIP322',
        }))
      })

      it('includes timestamp in sign message', async () => {
        const beforeTimestamp = Date.now()
        mockWalletRequest.mockResolvedValue({
          status: 'success',
          result: { signature: 'test_signature_base64' },
        })
        mockRadfiApi.authenticate.mockResolvedValue({ success: true })

        await authenticateWithRadFi(testWalletAddress, testPublicKey)
        const afterTimestamp = Date.now()

        const callArgs = mockWalletRequest.mock.calls[0][1] as { message: string }
        const messageTimestamp = parseInt(callArgs.message.match(/Timestamp: (\d+)/)?.[1] || '0')

        expect(messageTimestamp).toBeGreaterThanOrEqual(beforeTimestamp)
        expect(messageTimestamp).toBeLessThanOrEqual(afterTimestamp)
      })

      it('includes nonce in sign message', async () => {
        mockWalletRequest.mockResolvedValue({
          status: 'success',
          result: { signature: 'test_signature_base64' },
        })
        mockRadfiApi.authenticate.mockResolvedValue({ success: true })

        await authenticateWithRadFi(testWalletAddress, testPublicKey)

        const callArgs = mockWalletRequest.mock.calls[0][1] as { message: string }
        expect(callArgs.message).toMatch(/Nonce: [a-z0-9]+/)
      })

      it('submits signature to RadFi API', async () => {
        const testSignature = 'test_signature_base64'
        mockWalletRequest.mockResolvedValue({
          status: 'success',
          result: { signature: testSignature },
        })
        mockRadfiApi.authenticate.mockResolvedValue({ success: true })

        await authenticateWithRadFi(testWalletAddress, testPublicKey)

        expect(mockRadfiApi.authenticate).toHaveBeenCalledWith(
          expect.stringContaining('Sign in to RadFi Launchpad'),
          testSignature,
          testWalletAddress,
          testPublicKey
        )
      })

      it('returns success result from API', async () => {
        mockWalletRequest.mockResolvedValue({
          status: 'success',
          result: { signature: 'test_signature' },
        })
        mockRadfiApi.authenticate.mockResolvedValue({
          success: true,
          accessToken: 'access123',
          refreshToken: 'refresh123',
        })

        const result = await authenticateWithRadFi(testWalletAddress, testPublicKey)

        expect(result.success).toBe(true)
      })

      it('returns error result from API', async () => {
        mockWalletRequest.mockResolvedValue({
          status: 'success',
          result: { signature: 'test_signature' },
        })
        mockRadfiApi.authenticate.mockResolvedValue({
          success: false,
          error: 'Invalid signature',
        })

        const result = await authenticateWithRadFi(testWalletAddress, testPublicKey)

        expect(result.success).toBe(false)
        expect(result.error).toBe('Invalid signature')
      })
    })

    describe('wallet signature failures', () => {
      it('handles wallet signature rejection', async () => {
        mockWalletRequest.mockResolvedValue({
          status: 'error',
          error: { message: 'Signature request failed' },
        })

        const result = await authenticateWithRadFi(testWalletAddress, testPublicKey)

        expect(result.success).toBe(false)
        expect(result.error).toBe('Signature request failed')
        expect(mockRadfiApi.authenticate).not.toHaveBeenCalled()
      })

      it('handles wallet signature rejection with no message', async () => {
        mockWalletRequest.mockResolvedValue({
          status: 'error',
          error: {},
        })

        const result = await authenticateWithRadFi(testWalletAddress, testPublicKey)

        expect(result.success).toBe(false)
        expect(result.error).toBe('Signature request failed')
      })
    })

    describe('error handling', () => {
      it('handles user rejection error', async () => {
        mockWalletRequest.mockRejectedValue(new Error('User rejected the request'))

        const result = await authenticateWithRadFi(testWalletAddress, testPublicKey)

        expect(result.success).toBe(false)
        expect(result.error).toContain('rejected')
      })

      it('handles user cancel error', async () => {
        mockWalletRequest.mockRejectedValue(new Error('Request cancelled by user'))

        const result = await authenticateWithRadFi(testWalletAddress, testPublicKey)

        expect(result.success).toBe(false)
        expect(result.error).toContain('rejected')
      })

      it('handles user denied error', async () => {
        mockWalletRequest.mockRejectedValue(new Error('Access denied'))

        const result = await authenticateWithRadFi(testWalletAddress, testPublicKey)

        expect(result.success).toBe(false)
        expect(result.error).toContain('rejected')
      })

      it('handles network error', async () => {
        mockWalletRequest.mockResolvedValue({
          status: 'success',
          result: { signature: 'test_signature' },
        })
        mockRadfiApi.authenticate.mockRejectedValue(new Error('Network error'))

        const result = await authenticateWithRadFi(testWalletAddress, testPublicKey)

        expect(result.success).toBe(false)
        expect(result.error).toBe('Network error')
      })

      it('handles non-Error exceptions', async () => {
        mockWalletRequest.mockRejectedValue('Unknown error string')

        const result = await authenticateWithRadFi(testWalletAddress, testPublicKey)

        expect(result.success).toBe(false)
        // Non-Error exceptions are converted to a generic message
        expect(result.error).toBe('Authentication failed')
      })

      it('handles timeout errors', async () => {
        mockWalletRequest.mockRejectedValue(new Error('Request timed out'))

        const result = await authenticateWithRadFi(testWalletAddress, testPublicKey)

        expect(result.success).toBe(false)
        expect(result.error).toBe('Request timed out')
      })
    })
  })

  // ============================================
  // signOut Tests
  // ============================================
  describe('signOut', () => {
    it('clears tokens from storage', () => {
      signOut()

      expect(mockRadfiApi.clearTokens).toHaveBeenCalledTimes(1)
    })
  })

  // ============================================
  // isAuthenticated Tests
  // ============================================
  describe('isAuthenticated', () => {
    it('returns true when authenticated', () => {
      mockRadfiApi.isAuthenticated.mockReturnValue(true)

      expect(isAuthenticated()).toBe(true)
    })

    it('returns false when not authenticated', () => {
      mockRadfiApi.isAuthenticated.mockReturnValue(false)

      expect(isAuthenticated()).toBe(false)
    })

    it('delegates to radfiApi.isAuthenticated', () => {
      isAuthenticated()

      expect(mockRadfiApi.isAuthenticated).toHaveBeenCalledTimes(1)
    })
  })

  // ============================================
  // refreshTokenIfNeeded Tests
  // ============================================
  describe('refreshTokenIfNeeded', () => {
    it('returns true when already authenticated', async () => {
      mockRadfiApi.isAuthenticated.mockReturnValue(true)

      const result = await refreshTokenIfNeeded()

      expect(result).toBe(true)
      expect(mockRadfiApi.refreshAccessToken).not.toHaveBeenCalled()
    })

    it('attempts refresh when token expired', async () => {
      mockRadfiApi.isAuthenticated.mockReturnValue(false)
      mockRadfiApi.refreshAccessToken.mockResolvedValue({ success: true })

      const result = await refreshTokenIfNeeded()

      expect(result).toBe(true)
      expect(mockRadfiApi.refreshAccessToken).toHaveBeenCalledTimes(1)
    })

    it('returns false when refresh fails', async () => {
      mockRadfiApi.isAuthenticated.mockReturnValue(false)
      mockRadfiApi.refreshAccessToken.mockResolvedValue({ success: false, error: 'Refresh failed' })

      const result = await refreshTokenIfNeeded()

      expect(result).toBe(false)
    })
  })
})
