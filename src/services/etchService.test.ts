import { describe, it, expect, vi } from 'vitest'
import {
  validateRuneName,
  formatRuneName,
  getFeeTierLabel,
  FEE_TIERS,
} from './etchService'

// Mock dependencies
vi.mock('../utils/logger', () => ({
  logger: {
    log: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}))

vi.mock('./radfiApi', () => ({
  radfiApi: {
    getEtchAddress: vi.fn(),
    buildCommitTx: vi.fn(),
    submitEtching: vi.fn(),
  },
}))

vi.mock('./walletService', () => ({
  signPsbt: vi.fn(),
  getWalletState: vi.fn().mockReturnValue({ connected: false }),
}))

describe('etchService', () => {
  // ============================================
  // validateRuneName Tests
  // ============================================
  describe('validateRuneName', () => {
    describe('valid names', () => {
      it('accepts single character name', () => {
        const result = validateRuneName('A')
        expect(result.valid).toBe(true)
        expect(result.error).toBeUndefined()
      })

      it('accepts uppercase letters A-Z', () => {
        const result = validateRuneName('BITCOIN')
        expect(result.valid).toBe(true)
      })

      it('accepts 26 character name (maximum)', () => {
        const result = validateRuneName('ABCDEFGHIJKLMNOPQRSTUVWXYZ')
        expect(result.valid).toBe(true)
      })

      it('accepts names with bullet spacer (•)', () => {
        const result = validateRuneName('RUNE•NAME')
        expect(result.valid).toBe(true)
      })

      it('accepts names with middle dot spacer (·)', () => {
        const result = validateRuneName('RUNE·NAME')
        expect(result.valid).toBe(true)
      })

      it('accepts names with period spacer (.)', () => {
        const result = validateRuneName('RUNE.NAME')
        expect(result.valid).toBe(true)
      })

      it('accepts names with multiple spacers', () => {
        const result = validateRuneName('MY•RUNE•TOKEN')
        expect(result.valid).toBe(true)
      })
    })

    describe('invalid names', () => {
      it('rejects empty input', () => {
        const result = validateRuneName('')
        expect(result.valid).toBe(false)
        expect(result.error).toBe('Rune name is required')
      })

      it('rejects name with only spacers', () => {
        const result = validateRuneName('•••')
        expect(result.valid).toBe(false)
        expect(result.error).toBe('Rune name must be at least 1 character')
      })

      it('rejects lowercase letters', () => {
        const result = validateRuneName('bitcoin')
        expect(result.valid).toBe(false)
        expect(result.error).toBe('Rune name must contain only uppercase letters A-Z')
      })

      it('rejects mixed case', () => {
        const result = validateRuneName('Bitcoin')
        expect(result.valid).toBe(false)
        expect(result.error).toBe('Rune name must contain only uppercase letters A-Z')
      })

      it('rejects numbers', () => {
        const result = validateRuneName('RUNE123')
        expect(result.valid).toBe(false)
        expect(result.error).toBe('Rune name must contain only uppercase letters A-Z')
      })

      it('rejects special characters', () => {
        const specialChars = ['!', '@', '#', '$', '%', '^', '&', '*', '(', ')', '-', '_', '+', '=']
        for (const char of specialChars) {
          const result = validateRuneName(`RUNE${char}NAME`)
          expect(result.valid).toBe(false)
          expect(result.error).toBe('Rune name must contain only uppercase letters A-Z')
        }
      })

      it('rejects spaces', () => {
        const result = validateRuneName('RUNE NAME')
        expect(result.valid).toBe(false)
        expect(result.error).toBe('Rune name must contain only uppercase letters A-Z')
      })

      it('rejects names over 26 characters', () => {
        const result = validateRuneName('ABCDEFGHIJKLMNOPQRSTUVWXYZZ')
        expect(result.valid).toBe(false)
        expect(result.error).toBe('Rune name must be 26 characters or less')
      })

      it('rejects unicode characters', () => {
        const result = validateRuneName('RUNEÑAME')
        expect(result.valid).toBe(false)
        expect(result.error).toBe('Rune name must contain only uppercase letters A-Z')
      })

      it('rejects emojis', () => {
        const result = validateRuneName('RUNE🚀')
        expect(result.valid).toBe(false)
        expect(result.error).toBe('Rune name must contain only uppercase letters A-Z')
      })
    })

    describe('edge cases', () => {
      it('handles whitespace-only input', () => {
        const result = validateRuneName('   ')
        expect(result.valid).toBe(false)
        expect(result.error).toBe('Rune name must contain only uppercase letters A-Z')
      })

      it('handles name at exactly 26 characters with spacers', () => {
        // Spacers are removed, so this should still be valid
        const result = validateRuneName('ABCDEFGHIJKLMNOP•QRSTUVWXY')
        expect(result.valid).toBe(true)
      })
    })
  })

  // ============================================
  // formatRuneName Tests
  // ============================================
  describe('formatRuneName', () => {
    it('converts lowercase to uppercase', () => {
      expect(formatRuneName('bitcoin')).toBe('BITCOIN')
    })

    it('removes bullet spacer (•)', () => {
      expect(formatRuneName('RUNE•NAME')).toBe('RUNENAME')
    })

    it('removes middle dot spacer (·)', () => {
      expect(formatRuneName('RUNE·NAME')).toBe('RUNENAME')
    })

    it('removes period spacer (.)', () => {
      expect(formatRuneName('RUNE.NAME')).toBe('RUNENAME')
    })

    it('removes spaces', () => {
      expect(formatRuneName('RUNE NAME')).toBe('RUNENAME')
    })

    it('handles mixed case with spacers', () => {
      expect(formatRuneName('My•Rune•Token')).toBe('MYRUNETOKEN')
    })

    it('handles multiple consecutive spacers', () => {
      expect(formatRuneName('RUNE••NAME')).toBe('RUNENAME')
    })

    it('returns empty string for empty input', () => {
      expect(formatRuneName('')).toBe('')
    })

    it('returns empty string for spacers only', () => {
      expect(formatRuneName('•·.')).toBe('')
    })

    it('preserves already uppercase names without spacers', () => {
      expect(formatRuneName('BITCOIN')).toBe('BITCOIN')
    })
  })

  // ============================================
  // getFeeTierLabel Tests
  // ============================================
  describe('getFeeTierLabel', () => {
    it('returns 0.5% for 5000', () => {
      expect(getFeeTierLabel(5000)).toBe('0.5%')
    })

    it('returns 1% for 10000', () => {
      expect(getFeeTierLabel(10000)).toBe('1%')
    })

    it('returns 3% for 30000', () => {
      expect(getFeeTierLabel(30000)).toBe('3%')
    })

    it('returns 5% for 50000', () => {
      expect(getFeeTierLabel(50000)).toBe('5%')
    })

    it('handles arbitrary values', () => {
      expect(getFeeTierLabel(25000)).toBe('2.5%')
      expect(getFeeTierLabel(100000)).toBe('10%')
    })

    it('handles zero', () => {
      expect(getFeeTierLabel(0)).toBe('0%')
    })
  })

  // ============================================
  // FEE_TIERS Constant Tests
  // ============================================
  describe('FEE_TIERS', () => {
    it('has 4 fee tier options', () => {
      expect(FEE_TIERS.length).toBe(4)
    })

    it('has correct values for each tier', () => {
      expect(FEE_TIERS[0].value).toBe(5000)
      expect(FEE_TIERS[1].value).toBe(10000)
      expect(FEE_TIERS[2].value).toBe(30000)
      expect(FEE_TIERS[3].value).toBe(50000)
    })

    it('has labels for each tier', () => {
      expect(FEE_TIERS[0].label).toBe('0.5%')
      expect(FEE_TIERS[1].label).toBe('1%')
      expect(FEE_TIERS[2].label).toBe('3%')
      expect(FEE_TIERS[3].label).toBe('5%')
    })

    it('has descriptions for each tier', () => {
      for (const tier of FEE_TIERS) {
        expect(tier.description).toBeDefined()
        expect(typeof tier.description).toBe('string')
        expect(tier.description.length).toBeGreaterThan(0)
      }
    })

    it('tiers are sorted in ascending order', () => {
      for (let i = 1; i < FEE_TIERS.length; i++) {
        expect(FEE_TIERS[i].value).toBeGreaterThan(FEE_TIERS[i - 1].value)
      }
    })
  })
})
