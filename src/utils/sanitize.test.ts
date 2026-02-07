import { describe, it, expect } from 'vitest'
import { sanitizeUrl, sanitizeSocialHandle } from './sanitize'

describe('sanitizeUrl', () => {
  it('blocks javascript: protocol', () => {
    expect(sanitizeUrl('javascript:alert("xss")')).toBe('')
    expect(sanitizeUrl('JAVASCRIPT:alert("xss")')).toBe('')
    expect(sanitizeUrl('JavaScript:void(0)')).toBe('')
  })

  it('blocks data: protocol', () => {
    expect(sanitizeUrl('data:text/html,<script>alert(1)</script>')).toBe('')
    expect(sanitizeUrl('DATA:text/html,test')).toBe('')
  })

  it('blocks vbscript: protocol', () => {
    expect(sanitizeUrl('vbscript:msgbox("xss")')).toBe('')
    expect(sanitizeUrl('VBSCRIPT:test')).toBe('')
  })

  it('adds https:// prefix when missing protocol', () => {
    expect(sanitizeUrl('example.com')).toBe('https://example.com')
    expect(sanitizeUrl('www.example.com')).toBe('https://www.example.com')
  })

  it('preserves valid https:// URLs', () => {
    expect(sanitizeUrl('https://example.com')).toBe('https://example.com')
    expect(sanitizeUrl('https://example.com/path')).toBe('https://example.com/path')
  })

  it('preserves valid http:// URLs', () => {
    expect(sanitizeUrl('http://example.com')).toBe('http://example.com')
  })

  it('returns empty string for empty input', () => {
    expect(sanitizeUrl('')).toBe('')
    expect(sanitizeUrl('   ')).toBe('')
  })

  it('trims whitespace from valid URLs', () => {
    // Note: The function trims after protocol check, so leading spaces
    // cause https:// prefix to be added. Trailing spaces are trimmed.
    expect(sanitizeUrl('https://example.com  ')).toBe('https://example.com')
  })
})

describe('sanitizeSocialHandle', () => {
  it('extracts handle from Twitter URL', () => {
    expect(sanitizeSocialHandle('https://twitter.com/username')).toBe('username')
    expect(sanitizeSocialHandle('https://x.com/username')).toBe('username')
    expect(sanitizeSocialHandle('https://www.twitter.com/username')).toBe('username')
  })

  it('extracts handle from Telegram URL', () => {
    expect(sanitizeSocialHandle('https://t.me/username')).toBe('username')
    expect(sanitizeSocialHandle('https://www.t.me/username')).toBe('username')
  })

  it('removes @ prefix', () => {
    expect(sanitizeSocialHandle('@username')).toBe('username')
    expect(sanitizeSocialHandle('@test_user')).toBe('test_user')
  })

  it('allows alphanumeric and underscore only', () => {
    expect(sanitizeSocialHandle('valid_user123')).toBe('valid_user123')
    expect(sanitizeSocialHandle('TestUser')).toBe('TestUser')
  })

  it('rejects handles with invalid characters', () => {
    expect(sanitizeSocialHandle('user.name')).toBe('')
    expect(sanitizeSocialHandle('user-name')).toBe('')
    expect(sanitizeSocialHandle('user name')).toBe('')
    expect(sanitizeSocialHandle('user!@#')).toBe('')
  })

  it('returns empty string for empty input', () => {
    expect(sanitizeSocialHandle('')).toBe('')
    expect(sanitizeSocialHandle('   ')).toBe('')
  })

  it('handles mixed case Twitter/X URLs', () => {
    expect(sanitizeSocialHandle('HTTPS://TWITTER.COM/username')).toBe('username')
    expect(sanitizeSocialHandle('https://T.me/username')).toBe('username')
  })
})
