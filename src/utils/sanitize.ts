export function sanitizeUrl(url: string): string {
  if (!url.trim()) return ''

  // Block dangerous protocols
  const dangerous = ['javascript:', 'data:', 'vbscript:']
  const lower = url.toLowerCase().trim()
  if (dangerous.some(d => lower.startsWith(d))) {
    return ''
  }

  // For website, ensure https:// prefix if missing protocol
  if (url && !url.match(/^https?:\/\//i)) {
    return `https://${url}`
  }

  return url.trim()
}

export function sanitizeSocialHandle(handle: string): string {
  // Remove any URL parts, keep just the handle
  const cleaned = handle.trim()
    .replace(/^https?:\/\/(www\.)?(twitter|x|t)\.com\//i, '')
    .replace(/^https?:\/\/(www\.)?t\.me\//i, '')
    .replace(/^@/, '')

  // Only allow alphanumeric and underscore
  if (/^[a-zA-Z0-9_]*$/.test(cleaned)) {
    return cleaned
  }
  return ''
}
