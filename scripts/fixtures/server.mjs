#!/usr/bin/env node
/**
 * Deterministic Internet Archive stand-in for tests.
 *
 * The app talks to four public endpoints (see `src/shared/archive.ts`). This
 * server answers the same shapes from in-memory data, so unit checks and smoke
 * tests never depend on archive.org being reachable:
 *
 *   GET /advancedsearch.php?q=…&rows=…&page=…   fixed search response
 *   GET /metadata/<identifier>                  items with one WAV track
 *   GET /download/<identifier>/<file>           generated WAV, Range-aware
 *   GET /services/img/<identifier>              generated PNG cover
 *   GET /details/<identifier>                   minimal attribution page
 *
 * Audio is a quiet generated tone, not a real recording: tiny, reproducible
 * and free of any licensing question. Identifiers not in the fixture list get
 * a synthesized item as well, which keeps the bundled seed catalog playable
 * when its URLs are rewritten to this server.
 *
 * Failure modes are opt-in through query parameters, so the happy path stays
 * untouched:
 *
 *   ?__fail=429|500|503|bad-json|timeout    return that failure
 *   ?__delay=250                            wait 250 ms first
 *
 * Usage:
 *   node scripts/fixtures/server.mjs [--port 8080]
 *
 * The module also exports `startFixtureServer()` for the smoke scripts and
 * `FIXTURE_ITEMS` for assertions.
 */

import http from 'node:http'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { deflateSync } from 'node:zlib'

/** Length of every generated audio file. */
export const FIXTURE_SECONDS = 15
const SAMPLE_RATE = 22_050
const AUDIO_CACHE_LIMIT = 40

/** One entry per shelf plus a couple of extras; search returns all of them. */
export const FIXTURE_ITEMS = [
  {
    identifier: 'kolaars-fixture-jazz-1',
    title: 'Jazz Fixture No. 1',
    artist: 'Kolaars Test Orchestra',
    album: 'Fixture Sessions, Vol. 1',
    year: 1927,
    genres: ['jazz', '78rpm'],
    frequency: 330
  },
  {
    identifier: 'kolaars-fixture-blues-1',
    title: 'Blues Fixture No. 1',
    artist: 'Kolaars Test Singers',
    album: 'Fixture Sessions, Vol. 1',
    year: 1928,
    genres: ['blues', 'spiritual'],
    frequency: 294
  },
  {
    identifier: 'kolaars-fixture-country-1',
    title: 'Country Fixture No. 1',
    artist: 'Kolaars Test String Band',
    album: 'Fixture Sessions, Vol. 1',
    year: 1929,
    genres: ['country', 'folk'],
    frequency: 392
  },
  {
    identifier: 'kolaars-fixture-ragtime-1',
    title: 'Ragtime Fixture No. 1',
    artist: 'Kolaars Test Piano',
    album: 'Fixture Sessions, Vol. 1',
    year: 1917,
    genres: ['ragtime'],
    frequency: 440
  },
  {
    identifier: 'kolaars-fixture-dance-1',
    title: 'Dance Fixture No. 1',
    artist: 'Kolaars Test Dance Band',
    album: 'Fixture Sessions, Vol. 2',
    year: 1931,
    genres: ['dance', 'big band'],
    frequency: 349
  },
  {
    identifier: 'kolaars-fixture-waltz-1',
    title: 'Waltz Fixture No. 1',
    artist: 'Kolaars Test Salon Orchestra',
    album: 'Fixture Sessions, Vol. 2',
    year: 1912,
    genres: ['waltz'],
    frequency: 262
  },
  {
    identifier: 'kolaars-fixture-christmas-1',
    title: 'Christmas Fixture No. 1',
    artist: 'Kolaars Test Choir',
    album: 'Fixture Sessions, Vol. 2',
    year: 1921,
    genres: ['christmas'],
    frequency: 523
  },
  {
    identifier: 'kolaars-fixture-classical-1',
    title: 'Classical Fixture No. 1',
    artist: 'Kolaars Test Chamber Players',
    album: 'Fixture Sessions, Vol. 3',
    year: 1925,
    genres: ['classical', 'opera'],
    frequency: 196
  },
  {
    identifier: 'kolaars-fixture-musopen-1',
    title: 'Musopen Fixture No. 1',
    artist: 'Kolaars Test Ensemble',
    album: 'Fixture Sessions, Vol. 3',
    year: 1930,
    genres: ['classical'],
    frequency: 220
  },
  {
    identifier: 'kolaars-fixture-netlabel-1',
    title: 'Netlabel Fixture No. 1',
    artist: 'Kolaars Test Collective',
    album: 'Fixture Sessions, Vol. 3',
    year: 2020,
    genres: ['electronic', 'creative commons'],
    frequency: 277
  },
  {
    identifier: 'kolaars-fixture-jazz-2',
    title: 'Jazz Fixture No. 2',
    artist: 'Kolaars Test Orchestra',
    album: 'Fixture Sessions, Vol. 1',
    year: 1927,
    genres: ['jazz', 'dance'],
    frequency: 311
  },
  {
    identifier: 'kolaars-fixture-blues-2',
    title: 'Blues Fixture No. 2',
    artist: 'Kolaars Test Singers',
    album: 'Fixture Sessions, Vol. 1',
    year: 1928,
    genres: ['blues'],
    frequency: 247
  }
]

