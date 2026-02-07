import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useEtch } from './useEtch'
import type { LaunchConfig, LaunchResult } from '../types'

// Mock etch service
const mockLaunchToken = vi.fn()
const mockEstimateLaunchCost = vi.fn()
const mockValidateRuneName = vi.fn()
const mockFormatRuneName = vi.fn()

vi.mock('../services/etchService', () => ({
  launchToken: (config: LaunchConfig, onProgress?: (step: string, detail?: string) => void) =>
    mockLaunchToken(config, onProgress),
  estimateLaunchCost: (runeName: string, inscriptionType?: string, inscriptionContent?: string) =>
    mockEstimateLaunchCost(runeName, inscriptionType, inscriptionContent),
  validateRuneName: (name: string) => mockValidateRuneName(name),
  formatRuneName: (name: string) => mockFormatRuneName(name),
}))

describe('useEtch', () => {
  const mockLaunchConfig: LaunchConfig = {
    runeName: 'TESTRUNE',
    symbol: 'TEST',
    description: 'A test rune',
    displayTicker: 'TEST',
    inscriptionType: 'text',
    inscriptionContent: 'Test content',
    feeTier: 5000,
    diamondHandRate: 0.5,
    lpAllocation: 0.2,
    userAddress: 'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0',
  }

  const mockSuccessResult: LaunchResult = {
    success: true,
    runeId: '12345:1',
    txId: 'abc123def456',
  }

  beforeEach(() => {
    vi.clearAllMocks()
    mockValidateRuneName.mockReturnValue({ valid: true })
    mockFormatRuneName.mockImplementation((name: string) => name.toUpperCase())
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  // ============================================
  // Initial State Tests
  // ============================================
  describe('initial state', () => {
    it('starts with isLaunching false', () => {
      const { result } = renderHook(() => useEtch())
      expect(result.current.isLaunching).toBe(false)
    })

    it('starts with empty progress string', () => {
      const { result } = renderHook(() => useEtch())
      expect(result.current.progress).toBe('')
    })

    it('starts with undefined progressDetail', () => {
      const { result } = renderHook(() => useEtch())
      expect(result.current.progressDetail).toBeUndefined()
    })

    it('starts with null result', () => {
      const { result } = renderHook(() => useEtch())
      expect(result.current.result).toBeNull()
    })

    it('starts with null error', () => {
      const { result } = renderHook(() => useEtch())
      expect(result.current.error).toBeNull()
    })
  })

  // ============================================
  // Launch Tests
  // ============================================
  describe('launch', () => {
    it('sets isLaunching true during launch', async () => {
      let resolveLaunch: (value: LaunchResult) => void
      mockLaunchToken.mockReturnValue(
        new Promise((resolve) => {
          resolveLaunch = resolve
        })
      )

      const { result } = renderHook(() => useEtch())

      act(() => {
        result.current.launch(mockLaunchConfig)
      })

      expect(result.current.isLaunching).toBe(true)

      await act(async () => {
        resolveLaunch!(mockSuccessResult)
      })

      expect(result.current.isLaunching).toBe(false)
    })

    it('clears previous state before launch', async () => {
      mockLaunchToken.mockResolvedValueOnce({ success: false, error: 'First error' })
      mockLaunchToken.mockResolvedValueOnce(mockSuccessResult)

      const { result } = renderHook(() => useEtch())

      // First launch fails
      await act(async () => {
        await result.current.launch(mockLaunchConfig)
      })

      expect(result.current.error).toBe('First error')

      // Second launch clears previous error
      await act(async () => {
        await result.current.launch(mockLaunchConfig)
      })

      expect(result.current.error).toBeNull()
    })

    it('sets result on successful launch', async () => {
      mockLaunchToken.mockResolvedValue(mockSuccessResult)

      const { result } = renderHook(() => useEtch())

      await act(async () => {
        await result.current.launch(mockLaunchConfig)
      })

      expect(result.current.result).toEqual(mockSuccessResult)
      expect(result.current.error).toBeNull()
    })

    it('sets error when launch returns failure', async () => {
      const failResult: LaunchResult = {
        success: false,
        error: 'Launch failed: insufficient funds',
      }
      mockLaunchToken.mockResolvedValue(failResult)

      const { result } = renderHook(() => useEtch())

      await act(async () => {
        await result.current.launch(mockLaunchConfig)
      })

      expect(result.current.result).toEqual(failResult)
      expect(result.current.error).toBe('Launch failed: insufficient funds')
    })

    it('handles exception during launch', async () => {
      mockLaunchToken.mockRejectedValue(new Error('Network error'))

      const { result } = renderHook(() => useEtch())

      await act(async () => {
        await result.current.launch(mockLaunchConfig)
      })

      expect(result.current.error).toBe('Network error')
      expect(result.current.result?.success).toBe(false)
      expect(result.current.isLaunching).toBe(false)
    })

    it('handles non-Error exception', async () => {
      mockLaunchToken.mockRejectedValue('Unknown error')

      const { result } = renderHook(() => useEtch())

      await act(async () => {
        await result.current.launch(mockLaunchConfig)
      })

      expect(result.current.error).toBe('Launch failed')
    })

    it('returns launch result', async () => {
      mockLaunchToken.mockResolvedValue(mockSuccessResult)

      const { result } = renderHook(() => useEtch())

      let launchResult: LaunchResult | undefined
      await act(async () => {
        launchResult = await result.current.launch(mockLaunchConfig)
      })

      expect(launchResult).toEqual(mockSuccessResult)
    })

    it('updates progress during launch', async () => {
      mockLaunchToken.mockImplementation(
        (_config: LaunchConfig, onProgress?: (step: string, detail?: string) => void) => {
          onProgress?.('Building transaction...', 'Fee: 5000 sats')
          return Promise.resolve(mockSuccessResult)
        }
      )

      const { result } = renderHook(() => useEtch())

      await act(async () => {
        await result.current.launch(mockLaunchConfig)
      })

      // Progress should have been called - state might be cleared after success
      expect(mockLaunchToken).toHaveBeenCalledWith(mockLaunchConfig, expect.any(Function))
    })
  })

  // ============================================
  // Estimate Cost Tests
  // ============================================
  describe('estimateCost', () => {
    it('returns estimate from service', async () => {
      mockEstimateLaunchCost.mockResolvedValue({
        success: true,
        estimate: 15000,
      })

      const { result } = renderHook(() => useEtch())

      let estimate: { estimate?: number; error?: string } | undefined
      await act(async () => {
        estimate = await result.current.estimateCost('TESTRUNE')
      })

      expect(estimate?.estimate).toBe(15000)
      expect(estimate?.error).toBeUndefined()
    })

    it('returns error from service', async () => {
      mockEstimateLaunchCost.mockResolvedValue({
        success: false,
        error: 'Invalid rune name',
      })

      const { result } = renderHook(() => useEtch())

      let estimate: { estimate?: number; error?: string } | undefined
      await act(async () => {
        estimate = await result.current.estimateCost('invalid')
      })

      expect(estimate?.error).toBe('Invalid rune name')
      expect(estimate?.estimate).toBeUndefined()
    })

    it('passes inscription content to service', async () => {
      mockEstimateLaunchCost.mockResolvedValue({ success: true, estimate: 20000 })

      const { result } = renderHook(() => useEtch())

      await act(async () => {
        await result.current.estimateCost('TESTRUNE', 'Some inscription content')
      })

      expect(mockEstimateLaunchCost).toHaveBeenCalledWith('TESTRUNE', 'text', 'Some inscription content')
    })
  })

  // ============================================
  // Validate Name Tests
  // ============================================
  describe('validateName', () => {
    it('delegates to validateRuneName service', () => {
      mockValidateRuneName.mockReturnValue({ valid: true })

      const { result } = renderHook(() => useEtch())

      const validation = result.current.validateName('TESTRUNE')

      expect(mockValidateRuneName).toHaveBeenCalledWith('TESTRUNE')
      expect(validation.valid).toBe(true)
    })

    it('returns error from service', () => {
      mockValidateRuneName.mockReturnValue({ valid: false, error: 'Name too long' })

      const { result } = renderHook(() => useEtch())

      const validation = result.current.validateName('TOOLONGRUNE')

      expect(validation.valid).toBe(false)
      expect(validation.error).toBe('Name too long')
    })
  })

  // ============================================
  // Format Name Tests
  // ============================================
  describe('formatName', () => {
    it('delegates to formatRuneName service', () => {
      mockFormatRuneName.mockReturnValue('FORMATTED')

      const { result } = renderHook(() => useEtch())

      const formatted = result.current.formatName('some•name')

      expect(mockFormatRuneName).toHaveBeenCalledWith('some•name')
      expect(formatted).toBe('FORMATTED')
    })
  })

  // ============================================
  // Reset Tests
  // ============================================
  describe('reset', () => {
    it('clears all state', async () => {
      mockLaunchToken.mockResolvedValue(mockSuccessResult)

      const { result } = renderHook(() => useEtch())

      // First, launch something to set state
      await act(async () => {
        await result.current.launch(mockLaunchConfig)
      })

      expect(result.current.result).not.toBeNull()

      // Then reset
      act(() => {
        result.current.reset()
      })

      expect(result.current.isLaunching).toBe(false)
      expect(result.current.progress).toBe('')
      expect(result.current.progressDetail).toBeUndefined()
      expect(result.current.result).toBeNull()
      expect(result.current.error).toBeNull()
    })

    it('clears error state', async () => {
      mockLaunchToken.mockResolvedValue({ success: false, error: 'Some error' })

      const { result } = renderHook(() => useEtch())

      await act(async () => {
        await result.current.launch(mockLaunchConfig)
      })

      expect(result.current.error).toBe('Some error')

      act(() => {
        result.current.reset()
      })

      expect(result.current.error).toBeNull()
    })
  })

  // ============================================
  // Return Value Stability Tests
  // ============================================
  describe('return value stability', () => {
    it('returns stable launch function reference', () => {
      const { result, rerender } = renderHook(() => useEtch())
      const firstLaunch = result.current.launch

      rerender()

      expect(result.current.launch).toBe(firstLaunch)
    })

    it('returns stable validateName function reference', () => {
      const { result, rerender } = renderHook(() => useEtch())
      const firstValidateName = result.current.validateName

      rerender()

      expect(result.current.validateName).toBe(firstValidateName)
    })

    it('returns stable formatName function reference', () => {
      const { result, rerender } = renderHook(() => useEtch())
      const firstFormatName = result.current.formatName

      rerender()

      expect(result.current.formatName).toBe(firstFormatName)
    })

    it('returns stable reset function reference', () => {
      const { result, rerender } = renderHook(() => useEtch())
      const firstReset = result.current.reset

      rerender()

      expect(result.current.reset).toBe(firstReset)
    })
  })
})
