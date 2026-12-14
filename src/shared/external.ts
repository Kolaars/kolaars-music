/** Pure link helpers for tracks played by an external provider's player. */

import type { Track } from './types'

/**
 * Public page for an external track.
 *
 * YouTube's iframe target is a normal watch page, but the app presents the
 * service as YouTube Music: `music.youtube.com` opens the same video there.
 */
export function externalOpenUrl(track: Track): string | null {
  const external = track.external
  if (!external) return null
  if (external.provider === 'youtube') {
    return `https://music.youtube.com/watch?v=${encodeURIComponent(external.id)}`
  }
  return external.pageUrl
}

/**
 * Public YouTube Music search for a track that exists only on disk.
 *
 * A local file has no public page a Discord button could open, but searching
 * the official service by artist and title is a real destination. It is a
 * search, not a claim that the same recording is available there.
 */
export function youtubeMusicSearchUrl(query: string): string | null {
  const trimmed = query.trim()
  if (!trimmed) return null
  return `https://music.youtube.com/search?q=${encodeURIComponent(trimmed)}`
}

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com'
])
const PLAYLIST_ID = /^[\w-]{10,100}$/

/**
 * Extracts a playlist id from a YouTube or YouTube Music playlist link.
 *
 * The import is deliberately narrow: only a `/playlist?list=…` page or a bare
 * playlist id is accepted. A watch link can carry a `list` parameter for an
 * auto-generated radio mix, which is not a playlist the user chose to keep.
 *
 * The scheme may be omitted, because copied links often lose it; the provider
 * request itself always goes over https.
 */
export function parseYouTubePlaylistUrl(raw: string): string | null {
  const input = String(raw ?? '').trim()
  if (!input) return null
  if (PLAYLIST_ID.test(input)) return input

  let url: URL
  try {
    url = new URL(input)
  } catch {
    try {
      url = new URL(`https://${input}`)
    } catch {
      return null
    }
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  if (!YOUTUBE_HOSTS.has(url.hostname.toLowerCase())) return null
  if (url.pathname.replace(/\/+$/, '') !== '/playlist') return null

  const id = url.searchParams.get('list')?.trim() ?? ''
  return PLAYLIST_ID.test(id) ? id : null
}