const FIXTURE_BY_ID = new Map(FIXTURE_ITEMS.map((item) => [item.identifier, item]))

/* ------------------------------------------------------------------ */
/* Generated assets                                                    */
/* ------------------------------------------------------------------ */

function makeWav(seconds, rate, frequency) {
  const frames = Math.round(seconds * rate)
  const data = Buffer.alloc(frames * 2)
  for (let i = 0; i < frames; i++) {
    // Fade in/out so the fixture does not click at the edges.
    const edge = Math.min(1, i / (rate * 0.05), (frames - i) / (rate * 0.05))
    const sample = Math.sin((2 * Math.PI * frequency * i) / rate) * 4000 * edge
    data.writeInt16LE(Math.round(sample), i * 2)
  }
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + data.length, 4)
  header.write('WAVE', 8)
  header.write('fmt ', 12)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(rate, 24)
  header.writeUInt32LE(rate * 2, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(data.length, 40)
  return Buffer.concat([header, data])
}

const CRC_TABLE = (() => {
  const table = new Int32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c
  }
  return table
})()

function crc32(buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunk(type, data) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, crc])
}

/** A small gradient PNG, minimally valid so Chromium will decode it. */
function makePng(width = 48, height = 48, [r, g, b] = [120, 90, 220]) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8 // bit depth
  header[9] = 2 // truecolour
  const raw = Buffer.alloc(height * (1 + width * 3))
  for (let y = 0; y < height; y++) {
    const row = y * (1 + width * 3)
    for (let x = 0; x < width; x++) {
      raw[row + 1 + x * 3] = (r + x * 2) & 0xff
      raw[row + 2 + x * 3] = (g + y * 2) & 0xff
      raw[row + 3 + x * 3] = b
    }
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0))
  ])
}

const audioCache = new Map()
const coverCache = new Map()

function remember(cache, key, value, limit) {
  if (cache.size >= limit) cache.delete(cache.keys().next().value)
  cache.set(key, value)
  return value
}

function audioFor(identifier) {
  const key = `audio:${identifier}`
  const cached = audioCache.get(key)
  if (cached) return cached
  const item = FIXTURE_BY_ID.get(identifier)
  const frequency = item?.frequency ?? 330
  return remember(audioCache, key, makeWav(FIXTURE_SECONDS, SAMPLE_RATE, frequency), AUDIO_CACHE_LIMIT)
}

function coverFor(identifier) {
  const cached = coverCache.get(identifier)
  if (cached) return cached
  let hash = 0
  for (const char of identifier) hash = (hash * 31 + char.codePointAt(0)) >>> 0
  const colour = [80 + (hash & 0x7f), 60 + ((hash >>> 8) & 0x7f), 120 + ((hash >>> 16) & 0x7f)]
  return remember(coverCache, identifier, makePng(48, 48, colour), 80)
}

/* ------------------------------------------------------------------ */
/* Archive-shaped responses                                            */
/* ------------------------------------------------------------------ */

function itemMetadata(identifier) {
  const item = FIXTURE_BY_ID.get(identifier)
  const title = item?.title ?? identifier
  const artist = item?.artist ?? 'Kolaars Fixtures'
  const album = item?.album ?? 'Fixture Sessions'
  const year = item?.year ?? 1927
  const genres = item?.genres ?? ['fixture']
  const fileName = `${title}.wav`

  return {
    created: 1_700_000_000,
    dir: `/fixtures/${identifier}`,
    files: [
      {
        name: fileName,
        format: 'WAVE',
        length: String(FIXTURE_SECONDS),
        size: String(audioFor(identifier).length),
        title,
        artist,
        album,
        track: '1',
        genre: genres[0]
      }
    ],
    metadata: {
      identifier,
      title: album,
      creator: [artist],
      date: `${year}-01-01`,
      year: String(year),
      genre: genres,
      subject: genres,
      licenseurl: 'https://creativecommons.org/publicdomain/mark/1.0/',
      rights: 'Public domain (test fixture)',
      collection: ['georgeblood'],
      description: `Deterministic fixture item served locally for ${identifier}.`
    }
  }
}

