#!/usr/bin/env node
/**
 * Unit checks for the pure helpers behind the Sources screen.
 *
 * Playlist import is driven by whatever link the user copies from the browser.
 * Getting the parser wrong means silently importing the wrong list or sending
 * a bogus id to the API, so the accepted and rejected shapes are pinned here.
 *
 * Usage: npm run test:sources
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const tsc = path.join(root, 'node_modules', 'typescript', 'bin', 'tsc')
if (!existsSync(tsc)) {
  console.error('typescript is not installed — run `npm install` first')
  process.exit(1)
}

const outDir = mkdtempSync(path.join(os.tmpdir(), 'kolaars-sources-'))
const sourceFiles = [
  path.join(root, 'src', 'shared', 'external.ts'),
  path.join(root, 'src', 'main', 'providers', 'youtube.ts')
]
const tsconfig = path.join(outDir, 'tsconfig.json')
writeFileSync(
  tsconfig,
  JSON.stringify(
    {
      compilerOptions: {
        outDir: outDir.replace(/\\/g, '/'),
        rootDir: path.join(root, 'src').replace(/\\/g, '/'),
        module: 'commonjs',
        target: 'es2022',
        moduleResolution: 'node',
        baseUrl: root.replace(/\\/g, '/'),
        paths: { '@shared/*': ['src/shared/*'] },
        esModuleInterop: true,
        skipLibCheck: true,
        strict: true
      },
      include: sourceFiles.map((file) => file.replace(/\\/g, '/'))
    },
    null,
    2
  )
)

const compiled = spawnSync(process.execPath, [tsc, '-p', tsconfig], {
  cwd: root,
  encoding: 'utf8'
})

if (compiled.status !== 0) {
  console.error(compiled.stdout ?? '')
  console.error(compiled.stderr ?? '')
  rmSync(outDir, { recursive: true, force: true })
  process.exit(1)
}

// The source uses the `@shared/*` alias. Point it at the compiled copy so the
// provider can run in plain Node without the Electron bundler.
const shimDir = path.join(outDir, 'node_modules', '@shared', 'i18n')
mkdirSync(shimDir, { recursive: true })
writeFileSync(
  path.join(shimDir, 'index.js'),
  "module.exports = require('../../../shared/i18n.js')\n"
)

const require = createRequire(import.meta.url)
const { parseYouTubePlaylistUrl, youtubeMusicSearchUrl } = require(
  path.join(outDir, 'shared', 'external.js')
)
const {
  importYouTubePlaylist,
  YOUTUBE_PLAYLIST_IMPORT_MAX
} = require(path.join(outDir, 'main', 'providers', 'youtube.js'))

let passed = 0
let failed = 0

function check(ok, name, detail = '') {
  if (ok) passed++
  else failed++
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${name}${detail ? ` — ${detail}` : ''}`)
}

function group(title) {
  console.log(`\n${title}`)
}

const ID = 'PLabc123_-XYZ987654'

group('playlist links people actually paste')
{
  const cases = [
    [`https://www.youtube.com/playlist?list=${ID}`, ID],
    [`https://music.youtube.com/playlist?list=${ID}`, ID],
    [`https://m.youtube.com/playlist?list=${ID}`, ID],
    [`http://youtube.com/playlist?list=${ID}`, ID],
    [`www.youtube.com/playlist?list=${ID}`, ID],
    [`music.youtube.com/playlist?list=${ID}`, ID],
    [`https://www.youtube.com/playlist?list=${ID}&si=shareToken`, ID],
    [`https://www.youtube.com/playlist/?list=${ID}`, ID],
    [`https://WWW.YOUTUBE.COM/playlist?list=${ID}`, ID],
    [`  https://www.youtube.com/playlist?list=${ID}  `, ID],
    [ID, ID]
  ]
  for (const [input, expected] of cases) {
    const got = parseYouTubePlaylistUrl(input)
    check(got === expected, `${JSON.stringify(input.trim())} → ${expected}`, got === expected ? '' : `got ${got}`)
  }
}

group('things that are not a playlist link')
{
  const cases = [
    '',
    '   ',
    `https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=${ID}`,
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://www.youtube.com/channel/UC1234567890',
    'https://www.youtube.com/@artist',
    'https://www.youtube.com/playlist?list=short',
    'https://www.youtube.com/playlist?list=',
    'https://www.youtube.com/playlist',
    `https://example.com/playlist?list=${ID}`,
    `https://youtu.be/playlist?list=${ID}`,
    `https://youtube.com.evil.example/playlist?list=${ID}`,
    `javascript:alert(1)//youtube.com/playlist?list=${ID}`,
    `ftp://youtube.com/playlist?list=${ID}`
  ]
  for (const input of cases) {
    const got = parseYouTubePlaylistUrl(input)
    check(got === null, `${JSON.stringify(input)} is rejected`, got === null ? '' : `got ${got}`)
  }
}

group('public links')
{
  check(
    youtubeMusicSearchUrl('Artist - Song') === 'https://music.youtube.com/search?q=Artist%20-%20Song',
    'the YouTube Music search link is encoded'
  )
  check(youtubeMusicSearchUrl('   ') === null, 'an empty search has no link')
}

/* ------------------------------------------------------------------ */
/* Playlist import, with the network replaced by local JSON.           */
/* ------------------------------------------------------------------ */

