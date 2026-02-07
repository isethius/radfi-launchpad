import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { withRetry, MAX_RETRIES, BASE_DELAY_MS } from './radfiApi'

describe('withRetry', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('returns result on first successful attempt', async () => {
    const fn = vi.fn().mockResolvedValue('success')
    const promise = withRetry(fn)
    await vi.runAllTimersAsync()
    const result = await promise

    expect(result).toBe('success')
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('retries on 500 errors and succeeds', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(new Error('Server error 500'))
      .mockRejectedValueOnce(new Error('Server error 500'))
      .mockResolvedValue('success')

    const promise = withRetry(fn)
    await vi.runAllTimersAsync()
    const result = await promise

    expect(result).toBe('success')
    expect(fn).toHaveBeenCalledTimes(3)
  })

  it('retries on network errors', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValue('success')

    const promise = withRetry(fn)
    await vi.runAllTimersAsync()
    const result = await promise

    expect(result).toBe('success')
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('does NOT retry on 401 errors', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('Unauthorized 401'))

    // Attach catch handler immediately to prevent unhandled rejection
    const promise = withRetry(fn).catch((e: Error) => e)
    await vi.runAllTimersAsync()

    const error = await promise
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toBe('Unauthorized 401')
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('does NOT retry on 403 errors', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('Forbidden 403'))

    const promise = withRetry(fn).catch((e: Error) => e)
    await vi.runAllTimersAsync()

    const error = await promise
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toBe('Forbidden 403')
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('does NOT retry on 400 errors', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('Bad Request 400'))

    const promise = withRetry(fn).catch((e: Error) => e)
    await vi.runAllTimersAsync()

    const error = await promise
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toBe('Bad Request 400')
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('throws after max retries exceeded', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('Server error'))

    const promise = withRetry(fn).catch((e: Error) => e)
    await vi.runAllTimersAsync()

    const error = await promise
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toBe('Server error')
    expect(fn).toHaveBeenCalledTimes(MAX_RETRIES + 1)
  })

  it('uses exponential backoff timing', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(new Error('Error 1'))
      .mockRejectedValueOnce(new Error('Error 2'))
      .mockResolvedValue('success')

    const promise = withRetry(fn)

    // First attempt is immediate
    expect(fn).toHaveBeenCalledTimes(1)

    // After first delay (BASE_DELAY_MS * 2^0 = 1000ms + jitter)
    await vi.advanceTimersByTimeAsync(BASE_DELAY_MS + 500)
    expect(fn).toHaveBeenCalledTimes(2)

    // After second delay (BASE_DELAY_MS * 2^1 = 2000ms + jitter)
    await vi.advanceTimersByTimeAsync(BASE_DELAY_MS * 2 + 500)
    expect(fn).toHaveBeenCalledTimes(3)

    await vi.runAllTimersAsync()
    const result = await promise
    expect(result).toBe('success')
  })

  it('respects custom retry count', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('Error'))

    const promise = withRetry(fn, 1).catch((e: Error) => e)
    await vi.runAllTimersAsync()

    const error = await promise
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toBe('Error')
    expect(fn).toHaveBeenCalledTimes(2) // Initial + 1 retry
  })
})
