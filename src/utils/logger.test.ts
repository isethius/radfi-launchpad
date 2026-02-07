import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

describe('logger', () => {
  const originalConsoleLog = console.log
  const originalConsoleWarn = console.warn
  const originalConsoleError = console.error

  beforeEach(() => {
    console.log = vi.fn()
    console.warn = vi.fn()
    console.error = vi.fn()
  })

  afterEach(() => {
    console.log = originalConsoleLog
    console.warn = originalConsoleWarn
    console.error = originalConsoleError
    vi.resetModules()
  })

  describe('in development mode', () => {
    beforeEach(async () => {
      vi.stubEnv('DEV', true)
    })

    afterEach(() => {
      vi.unstubAllEnvs()
    })

    it('logger.log outputs in development', async () => {
      const { logger } = await import('./logger')
      logger.log('test message')
      expect(console.log).toHaveBeenCalledWith('test message')
    })

    it('logger.warn outputs in development', async () => {
      const { logger } = await import('./logger')
      logger.warn('warning message')
      expect(console.warn).toHaveBeenCalledWith('warning message')
    })

    it('logger.error always outputs', async () => {
      const { logger } = await import('./logger')
      logger.error('error message')
      expect(console.error).toHaveBeenCalledWith('error message')
    })
  })

  describe('in production mode', () => {
    beforeEach(async () => {
      vi.stubEnv('DEV', false)
    })

    afterEach(() => {
      vi.unstubAllEnvs()
    })

    it('logger.log suppresses output in production', async () => {
      const { logger } = await import('./logger')
      logger.log('test message')
      expect(console.log).not.toHaveBeenCalled()
    })

    it('logger.warn suppresses output in production', async () => {
      const { logger } = await import('./logger')
      logger.warn('warning message')
      expect(console.warn).not.toHaveBeenCalled()
    })

    it('logger.error always outputs even in production', async () => {
      const { logger } = await import('./logger')
      logger.error('error message')
      expect(console.error).toHaveBeenCalledWith('error message')
    })
  })
})
