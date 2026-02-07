/**
 * Logger Utility
 *
 * Provides conditional logging that is disabled in production builds.
 * Only error-level logs are preserved in production for critical issue tracking.
 */

const isDev = import.meta.env.DEV

export const logger = {
  log: (...args: unknown[]) => isDev && console.log(...args),
  warn: (...args: unknown[]) => isDev && console.warn(...args),
  error: (...args: unknown[]) => console.error(...args), // Keep errors in production
}
