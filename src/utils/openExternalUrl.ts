/**
 * Validates that an external resource URL uses safe http(s) protocol.
 * Blocks javascript:, data:, or malformed URLs before rendering links.
 */
export function sanitizeExternalUrl(rawUrl: string | undefined): string {
  if (!rawUrl) return '#';
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '#';
  } catch {
    return '#';
  }
}

/**
 * Checks whether a category has live keyless API endpoints configured (Section 3.2).
 */
export const LIVE_API_CATEGORIES = new Set([
  'fonts',
  'icons',
  'art-motion',
  '2d-3d',
  'audio',
]);
