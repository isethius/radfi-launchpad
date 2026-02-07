import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useWallet } from './useWallet'
import type { ConnectedWallet } from '../types'

// Mock wallet service
const mockConnectWallet = vi.fn()
const mockDisconnectWallet = vi.fn()
const mockRestoreWalletConnection = vi.fn()
const mockIsXverseInstalled = vi.fn()
const mockOpenXverseDownload = vi.fn()

vi.mock('../services/walletService', () => ({
  connectWallet: () => mockConnectWallet(),
  disconnectWallet: () => mockDisconnectWallet(),
  restoreWalletConnection: () => mockRestoreWalletConnection(),
  isXverseInstalled: () => mockIsXverseInstalled(),
  openXverseDownload: () => mockOpenXverseDownload(),
}))

describe('useWallet', () => {
  const mockWallet: ConnectedWallet = {
    paymentAddress: 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq',
    ordinalsAddress: 'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0',
    publicKey: 'testpubkey123',
    connected: true,
  }

  beforeEach(() => {
    vi.clearAllMocks()
    mockIsXverseInstalled.mockReturnValue(false)
    mockRestoreWalletConnection.mockReturnValue(null)
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  // ============================================
  // Initial State Tests
  // ============================================
  describe('initial state', () => {
    it('starts with null wallet', () => {
      const { result } = renderHook(() => useWallet())
      expect(result.current.wallet).toBeNull()
    })

    it('starts with isConnecting false', () => {
      const { result } = renderHook(() => useWallet())
      expect(result.current.isConnecting).toBe(false)
    })

    it('starts with null error', () => {
      const { result } = renderHook(() => useWallet())
      expect(result.current.error).toBeNull()
    })

    it('checks isXverseInstalled on render', () => {
      mockIsXverseInstalled.mockReturnValue(true)
      const { result } = renderHook(() => useWallet())
      expect(result.current.isInstalled).toBe(true)
    })

    it('returns isInstalled false when Xverse not installed', () => {
      mockIsXverseInstalled.mockReturnValue(false)
      const { result } = renderHook(() => useWallet())
      expect(result.current.isInstalled).toBe(false)
    })
  })

  // ============================================
  // Restore Connection Tests
  // ============================================
  describe('restore connection on mount', () => {
    it('restores wallet from localStorage on mount', () => {
      mockRestoreWalletConnection.mockReturnValue(mockWallet)

      const { result } = renderHook(() => useWallet())

      expect(mockRestoreWalletConnection).toHaveBeenCalledTimes(1)
      expect(result.current.wallet).toEqual(mockWallet)
    })

    it('does not set wallet when restore returns null', () => {
      mockRestoreWalletConnection.mockReturnValue(null)

      const { result } = renderHook(() => useWallet())

      expect(result.current.wallet).toBeNull()
    })
  })

  // ============================================
  // Connect Tests
  // ============================================
  describe('connect', () => {
    it('sets isConnecting true during connection', async () => {
      let resolveConnect: (value: ConnectedWallet) => void
      mockConnectWallet.mockReturnValue(
        new Promise((resolve) => {
          resolveConnect = resolve
        })
      )

      const { result } = renderHook(() => useWallet())

      act(() => {
        result.current.connect()
      })

      expect(result.current.isConnecting).toBe(true)

      await act(async () => {
        resolveConnect!(mockWallet)
      })

      expect(result.current.isConnecting).toBe(false)
    })

    it('sets wallet on successful connection', async () => {
      mockConnectWallet.mockResolvedValue(mockWallet)

      const { result } = renderHook(() => useWallet())

      await act(async () => {
        await result.current.connect()
      })

      expect(result.current.wallet).toEqual(mockWallet)
      expect(result.current.error).toBeNull()
    })

    it('clears error before attempting connection', async () => {
      mockConnectWallet.mockRejectedValueOnce(new Error('First error'))
      mockConnectWallet.mockResolvedValueOnce(mockWallet)

      const { result } = renderHook(() => useWallet())

      // First connection fails
      await act(async () => {
        await result.current.connect()
      })

      expect(result.current.error).toBe('First error')

      // Second connection succeeds
      await act(async () => {
        await result.current.connect()
      })

      expect(result.current.error).toBeNull()
    })

    it('sets error on connection failure', async () => {
      mockConnectWallet.mockRejectedValue(new Error('Connection rejected'))

      const { result } = renderHook(() => useWallet())

      await act(async () => {
        await result.current.connect()
      })

      expect(result.current.wallet).toBeNull()
      expect(result.current.error).toBe('Connection rejected')
      expect(result.current.isConnecting).toBe(false)
    })

    it('handles non-Error rejection', async () => {
      mockConnectWallet.mockRejectedValue('Unknown error')

      const { result } = renderHook(() => useWallet())

      await act(async () => {
        await result.current.connect()
      })

      expect(result.current.error).toBe('Connection failed')
    })
  })

  // ============================================
  // Disconnect Tests
  // ============================================
  describe('disconnect', () => {
    it('calls disconnectWallet service', async () => {
      mockConnectWallet.mockResolvedValue(mockWallet)

      const { result } = renderHook(() => useWallet())

      // First connect
      await act(async () => {
        await result.current.connect()
      })

      expect(result.current.wallet).toEqual(mockWallet)

      // Then disconnect
      act(() => {
        result.current.disconnect()
      })

      expect(mockDisconnectWallet).toHaveBeenCalledTimes(1)
    })

    it('clears wallet state', async () => {
      mockConnectWallet.mockResolvedValue(mockWallet)

      const { result } = renderHook(() => useWallet())

      await act(async () => {
        await result.current.connect()
      })

      act(() => {
        result.current.disconnect()
      })

      expect(result.current.wallet).toBeNull()
    })

    it('clears error state', async () => {
      mockConnectWallet.mockRejectedValue(new Error('Error'))

      const { result } = renderHook(() => useWallet())

      await act(async () => {
        await result.current.connect()
      })

      expect(result.current.error).toBe('Error')

      act(() => {
        result.current.disconnect()
      })

      expect(result.current.error).toBeNull()
    })
  })

  // ============================================
  // Install Wallet Tests
  // ============================================
  describe('installWallet', () => {
    it('calls openXverseDownload', () => {
      const { result } = renderHook(() => useWallet())

      act(() => {
        result.current.installWallet()
      })

      expect(mockOpenXverseDownload).toHaveBeenCalledTimes(1)
    })
  })

  // ============================================
  // Return Value Stability Tests
  // ============================================
  describe('return value stability', () => {
    it('returns stable connect function reference', () => {
      const { result, rerender } = renderHook(() => useWallet())
      const firstConnect = result.current.connect

      rerender()

      expect(result.current.connect).toBe(firstConnect)
    })

    it('returns stable disconnect function reference', () => {
      const { result, rerender } = renderHook(() => useWallet())
      const firstDisconnect = result.current.disconnect

      rerender()

      expect(result.current.disconnect).toBe(firstDisconnect)
    })

    it('returns stable installWallet function reference', () => {
      const { result, rerender } = renderHook(() => useWallet())
      const firstInstallWallet = result.current.installWallet

      rerender()

      expect(result.current.installWallet).toBe(firstInstallWallet)
    })
  })
})