function searchDoc(item) {
  return {
    identifier: item.identifier,
    title: item.title,
    creator: [item.artist],
    year: String(item.year),
    date: `${item.year}-01-01`,
    genre: item.genres,
    subject: item.genres,
    licenseurl: 'https://creativecommons.org/publicdomain/mark/1.0/',
    collection: ['georgeblood'],
    downloads: 1000
  }
}

/* ------------------------------------------------------------------ */
/* HTTP helpers                                                        */
/* ------------------------------------------------------------------ */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Range, Content-Type',
  'Access-Control-Expose-Headers': 'Accept-Ranges, Content-Length, Content-Range',
  'Cross-Origin-Resource-Policy': 'cross-origin',
  'Cache-Control': 'no-store'
}

function send(res, status, headers, body) {
  res.writeHead(status, { ...CORS_HEADERS, ...headers })
  if (body === undefined) res.end()
  else res.end(body)
}

function sendJson(res, status, value) {
  const body = Buffer.from(JSON.stringify(value), 'utf8')
  send(
    res,
    status,
    {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': String(body.length)
    },
    body
  )
}

function sendText(res, status, text, type = 'text/plain; charset=utf-8') {
  const body = Buffer.from(text, 'utf8')
  send(res, status, { 'Content-Type': type, 'Content-Length': String(body.length) }, body)
}

function decodePathPart(value) {
  try {
    return decodeURIComponent(value)
  } catch {
    return null
  }
}

/** Single-range parser; malformed or unsatisfiable ranges return null. */
export function parseRange(header, size) {
  if (!header) return null
  const match = /^bytes=(\d*)-(\d*)$/.exec(String(header).trim())
  if (!match) return null
  const [, rawStart, rawEnd] = match
  if (!rawStart && !rawEnd) return null

  let start
  let end
  if (!rawStart) {
    const suffix = Number(rawEnd)
    if (!Number.isFinite(suffix) || suffix <= 0) return null
    start = Math.max(0, size - suffix)
    end = size - 1
  } else {
    start = Number(rawStart)
    end = rawEnd ? Math.min(Number(rawEnd), size - 1) : size - 1
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= size) return null
  return { start, end }
}