const realFetch = globalThis.fetch

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' }
  })
}

function installFetch(handler) {
  const calls = []
  globalThis.fetch = async (input) => {
    const url = typeof input === 'string' ? input : input.url
    calls.push(url)
    return handler(url)
  }
  return calls
}

function videoItem(id, index = 0) {
  return {
    id,
    snippet: {
      title: `Artist ${index} - Song ${index} (Official Video)`,
      channelTitle: `Artist ${index}`,
      publishedAt: '2024-01-02T00:00:00Z',
      tags: ['tag', 'music'],
      thumbnails: {
        high: { url: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, width: 480, height: 360 }
      }
    },
    contentDetails: { duration: 'PT3M21S' },
    status: { embeddable: index % 2 === 0 }
  }
}

async function expectFailure(fn, expected) {
  try {
    await fn()
    check(false, `fails with “${expected}”`, 'no error was thrown')
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    check(message.includes(expected), `fails with “${expected}”`, message)
  }
}

group('playlist import reads metadata only and keeps order')
{
  const playlistId = 'PLimportTest1234567890'
  const calls = installFetch((url) => {
    const parsed = new URL(url)
    if (parsed.pathname.endsWith('/playlists')) {
      return jsonResponse({
        items: [{ snippet: { title: 'Road Trip', channelTitle: 'Kolaars' } }]
      })
    }
    if (parsed.pathname.endsWith('/playlistItems')) {
      return jsonResponse({
        items: [
          { contentDetails: { videoId: 'vidA0000001' } },
          { snippet: { resourceId: { videoId: 'vidB0000002' } } },
          { snippet: {} }
        ]
      })
    }
    if (parsed.pathname.endsWith('/videos')) {
      const ids = (parsed.searchParams.get('id') ?? '').split(',')
      return jsonResponse({ items: ids.map((id, index) => videoItem(id, index)) })
    }
    throw new Error(`unexpected request: ${url}`)
  })

  try {
    const imported = await importYouTubePlaylist('test-key', playlistId)
    check(imported.provider === 'youtube', 'the import keeps the provider')
    check(imported.id === playlistId, 'the provider playlist id is kept')
    check(imported.title === 'Road Trip', 'the title comes from YouTube')
    check(imported.author === 'Kolaars', 'the channel comes from YouTube')
    check(imported.truncated === false, 'a short playlist is not truncated')
    check(
      imported.tracks.map((track) => track.id).join(',') === 'yt:vidA0000001,yt:vidB0000002',
      'the video order is preserved and broken entries are skipped'
    )
    check(
      imported.tracks[0]?.title === 'Song 0' &&
        imported.tracks[0]?.artist === 'Artist 0' &&
        imported.tracks[0]?.duration === 201,
      'titles, artists, and durations are parsed from video details'
    )
    check(
      imported.tracks[0]?.external?.pageUrl === 'https://www.youtube.com/watch?v=vidA0000001',
      'playback still points at the official page'
    )
    check(
      imported.tracks[0]?.streamUrl === '' && imported.tracks[1]?.external?.embeddable === false,
      'no stream URL is extracted and embeddability is carried over'
    )
    check(
      calls.length === 3 &&
        calls.some((url) => url.includes('/playlists?')) &&
        calls.some((url) => url.includes('/playlistItems?')) &&
        calls.some((url) => url.includes('/videos?')),
      'one header, one item page, and one details call are made'
    )
    check(
      calls.every((url) => new URL(url).searchParams.get('key') === 'test-key'),
      'every request carries the configured key'
    )
    check(
      calls.every((url) => !url.includes('/search?')),
      'playlist import never spends 100 units on search.list'
    )
  } finally {
    globalThis.fetch = realFetch
  }
}

