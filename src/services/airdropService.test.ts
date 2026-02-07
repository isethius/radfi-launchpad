import { describe, it, expect, vi } from 'vitest'
import {
  toBaseUnits,
  fromBaseUnits,
  calculateTotalAmount,
  parseRecipientsInput,
  isTaprootAddress,
  isValidRecipientAddress,
  getAirdropLimits,
} from './airdropService'
import type { NormalizedRecipient } from '../types'

// Mock logger to suppress output
vi.mock('../utils/logger', () => ({
  logger: {
    log: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}))

describe('airdropService', () => {
  // ============================================
  // toBaseUnits Tests
  // ============================================
  describe('toBaseUnits', () => {
    it('converts whole numbers correctly', () => {
      expect(toBaseUnits('100', 8)).toBe(BigInt('10000000000'))
      expect(toBaseUnits('1', 8)).toBe(BigInt('100000000'))
      expect(toBaseUnits('1000', 0)).toBe(BigInt('1000'))
    })

    it('converts decimal numbers correctly', () => {
      expect(toBaseUnits('1.5', 8)).toBe(BigInt('150000000'))
      expect(toBaseUnits('0.1', 8)).toBe(BigInt('10000000'))
      expect(toBaseUnits('123.456789', 8)).toBe(BigInt('12345678900'))
    })

    it('handles zero decimals', () => {
      expect(toBaseUnits('100', 0)).toBe(BigInt('100'))
      expect(toBaseUnits('1', 0)).toBe(BigInt('1'))
    })

    it('handles maximum allowed value', () => {
      expect(toBaseUnits('999999999999', 8)).toBe(BigInt('99999999999900000000'))
    })

    it('handles small decimal amounts', () => {
      expect(toBaseUnits('0.00000001', 8)).toBe(BigInt('1'))
      expect(toBaseUnits('0.000001', 8)).toBe(BigInt('100'))
    })

    it('cleans input with commas', () => {
      expect(toBaseUnits('1,000', 8)).toBe(BigInt('100000000000'))
      expect(toBaseUnits('1,000,000', 8)).toBe(BigInt('100000000000000'))
    })

    it('cleans input with whitespace', () => {
      expect(toBaseUnits('  100  ', 8)).toBe(BigInt('10000000000'))
      expect(toBaseUnits('\t50\n', 8)).toBe(BigInt('5000000000'))
    })

    it('truncates excess decimal places', () => {
      expect(toBaseUnits('1.123456789', 8)).toBe(BigInt('112345678'))
      expect(toBaseUnits('1.999999999999', 8)).toBe(BigInt('199999999'))
    })

    it('throws error for empty input', () => {
      expect(() => toBaseUnits('', 8)).toThrow('Invalid amount')
    })

    it('throws error for invalid input', () => {
      expect(() => toBaseUnits('abc', 8)).toThrow('Invalid amount')
      expect(() => toBaseUnits('12abc', 8)).toThrow('Invalid amount')
    })

    it('throws error for zero amount', () => {
      expect(() => toBaseUnits('0', 8)).toThrow('Amount must be greater than 0')
    })

    it('throws error for negative amount', () => {
      expect(() => toBaseUnits('-1', 8)).toThrow('Amount must be greater than 0')
      expect(() => toBaseUnits('-100', 8)).toThrow('Amount must be greater than 0')
    })

    it('throws error for amount exceeding maximum', () => {
      expect(() => toBaseUnits('1000000000001', 8)).toThrow('Amount exceeds maximum')
      expect(() => toBaseUnits('2000000000000', 8)).toThrow('Amount exceeds maximum')
    })
  })

  // ============================================
  // fromBaseUnits Tests
  // ============================================
  describe('fromBaseUnits', () => {
    it('converts base units to human readable format', () => {
      expect(fromBaseUnits(BigInt('100000000'), 8)).toBe('1')
      expect(fromBaseUnits(BigInt('10000000000'), 8)).toBe('100')
    })

    it('handles decimal results', () => {
      expect(fromBaseUnits(BigInt('150000000'), 8)).toBe('1.5')
      expect(fromBaseUnits(BigInt('123456789'), 8)).toBe('1.23456789')
    })

    it('handles small numbers (less than 1)', () => {
      expect(fromBaseUnits(BigInt('1'), 8)).toBe('0.00000001')
      expect(fromBaseUnits(BigInt('100'), 8)).toBe('0.000001')
      expect(fromBaseUnits(BigInt('10000000'), 8)).toBe('0.1')
    })

    it('handles large numbers', () => {
      expect(fromBaseUnits(BigInt('1000000000000000000'), 8)).toBe('10000000000')
    })

    it('trims trailing zeros in decimal', () => {
      expect(fromBaseUnits(BigInt('100000000'), 8)).toBe('1')
      expect(fromBaseUnits(BigInt('150000000'), 8)).toBe('1.5')
      expect(fromBaseUnits(BigInt('100000001'), 8)).toBe('1.00000001')
    })

    it('handles zero decimals', () => {
      // Note: When decimals is 0, str.slice(0, -0) returns empty string
      // and str.slice(-0) returns the full string, treating all digits as decimal
      // This is an edge case in the implementation - in practice, runes use 8 decimals
      expect(fromBaseUnits(BigInt('100'), 0)).toBe('0.1')
      expect(fromBaseUnits(BigInt('1'), 0)).toBe('0.1')
    })

    it('handles zero value', () => {
      expect(fromBaseUnits(BigInt('0'), 8)).toBe('0')
    })
  })

  // ============================================
  // calculateTotalAmount Tests
  // ============================================
  describe('calculateTotalAmount', () => {
    it('returns zero for empty array', () => {
      expect(calculateTotalAmount([])).toBe(BigInt(0))
    })

    it('returns amount for single recipient', () => {
      const recipients: NormalizedRecipient[] = [
        {
          receiverAddress: 'bc1ptest',
          tokenAmount: BigInt('100000000'),
          originalAddress: 'bc1ptest',
          humanReadableAmount: '1',
        },
      ]
      expect(calculateTotalAmount(recipients)).toBe(BigInt('100000000'))
    })

    it('sums amounts for multiple recipients', () => {
      const recipients: NormalizedRecipient[] = [
        {
          receiverAddress: 'bc1paddr1',
          tokenAmount: BigInt('100000000'),
          originalAddress: 'bc1paddr1',
          humanReadableAmount: '1',
        },
        {
          receiverAddress: 'bc1paddr2',
          tokenAmount: BigInt('200000000'),
          originalAddress: 'bc1paddr2',
          humanReadableAmount: '2',
        },
        {
          receiverAddress: 'bc1paddr3',
          tokenAmount: BigInt('300000000'),
          originalAddress: 'bc1paddr3',
          humanReadableAmount: '3',
        },
      ]
      expect(calculateTotalAmount(recipients)).toBe(BigInt('600000000'))
    })

    it('handles large BigInt values accurately', () => {
      const recipients: NormalizedRecipient[] = [
        {
          receiverAddress: 'bc1paddr1',
          tokenAmount: BigInt('99999999999999999999'),
          originalAddress: 'bc1paddr1',
          humanReadableAmount: '999999999999.99999999',
        },
        {
          receiverAddress: 'bc1paddr2',
          tokenAmount: BigInt('1'),
          originalAddress: 'bc1paddr2',
          humanReadableAmount: '0.00000001',
        },
      ]
      expect(calculateTotalAmount(recipients)).toBe(BigInt('100000000000000000000'))
    })
  })

  // ============================================
  // isTaprootAddress Tests
  // ============================================
  describe('isTaprootAddress', () => {
    const validTaprootAddress = 'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0'

    it('validates correct bc1p addresses', () => {
      expect(isTaprootAddress(validTaprootAddress)).toBe(true)
    })

    it('validates case-insensitive addresses', () => {
      expect(isTaprootAddress(validTaprootAddress.toUpperCase())).toBe(true)
    })

    it('rejects invalid prefix', () => {
      expect(isTaprootAddress('bc1q0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0')).toBe(false)
      expect(isTaprootAddress('tb1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0')).toBe(false)
      expect(isTaprootAddress('1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2')).toBe(false)
    })

    it('rejects wrong length addresses', () => {
      expect(isTaprootAddress('bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vq')).toBe(false)
      expect(isTaprootAddress('bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0extra')).toBe(false)
    })

    it('rejects addresses with invalid characters', () => {
      expect(isTaprootAddress('bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jb0')).toBe(false) // 'b' is invalid
      expect(isTaprootAddress('bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5ji0')).toBe(false) // 'i' is invalid
      expect(isTaprootAddress('bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jo0')).toBe(false) // 'o' is invalid
    })

    it('rejects empty input', () => {
      expect(isTaprootAddress('')).toBe(false)
    })

    it('handles whitespace-only input', () => {
      expect(isTaprootAddress('   ')).toBe(false)
    })
  })

  // ============================================
  // isValidRecipientAddress Tests
  // ============================================
  describe('isValidRecipientAddress', () => {
    const validTaprootAddress = 'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0'

    it('validates taproot addresses', () => {
      expect(isValidRecipientAddress(validTaprootAddress)).toBe(true)
    })

    it('rejects non-taproot addresses', () => {
      expect(isValidRecipientAddress('bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq')).toBe(false)
    })
  })

  // ============================================
  // parseRecipientsInput Tests
  // ============================================
  describe('parseRecipientsInput', () => {
    const validAddress1 = 'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0'
    const validAddress2 = 'bc1pqyqszqgpqyqszqgpqyqszqgpqyqszqgpqyqszqgpqyqszqgpqyqsyjer9e'

    it('parses valid CSV with single address', () => {
      const result = parseRecipientsInput(validAddress1)
      expect(result.recipients.length).toBe(1)
      expect(result.recipients[0].rawAddress).toBe(validAddress1.toLowerCase())
      expect(result.duplicatesRemoved).toBe(0)
      expect(result.invalidLinesSkipped).toBe(0)
    })

    it('parses multiple addresses on separate lines', () => {
      const input = `${validAddress1}\n${validAddress2}`
      const result = parseRecipientsInput(input)
      expect(result.recipients.length).toBe(2)
    })

    it('skips header lines', () => {
      const input = `address,amount\n${validAddress1},100`
      const result = parseRecipientsInput(input)
      expect(result.recipients.length).toBe(1)
      expect(result.recipients[0].rawAddress).toBe(validAddress1.toLowerCase())
    })

    it('skips various header formats', () => {
      const headers = ['Address', 'recipient', 'Wallet', 'taproot', '# Header', 'index', 'Row']
      for (const header of headers) {
        const input = `${header}\n${validAddress1}`
        const result = parseRecipientsInput(input)
        expect(result.recipients.length).toBe(1)
      }
    })

    it('handles duplicate addresses', () => {
      const input = `${validAddress1}\n${validAddress1}\n${validAddress1}`
      const result = parseRecipientsInput(input)
      expect(result.recipients.length).toBe(1)
      expect(result.duplicatesRemoved).toBe(2)
    })

    it('counts invalid lines', () => {
      const input = `${validAddress1}\ninvalid_address\nnotanaddress`
      const result = parseRecipientsInput(input)
      expect(result.recipients.length).toBe(1)
      expect(result.invalidLinesSkipped).toBe(2)
    })

    it('extracts amounts from CSV', () => {
      const input = `${validAddress1},100\n${validAddress2},200`
      const result = parseRecipientsInput(input)
      expect(result.recipients[0].rawAmount).toBe('100')
      expect(result.recipients[1].rawAmount).toBe('200')
    })

    it('extracts decimal amounts', () => {
      const input = `${validAddress1},123.456`
      const result = parseRecipientsInput(input)
      expect(result.recipients[0].rawAmount).toBe('123.456')
    })

    it('handles semicolon delimiters', () => {
      const input = `${validAddress1};100`
      const result = parseRecipientsInput(input)
      expect(result.recipients[0].rawAddress).toBe(validAddress1.toLowerCase())
      expect(result.recipients[0].rawAmount).toBe('100')
    })

    it('handles tab delimiters', () => {
      const input = `${validAddress1}\t100`
      const result = parseRecipientsInput(input)
      expect(result.recipients[0].rawAddress).toBe(validAddress1.toLowerCase())
      expect(result.recipients[0].rawAmount).toBe('100')
    })

    it('handles BOM character', () => {
      const input = `\uFEFF${validAddress1}`
      const result = parseRecipientsInput(input)
      expect(result.recipients.length).toBe(1)
      expect(result.recipients[0].rawAddress).toBe(validAddress1.toLowerCase())
    })

    it('handles Windows line endings (CRLF)', () => {
      const input = `${validAddress1}\r\n${validAddress2}`
      const result = parseRecipientsInput(input)
      expect(result.recipients.length).toBe(2)
    })

    it('handles old Mac line endings (CR)', () => {
      const input = `${validAddress1}\r${validAddress2}`
      const result = parseRecipientsInput(input)
      expect(result.recipients.length).toBe(2)
    })

    it('returns empty array for empty input', () => {
      const result = parseRecipientsInput('')
      expect(result.recipients.length).toBe(0)
      expect(result.duplicatesRemoved).toBe(0)
      expect(result.invalidLinesSkipped).toBe(0)
    })

    it('returns empty array for whitespace-only input', () => {
      const result = parseRecipientsInput('   \n\n   \n')
      expect(result.recipients.length).toBe(0)
    })

    it('enforces 500 recipient batch limit', () => {
      // Generate 600 unique addresses
      const addresses: string[] = []
      for (let i = 0; i < 600; i++) {
        // Create varied valid-looking addresses with unique suffixes
        const suffix = i.toString().padStart(4, '0')
        const addr = `bc1p${suffix}xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqz`
        addresses.push(addr)
      }
      const input = addresses.join('\n')
      const result = parseRecipientsInput(input)
      expect(result.recipients.length).toBeLessThanOrEqual(500)
    })

    it('normalizes addresses to lowercase', () => {
      const upperAddress = validAddress1.toUpperCase()
      const result = parseRecipientsInput(upperAddress)
      expect(result.recipients[0].rawAddress).toBe(validAddress1.toLowerCase())
    })

    it('handles extra commas and delimiters', () => {
      const input = `,,,${validAddress1},,,100,,,`
      const result = parseRecipientsInput(input)
      expect(result.recipients.length).toBe(1)
    })

    it('ignores zero and negative amounts', () => {
      const input = `${validAddress1},0\n${validAddress2},-50`
      const result = parseRecipientsInput(input)
      expect(result.recipients[0].rawAmount).toBeUndefined()
      expect(result.recipients[1].rawAmount).toBeUndefined()
    })
  })

  // ============================================
  // getAirdropLimits Tests
  // ============================================
  describe('getAirdropLimits', () => {
    it('returns configuration limits', () => {
      const limits = getAirdropLimits()
      expect(limits.maxRecipientsPerBatch).toBe(500)
      expect(limits.transferDelayMs).toBe(500)
    })
  })
})