function sendBuffer(req, res, type, buffer, { head = false } = {}) {
  const range = req.headers.range ? parseRange(req.headers.range, buffer.length) : null
  if (req.headers.range && !range) {
    send(res, 416, {
      'Content-Type': type,
      'Accept-Ranges': 'bytes',
      'Content-Range': `bytes */${buffer.length}`
    })
    return
  }

  if (range) {
    const body = buffer.subarray(range.start, range.end + 1)
    send(
      res,
      206,
      {
        'Content-Type': type,
        'Accept-Ranges': 'bytes',
        'Content-Length': String(body.length),
        'Content-Range': `bytes ${range.start}-${range.end}/${buffer.length}`
      },
      head ? undefined : body
    )
    return
  }

  send(
    res,
    200,
    {
      'Content-Type': type,
      'Accept-Ranges': 'bytes',
      'Content-Length': String(buffer.length)
    },
    head ? undefined : buffer
  )
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Applies the opt-in failure knobs; returns true when the request is done. */
async function applyFailure(req, res, url) {
  const delay = Number(url.searchParams.get('__delay') ?? 0)
  if (Number.isFinite(delay) && delay > 0) await sleep(Math.min(delay, 30_000))

  const mode = url.searchParams.get('__fail')
  if (!mode) return false

  if (mode === 'timeout') {
    await sleep(10_000)
    sendJson(res, 504, { error: 'fixture timeout' })
    return true
  }
  if (mode === 'bad-json') {
    sendText(res, 200, '<!doctype html><title>not json</title><p>not json</p>', 'text/html; charset=utf-8')
    return true
  }
  if (/^\d{3}$/.test(mode)) {
    sendJson(res, Number(mode), { error: `fixture ${mode}` })
    return true
  }
  sendJson(res, 500, { error: `unknown fixture failure: ${mode}` })
  return true
}

/* ------------------------------------------------------------------ */
/* Router                                                              */
/* ------------------------------------------------------------------ */

async function handle(req, res) {
  if (req.method === 'OPTIONS') {
    send(res, 204, {})
    return
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { error: 'method not allowed' })
    return
  }

  const head = req.method === 'HEAD'
  const url = new URL(req.url ?? '/', 'http://127.0.0.1')
  if (await applyFailure(req, res, url)) return

  const pathname = url.pathname

  if (pathname === '/__fixtures/health') {
    sendJson(res, 200, {
      ok: true,
      items: FIXTURE_ITEMS.length,
      seconds: FIXTURE_SECONDS,
      origin: `http://${req.headers.host}`
    })
    return
  }

  if (pathname === '/advancedsearch.php') {
    const query = (url.searchParams.get('q') ?? '').trim()
    const rows = Math.min(50, Math.max(1, Number(url.searchParams.get('rows') ?? 24) || 24))
    const page = Math.max(1, Number(url.searchParams.get('page') ?? 1) || 1)
    const docs = query && !/no-results/i.test(query) ? FIXTURE_ITEMS.map(searchDoc) : []
    const start = Math.min(docs.length, (page - 1) * rows)
    sendJson(res, 200, {
      responseHeader: { status: 0 },
      response: {
        numFound: docs.length,
        start,
        docs: docs.slice(start, start + rows)
      }
    })
    return
  }

  if (pathname.startsWith('/metadata/')) {
    const identifier = decodePathPart(pathname.slice('/metadata/'.length))
    if (!identifier) {
      sendJson(res, 400, { error: 'bad identifier' })
      return
    }
    sendJson(res, 200, itemMetadata(identifier))
    return
  }

  if (pathname.startsWith('/download/')) {
    const rest = pathname.slice('/download/'.length)
    const slash = rest.indexOf('/')
    if (slash <= 0 || slash === rest.length - 1) {
      sendJson(res, 404, { error: 'expected /download/<identifier>/<file>' })
      return
    }
    const identifier = decodePathPart(rest.slice(0, slash))
    const fileName = decodePathPart(rest.slice(slash + 1))
    if (!identifier || !fileName) {
      sendJson(res, 400, { error: 'bad download path' })
      return
    }
    sendBuffer(req, res, 'audio/wav', audioFor(identifier), { head })
    return
  }

  if (pathname.startsWith('/services/img/')) {
    const identifier = decodePathPart(pathname.slice('/services/img/'.length))
    if (!identifier) {
      sendJson(res, 400, { error: 'bad identifier' })
      return
    }
    sendBuffer(req, res, 'image/png', coverFor(identifier), { head })
    return
  }

  if (pathname.startsWith('/details/')) {
    const identifier = decodePathPart(pathname.slice('/details/'.length))
    if (!identifier) {
      sendJson(res, 400, { error: 'bad identifier' })
      return
    }
    const item = FIXTURE_BY_ID.get(identifier)
    const title = item?.title ?? identifier
    sendText(
      res,
      200,
      `<!doctype html><meta charset="utf-8"><title>${title}</title>` +
        `<h1>${title}</h1><p>Local fixture item <code>${identifier}</code>. ` +
        'This page exists so provenance links have somewhere safe to land in tests.</p>',
      'text/html; charset=utf-8'
    )
    return
  }

  sendJson(res, 404, { error: `no fixture route for ${pathname}` })
}

/* ------------------------------------------------------------------ */
/* Lifecycle                                                           */
/* ------------------------------------------------------------------ */

/**
 * Starts the stand-in on loopback. Port 0 (the default) picks a free port;
 * the returned origin is what `KOLAARS_ARCHIVE_BASE_URL` expects.
 */
export async function startFixtureServer(options = {}) {
  const server = http.createServer((req, res) => {
    handle(req, res).catch((error) => {
      if (res.headersSent) {
        res.end()
        return
      }
      sendJson(res, 500, { error: String(error?.message ?? error) })
    })
  })
  server.keepAliveTimeout = 1_000

  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(options.port ?? 0, '127.0.0.1', () => {
      server.off('error', reject)
      resolve()
    })
  })

  const { port } = server.address()
  const origin = `http://127.0.0.1:${port}`
  return {
    origin,
    port,
    server,
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve())
        // Sockets kept alive by Chromium would otherwise hold close() open.
        server.closeAllConnections?.()
      })
  }
}

const invokedDirectly =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href

if (invokedDirectly) {
  const portArg = process.argv.find((arg) => arg.startsWith('--port='))
  const portIndex = process.argv.indexOf('--port')
  const port = Number(
    portArg ? portArg.slice('--port='.length) : portIndex >= 0 ? process.argv[portIndex + 1] : 0
  )
  const fixture = await startFixtureServer({ port: Number.isFinite(port) ? port : 0 })
  process.stdout.write(`fixtures listening on ${fixture.origin}\n`)
  const stop = () => {
    void fixture.close().then(() => process.exit(0))
  }
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
}