group('playlist import stops at the safety cap')
{
  const total = YOUTUBE_PLAYLIST_IMPORT_MAX + 50
  const ids = Array.from(
    { length: total },
    (_, index) => `PLvid${String(index).padStart(6, '0')}`
  )
  const calls = installFetch((url) => {
    const parsed = new URL(url)
    if (parsed.pathname.endsWith('/playlists')) {
      return jsonResponse({ items: [{ snippet: { title: 'Long list', channelTitle: 'Archive' } }] })
    }
    if (parsed.pathname.endsWith('/playlistItems')) {
      const start = Number(parsed.searchParams.get('pageToken') ?? '0')
      const pageIds = ids.slice(start, start + 50)
      const next = start + 50 < total ? String(start + 50) : undefined
      return jsonResponse({
        items: pageIds.map((videoId) => ({ contentDetails: { videoId } })),
        ...(next ? { nextPageToken: next } : {})
      })
    }
    if (parsed.pathname.endsWith('/videos')) {
      const chunk = (parsed.searchParams.get('id') ?? '').split(',')
      return jsonResponse({ items: chunk.map((id, index) => videoItem(id, index)) })
    }
    throw new Error(`unexpected request: ${url}`)
  })

  try {
    const imported = await importYouTubePlaylist('test-key', 'PLlongList1234567890')
    check(
      imported.tracks.length === YOUTUBE_PLAYLIST_IMPORT_MAX,
      `only ${YOUTUBE_PLAYLIST_IMPORT_MAX} tracks are imported`
    )
    check(imported.truncated === true, 'a longer playlist is marked as truncated')
    check(
      calls.filter((url) => url.includes('/playlistItems?')).length === 5,
      'the importer stops after five item pages'
    )
    check(
      calls.filter((url) => url.includes('/videos?')).length === 5,
      'video details are fetched in chunks of fifty'
    )
    check(
      imported.tracks[0]?.id === `yt:${ids[0]}` &&
        imported.tracks[imported.tracks.length - 1]?.id ===
          `yt:${ids[YOUTUBE_PLAYLIST_IMPORT_MAX - 1]}`,
      'the first part of the playlist is kept in order'
    )
  } finally {
    globalThis.fetch = realFetch
  }
}

group('playlist import explains failures')
{
  let calls = installFetch(() => {
    throw new Error('the network must not be touched for an invalid id')
  })
  try {
    await expectFailure(
      () => importYouTubePlaylist('test-key', 'short'),
      'Некорректная ссылка на плейлист YouTube'
    )
    check(calls.length === 0, 'an invalid id is rejected before any request')
  } finally {
    globalThis.fetch = realFetch
  }

  calls = installFetch(() => jsonResponse({ error: { message: 'not found' } }, 404))
  try {
    await expectFailure(
      () => importYouTubePlaylist('test-key', 'PLmissing1234567890'),
      'Плейлист не найден, закрыт или удалён'
    )
  } finally {
    globalThis.fetch = realFetch
  }

  calls = installFetch(() => jsonResponse({ error: { message: 'quota' } }, 403))
  try {
    await expectFailure(
      () => importYouTubePlaylist('test-key', 'PLquota1234567890'),
      'YouTube отклонил запрос'
    )
  } finally {
    globalThis.fetch = realFetch
  }

  installFetch((url) => {
    const parsed = new URL(url)
    if (parsed.pathname.endsWith('/playlists')) return jsonResponse({ items: [] })
    return jsonResponse({})
  })
  try {
    await expectFailure(
      () => importYouTubePlaylist('test-key', 'PLemptyHeader123456'),
      'Плейлист не найден, закрыт или удалён'
    )
  } finally {
    globalThis.fetch = realFetch
  }

  installFetch((url) => {
    const parsed = new URL(url)
    if (parsed.pathname.endsWith('/playlists')) {
      return jsonResponse({ items: [{ snippet: { title: 'Nothing' } }] })
    }
    return jsonResponse({ items: [{ snippet: {} }] })
  })
  try {
    await expectFailure(
      () => importYouTubePlaylist('test-key', 'PLemptyItems1234567'),
      'В плейлисте нет доступных видео'
    )
  } finally {
    globalThis.fetch = realFetch
  }
}

rmSync(outDir, { recursive: true, force: true })

console.log(failed ? `\n${failed} failed, ${passed} passed` : `\nall ${passed} source checks passed`)
process.exit(failed ? 1 : 0)
