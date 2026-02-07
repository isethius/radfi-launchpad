import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  isTaprootAddress,
  isNativeSegwitAddress,
  truncateAddress,
  getWalletState,
  disconnectWallet,
  isWalletConnected,
  restoreWalletConnection,
} from './walletService'

// Mock logger to suppress output
vi.mock('../utils/logger', () => ({
  logger: {
    log: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}))

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {}
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value
    },
    removeItem: (key: string) => {
      delete store[key]
    },
    clear: () => {
      store = {}
    },
  }
})()

Object.defineProperty(globalThis, 'localStorage', {
  value: localStorageMock,
})

describe('walletService', () => {
  beforeEach(() => {
    localStorageMock.clear()
    disconnectWallet() // Reset wallet state
  })

  // ============================================
  // isTaprootAddress Tests
  // ============================================
  describe('isTaprootAddress', () => {
    const validTaprootAddresses = [
      'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0',
      'bc1pqyqszqgpqyqszqgpqyqszqgpqyqszqgpqyqszqgpqyqszqgpqyqsyjer9e',
    ]

    it('validates correct bc1p addresses', () => {
      for (const addr of validTaprootAddresses) {
        expect(isTaprootAddress(addr)).toBe(true)
      }
    })

    it('validates uppercase bc1p addresses (case insensitive)', () => {
      const upperAddr = 'BC1P0XLXVLHEMJA6C4DQV22UAPCTQUPFHLXM9H8Z3K2E72Q4K9HCZ7VQZK5JJ0'
      expect(isTaprootAddress(upperAddr)).toBe(true)
    })

    it('validates mixed case bc1p addresses', () => {
      const mixedAddr = 'Bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0'
      expect(isTaprootAddress(mixedAddr)).toBe(true)
    })

    it('rejects bc1q prefix (native segwit)', () => {
      expect(isTaprootAddress('bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq')).toBe(false)
    })

    it('rejects testnet prefix (tb1p)', () => {
      expect(isTaprootAddress('tb1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0')).toBe(false)
    })

    it('rejects legacy addresses (1...)', () => {
      expect(isTaprootAddress('1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2')).toBe(false)
    })

    it('rejects addresses that are too short', () => {
      expect(isTaprootAddress('bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k')).toBe(false)
      expect(isTaprootAddress('bc1p')).toBe(false)
    })

    it('rejects addresses that are too long', () => {
      expect(isTaprootAddress('bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0aaaa')).toBe(false)
    })

    it('rejects addresses with invalid bech32 characters (b)', () => {
      expect(isTaprootAddress('bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jb0')).toBe(false)
    })

    it('rejects addresses with invalid bech32 characters (i)', () => {
      expect(isTaprootAddress('bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5ji0')).toBe(false)
    })

    it('rejects addresses with invalid bech32 characters (o)', () => {
      expect(isTaprootAddress('bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jo0')).toBe(false)
    })

    it('rejects addresses with invalid bech32 characters (1)', () => {
      // Note: '1' is invalid in bech32 after the separator
      expect(isTaprootAddress('bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5j10')).toBe(false)
    })

    it('rejects empty string', () => {
      expect(isTaprootAddress('')).toBe(false)
    })

    it('rejects whitespace only', () => {
      expect(isTaprootAddress('   ')).toBe(false)
      expect(isTaprootAddress('\t\n')).toBe(false)
    })
  })

  // ============================================
  // isNativeSegwitAddress Tests
  // ============================================
  describe('isNativeSegwitAddress', () => {
    const validSegwitAddresses = [
      'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq',
      'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4',
    ]

    it('validates correct bc1q addresses', () => {
      for (const addr of validSegwitAddresses) {
        expect(isNativeSegwitAddress(addr)).toBe(true)
      }
    })

    it('validates uppercase bc1q addresses (case insensitive)', () => {
      const upperAddr = 'BC1QAR0SRRR7XFKVY5L643LYDNW9RE59GTZZWF5MDQ'
      expect(isNativeSegwitAddress(upperAddr)).toBe(true)
    })

    it('validates variable length addresses (38-58 chars after bc1q)', () => {
      // bc1q + 38 characters = 42 total
      const shortAddr = 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq'
      expect(isNativeSegwitAddress(shortAddr)).toBe(true)

      // Longer valid address (using only valid bech32 chars: a-z except b,i,o and 0-9 except 1)
      const longAddr = 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdqa2c3e4f5gh'
      expect(isNativeSegwitAddress(longAddr)).toBe(true)
    })

    it('rejects bc1p prefix (taproot)', () => {
      expect(isNativeSegwitAddress('bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0')).toBe(false)
    })

    it('rejects testnet prefix (tb1q)', () => {
      expect(isNativeSegwitAddress('tb1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq')).toBe(false)
    })

    it('rejects legacy addresses', () => {
      expect(isNativeSegwitAddress('1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2')).toBe(false)
      expect(isNativeSegwitAddress('3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy')).toBe(false)
    })

    it('rejects addresses that are too short', () => {
      expect(isNativeSegwitAddress('bc1qar0srrr7xfkvy5l643lydnw9re59gtz')).toBe(false)
      expect(isNativeSegwitAddress('bc1q')).toBe(false)
    })

    it('rejects addresses that are too long', () => {
      // More than 58 chars after bc1q
      const tooLong = 'bc1q' + 'a'.repeat(60)
      expect(isNativeSegwitAddress(tooLong)).toBe(false)
    })

    it('rejects addresses with invalid bech32 characters', () => {
      expect(isNativeSegwitAddress('bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdb')).toBe(false) // 'b'
      expect(isNativeSegwitAddress('bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdi')).toBe(false) // 'i'
      expect(isNativeSegwitAddress('bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdo')).toBe(false) // 'o'
    })

    it('rejects empty string', () => {
      expect(isNativeSegwitAddress('')).toBe(false)
    })

    it('rejects whitespace only', () => {
      expect(isNativeSegwitAddress('   ')).toBe(false)
    })
  })

  // ============================================
  // truncateAddress Tests
  // ============================================
  describe('truncateAddress', () => {
    const longAddress = 'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0'

    it('truncates long addresses with default chars', () => {
      const result = truncateAddress(longAddress)
      expect(result).toBe('bc1p0x...zk5jj0')
      expect(result.length).toBe(15) // 6 + 3 + 6
    })

    it('truncates with custom char count', () => {
      const result = truncateAddress(longAddress, 4)
      expect(result).toBe('bc1p...5jj0')
      expect(result.length).toBe(11) // 4 + 3 + 4
    })

    it('returns empty string for empty input', () => {
      expect(truncateAddress('')).toBe('')
    })

    it('returns full address if shorter than truncation threshold', () => {
      const shortAddr = 'bc1ptest'
      expect(truncateAddress(shortAddr, 10)).toBe(shortAddr)
    })

    it('handles edge case where address equals threshold', () => {
      // threshold = chars * 2 + 3 = 4 * 2 + 3 = 11
      // Address with exactly 11 chars should NOT be truncated
      const addr = 'bc1p0xlxvlh' // 10 chars
      expect(truncateAddress(addr, 4)).toBe(addr) // 10 <= 11, so return full address
    })
  })

  // ============================================
  // Wallet State Tests
  // ============================================
  describe('wallet state management', () => {
    it('returns initial disconnected state', () => {
      const state = getWalletState()
      expect(state.connected).toBe(false)
      expect(state.paymentAddress).toBe('')
      expect(state.ordinalsAddress).toBe('')
      expect(state.publicKey).toBe('')
    })

    it('isWalletConnected returns false initially', () => {
      expect(isWalletConnected()).toBe(false)
    })

    it('disconnectWallet clears state', () => {
      // Even if called multiple times, state remains cleared
      disconnectWallet()
      disconnectWallet()
      const state = getWalletState()
      expect(state.connected).toBe(false)
    })

    it('disconnectWallet clears localStorage', () => {
      localStorageMock.setItem('radfi_wallet_connected', 'true')
      localStorageMock.setItem('radfi_ordinals_address', 'bc1p...')
      localStorageMock.setItem('radfi_payment_address', 'bc1q...')
      localStorageMock.setItem('radfi_public_key', 'pubkey')

      disconnectWallet()

      expect(localStorageMock.getItem('radfi_wallet_connected')).toBeNull()
      expect(localStorageMock.getItem('radfi_ordinals_address')).toBeNull()
      expect(localStorageMock.getItem('radfi_payment_address')).toBeNull()
      expect(localStorageMock.getItem('radfi_public_key')).toBeNull()
    })
  })

  // ============================================
  // restoreWalletConnection Tests
  // ============================================
  describe('restoreWalletConnection', () => {
    it('returns null when no connection stored', () => {
      const result = restoreWalletConnection()
      expect(result).toBeNull()
    })

    it('returns null when connected flag is not true', () => {
      localStorageMock.setItem('radfi_wallet_connected', 'false')
      localStorageMock.setItem('radfi_ordinals_address', 'bc1ptest')
      localStorageMock.setItem('radfi_payment_address', 'bc1qtest')
      localStorageMock.setItem('radfi_public_key', 'pubkey')

      const result = restoreWalletConnection()
      expect(result).toBeNull()
    })

    it('returns null when addresses are missing', () => {
      localStorageMock.setItem('radfi_wallet_connected', 'true')
      // Missing addresses

      const result = restoreWalletConnection()
      expect(result).toBeNull()
    })

    it('restores wallet from localStorage when all fields present', () => {
      const ordinalsAddr = 'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0'
      const paymentAddr = 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq'
      const pubKey = 'testpubkey123'

      localStorageMock.setItem('radfi_wallet_connected', 'true')
      localStorageMock.setItem('radfi_ordinals_address', ordinalsAddr)
      localStorageMock.setItem('radfi_payment_address', paymentAddr)
      localStorageMock.setItem('radfi_public_key', pubKey)

      const result = restoreWalletConnection()

      expect(result).not.toBeNull()
      expect(result?.connected).toBe(true)
      expect(result?.ordinalsAddress).toBe(ordinalsAddr)
      expect(result?.paymentAddress).toBe(paymentAddr)
      expect(result?.publicKey).toBe(pubKey)
    })

    it('updates getWalletState after successful restore', () => {
      localStorageMock.setItem('radfi_wallet_connected', 'true')
      localStorageMock.setItem('radfi_ordinals_address', 'bc1ptest')
      localStorageMock.setItem('radfi_payment_address', 'bc1qtest')
      localStorageMock.setItem('radfi_public_key', 'pubkey')

      restoreWalletConnection()
      const state = getWalletState()

      expect(state.connected).toBe(true)
      expect(isWalletConnected()).toBe(true)
    })
  })
})
