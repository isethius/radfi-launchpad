import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useRadFiAuth } from './useRadFiAuth'
import type { ConnectedWallet } from '../types'

// Mock authService
const mockAuthenticateWithRadFi = vi.fn()
const mockSignOut = vi.fn()
const mockIsAuthenticated = vi.fn()
const mockRefreshTokenIfNeeded = vi.fn()

vi.mock('../services/authService', () => ({
  authenticateWithRadFi: (...args: unknown[]) => mockAuthenticateWithRadFi(...args),
  signOut: () => mockSignOut(),
  isAuthenticated: () => mockIsAuthenticated(),
  refreshTokenIfNeeded: () => mockRefreshTokenIfNeeded(),
}))

// Mock radfiApi
const mockLoadTokensFromStorage = vi.fn()
const mockGetTokenExpiresAt = vi.fn()

vi.mock('../services/radfiApi', () => ({
  radfiApi: {
    loadTokensFromStorage: () => mockLoadTokensFromStorage(),
    getTokenExpiresAt: () => mockGetTokenExpiresAt(),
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

describe('useRadFiAuth', () => {
  const mockWallet: ConnectedWallet = {
    paymentAddress: 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq',
    ordinalsAddress: 'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0',
    publicKey: 'testpubkey123',
    connected: true,
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    mockLoadTokensFromStorage.mockReturnValue(false)
    mockIsAuthenticated.mockReturnValue(false)
    mockGetTokenExpiresAt.mockReturnValue(0)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.resetAllMocks()
  })

  // ============================================
  // Initial State Tests
  // ============================================
  describe('initial state', () => {
    it('starts with isAuthenticated false when no tokens stored', () => {
      const { result } = renderHook(() => useRadFiAuth())
      expect(result.current.isAuthenticated).toBe(false)
    })

    it('starts with isAuthenticating false', () => {
      const { result } = renderHook(() => useRadFiAuth())
      expect(result.current.isAuthenticating).toBe(false)
    })

    it('starts with null error', () => {
      const { result } = renderHook(() => useRadFiAuth())
      expect(result.current.error).toBeNull()
    })

    it('loads tokens from storage on mount', () => {
      renderHook(() => useRadFiAuth())
      expect(mockLoadTokensFromStorage).toHaveBeenCalledTimes(1)
    })

    it('sets isAuthenticated true when valid tokens exist', () => {
      mockLoadTokensFromStorage.mockReturnValue(true)
      mockIsAuthenticated.mockReturnValue(true)

      const { result } = renderHook(() => useRadFiAuth())

      expect(result.current.isAuthenticated).toBe(true)
    })

    it('sets isAuthenticated false when tokens expired', () => {
      mockLoadTokensFromStorage.mockReturnValue(true)
      mockIsAuthenticated.mockReturnValue(false)

      const { result } = renderHook(() => useRadFiAuth())

      expect(result.current.isAuthenticated).toBe(false)
    })
  })

  // ============================================
  // Authentication Tests
  // ============================================
  describe('authenticate', () => {
    it('sets isAuthenticating true during authentication', async () => {
      let resolveAuth: (value: { success: boolean }) => void
      mockAuthenticateWithRadFi.mockReturnValue(
        new Promise((resolve) => {
          resolveAuth = resolve
        })
      )

      const { result } = renderHook(() => useRadFiAuth())

      act(() => {
        result.current.authenticate(mockWallet)
      })

      expect(result.current.isAuthenticating).toBe(true)

      await act(async () => {
        resolveAuth!({ success: true })
      })

      expect(result.current.isAuthenticating).toBe(false)
    })

    it('sets isAuthenticated true on success', async () => {
      mockAuthenticateWithRadFi.mockResolvedValue({ success: true })
      mockGetTokenExpiresAt.mockReturnValue(Date.now() + 600000)

      const { result } = renderHook(() => useRadFiAuth())

      await act(async () => {
        await result.current.authenticate(mockWallet)
      })

      expect(result.current.isAuthenticated).toBe(true)
      expect(result.current.error).toBeNull()
    })

    it('returns true on successful authentication', async () => {
      mockAuthenticateWithRadFi.mockResolvedValue({ success: true })
      mockGetTokenExpiresAt.mockReturnValue(Date.now() + 600000)

      const { result } = renderHook(() => useRadFiAuth())

      let authResult: boolean = false
      await act(async () => {
        authResult = await result.current.authenticate(mockWallet)
      })

      expect(authResult).toBe(true)
    })

    it('sets error on authentication failure', async () => {
      mockAuthenticateWithRadFi.mockResolvedValue({
        success: false,
        error: 'Invalid signature',
      })

      const { result } = renderHook(() => useRadFiAuth())

      await act(async () => {
        await result.current.authenticate(mockWallet)
      })

      expect(result.current.isAuthenticated).toBe(false)
      expect(result.current.error).toBe('Invalid signature')
    })

    it('returns false on authentication failure', async () => {
      mockAuthenticateWithRadFi.mockResolvedValue({
        success: false,
        error: 'Failed',
      })

      const { result } = renderHook(() => useRadFiAuth())

      let authResult: boolean = true
      await act(async () => {
        authResult = await result.current.authenticate(mockWallet)
      })

      expect(authResult).toBe(false)
    })

    it('clears previous error before authenticating', async () => {
      mockAuthenticateWithRadFi
        .mockResolvedValueOnce({ success: false, error: 'First error' })
        .mockResolvedValueOnce({ success: true })
      mockGetTokenExpiresAt.mockReturnValue(Date.now() + 600000)

      const { result } = renderHook(() => useRadFiAuth())

      await act(async () => {
        await result.current.authenticate(mockWallet)
      })
      expect(result.current.error).toBe('First error')

      await act(async () => {
        await result.current.authenticate(mockWallet)
      })
      expect(result.current.error).toBeNull()
    })

    it('handles exception during authentication', async () => {
      mockAuthenticateWithRadFi.mockRejectedValue(new Error('Network error'))

      const { result } = renderHook(() => useRadFiAuth())

      await act(async () => {
        await result.current.authenticate(mockWallet)
      })

      expect(result.current.isAuthenticated).toBe(false)
      expect(result.current.error).toBe('Network error')
    })

    it('handles non-Error exception', async () => {
      mockAuthenticateWithRadFi.mockRejectedValue('Unknown error')

      const { result } = renderHook(() => useRadFiAuth())

      await act(async () => {
        await result.current.authenticate(mockWallet)
      })

      expect(result.current.error).toBe('Authentication failed')
    })

    it('sets error when wallet not connected', async () => {
      const disconnectedWallet: ConnectedWallet = {
        ...mockWallet,
        connected: false,
      }

      const { result } = renderHook(() => useRadFiAuth())

      await act(async () => {
        await result.current.authenticate(disconnectedWallet)
      })

      expect(result.current.error).toBe('Wallet not connected')
      expect(mockAuthenticateWithRadFi).not.toHaveBeenCalled()
    })

    it('returns false when wallet not connected', async () => {
      const disconnectedWallet: ConnectedWallet = {
        ...mockWallet,
        connected: false,
      }

      const { result } = renderHook(() => useRadFiAuth())

      let authResult: boolean = true
      await act(async () => {
        authResult = await result.current.authenticate(disconnectedWallet)
      })

      expect(authResult).toBe(false)
    })

    it('passes correct parameters to authenticateWithRadFi', async () => {
      mockAuthenticateWithRadFi.mockResolvedValue({ success: true })
      mockGetTokenExpiresAt.mockReturnValue(Date.now() + 600000)

      const { result } = renderHook(() => useRadFiAuth())

      await act(async () => {
        await result.current.authenticate(mockWallet)
      })

      expect(mockAuthenticateWithRadFi).toHaveBeenCalledWith(
        mockWallet.ordinalsAddress,
        mockWallet.publicKey
      )
    })
  })

  // ============================================
  // Logout Tests
  // ============================================
  describe('logout', () => {
    it('calls signOut service', async () => {
      mockAuthenticateWithRadFi.mockResolvedValue({ success: true })
      mockGetTokenExpiresAt.mockReturnValue(Date.now() + 600000)

      const { result } = renderHook(() => useRadFiAuth())

      await act(async () => {
        await result.current.authenticate(mockWallet)
      })

      act(() => {
        result.current.logout()
      })

      expect(mockSignOut).toHaveBeenCalledTimes(1)
    })

    it('sets isAuthenticated to false', async () => {
      mockAuthenticateWithRadFi.mockResolvedValue({ success: true })
      mockGetTokenExpiresAt.mockReturnValue(Date.now() + 600000)

      const { result } = renderHook(() => useRadFiAuth())

      await act(async () => {
        await result.current.authenticate(mockWallet)
      })
      expect(result.current.isAuthenticated).toBe(true)

      act(() => {
        result.current.logout()
      })

      expect(result.current.isAuthenticated).toBe(false)
    })

    it('clears error state', async () => {
      mockAuthenticateWithRadFi.mockResolvedValue({
        success: false,
        error: 'Some error',
      })

      const { result } = renderHook(() => useRadFiAuth())

      await act(async () => {
        await result.current.authenticate(mockWallet)
      })
      expect(result.current.error).toBe('Some error')

      act(() => {
        result.current.logout()
      })

      expect(result.current.error).toBeNull()
    })
  })

  // ============================================
  // Token Refresh Tests
  // ============================================
  describe('token refresh', () => {
    it('schedules token refresh after successful authentication', async () => {
      const expiresAt = Date.now() + 600000 // 10 minutes
      mockAuthenticateWithRadFi.mockResolvedValue({ success: true })
      mockGetTokenExpiresAt.mockReturnValue(expiresAt)
      mockRefreshTokenIfNeeded.mockResolvedValue(true)

      const { result } = renderHook(() => useRadFiAuth())

      await act(async () => {
        await result.current.authenticate(mockWallet)
      })

      // Advance timers to 90% of token lifetime (540 seconds)
      await act(async () => {
        await vi.advanceTimersByTimeAsync(540000)
      })

      expect(mockRefreshTokenIfNeeded).toHaveBeenCalled()
    })

    it('schedules refresh for existing session on mount', async () => {
      const expiresAt = Date.now() + 600000
      mockLoadTokensFromStorage.mockReturnValue(true)
      mockIsAuthenticated.mockReturnValue(true)
      mockGetTokenExpiresAt.mockReturnValue(expiresAt)
      mockRefreshTokenIfNeeded.mockResolvedValue(true)

      renderHook(() => useRadFiAuth())

      await act(async () => {
        await vi.advanceTimersByTimeAsync(540000)
      })

      expect(mockRefreshTokenIfNeeded).toHaveBeenCalled()
    })

    it('sets error and clears auth when refresh fails', async () => {
      const expiresAt = Date.now() + 600000
      mockAuthenticateWithRadFi.mockResolvedValue({ success: true })
      mockGetTokenExpiresAt.mockReturnValue(expiresAt)
      mockRefreshTokenIfNeeded.mockResolvedValue(false)

      const { result } = renderHook(() => useRadFiAuth())

      await act(async () => {
        await result.current.authenticate(mockWallet)
      })
      expect(result.current.isAuthenticated).toBe(true)

      await act(async () => {
        await vi.advanceTimersByTimeAsync(540000)
      })

      expect(result.current.isAuthenticated).toBe(false)
      expect(result.current.error).toBe('Session expired. Please sign in again.')
    })

    it('clears refresh timer on logout', async () => {
      const expiresAt = Date.now() + 600000
      mockAuthenticateWithRadFi.mockResolvedValue({ success: true })
      mockGetTokenExpiresAt.mockReturnValue(expiresAt)

      const { result } = renderHook(() => useRadFiAuth())

      await act(async () => {
        await result.current.authenticate(mockWallet)
      })

      act(() => {
        result.current.logout()
      })

      // Advance past the refresh time
      await act(async () => {
        await vi.advanceTimersByTimeAsync(600000)
      })

      // Refresh should not have been called since we logged out
      expect(mockRefreshTokenIfNeeded).not.toHaveBeenCalled()
    })

    it('clears refresh timer on unmount', async () => {
      const expiresAt = Date.now() + 600000
      mockAuthenticateWithRadFi.mockResolvedValue({ success: true })
      mockGetTokenExpiresAt.mockReturnValue(expiresAt)

      const { result, unmount } = renderHook(() => useRadFiAuth())

      await act(async () => {
        await result.current.authenticate(mockWallet)
      })

      unmount()

      // Advance past the refresh time
      await act(async () => {
        await vi.advanceTimersByTimeAsync(600000)
      })

      // Refresh should not have been called since component unmounted
      expect(mockRefreshTokenIfNeeded).not.toHaveBeenCalled()
    })
  })

  // ============================================
  // Return Value Stability Tests
  // ============================================
  describe('return value stability', () => {
    it('returns stable authenticate function reference', () => {
      const { result, rerender } = renderHook(() => useRadFiAuth())
      const firstAuthenticate = result.current.authenticate

      rerender()

      expect(result.current.authenticate).toBe(firstAuthenticate)
    })

    it('returns stable logout function reference', () => {
      const { result, rerender } = renderHook(() => useRadFiAuth())
      const firstLogout = result.current.logout

      rerender()

      expect(result.current.logout).toBe(firstLogout)
    })
  })
})
