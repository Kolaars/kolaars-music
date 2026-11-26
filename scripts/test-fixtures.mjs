#!/usr/bin/env node
/**
 * Checks the deterministic archive fixture server.
 *
 * The smoke tests trust this server for every search, metadata, audio and
 * cover request. If a route drifts from the shapes the archive provider
 * expects, the smoke run would fail later and less clearly, so the contract is
 * tested here on its own: JSON shapes, paging, WAV/PNG bytes, `Range` responses
 * and the opt-in failure modes.
 *
 * Usage: npm run test:fixtures
 */

import { FIXTURE_ITEMS, FIXTURE_SECONDS, parseRange, startFixtureServer } from './fixtures/server.mjs'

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

const fixture = await startFixtureServer()
const base = fixture.origin

const json = async (path, options) => {
  const response = await fetch(`${base}${path}`, options)
  const body = await response.json()
  return { response, body }
}

try {
  group('health and search')

  const health = await json('/__fixtures/health')
  check(health.response.ok, 'health answers')
  check(health.body?.ok === true, 'health reports ok')
  check(health.body?.items === FIXTURE_ITEMS.length, `health lists ${FIXTURE_ITEMS.length} items`)

  const search = await json('/advancedsearch.php?q=jazz&rows=4&page=1')
  check(search.response.ok, 'search answers')
  check(search.body?.response?.numFound === FIXTURE_ITEMS.length, 'search reports the fixture total')
  check(search.body?.response?.docs?.length === 4, 'search honours rows=4')
  check(search.body?.response?.docs?.[0]?.identifier, 'search docs carry an identifier')
  check(
    search.response.headers.get('access-control-allow-origin') === '*',
    'search allows the renderer origin'
  )

  const firstPage = search.body.response.docs.map((doc) => doc.identifier)
  const second = await json('/advancedsearch.php?q=jazz&rows=4&page=2')
  const secondPage = second.body.response.docs.map((doc) => doc.identifier)
  check(second.body.response.start === 4, 'the second page starts at row 4')
  check(
    firstPage.every((id) => !secondPage.includes(id)),
    'pages do not repeat the same items'
  )

  const empty = await json('/advancedsearch.php?q=')
  check(empty.body?.response?.numFound === 0, 'an empty query returns nothing')

  const noResults = await json('/advancedsearch.php?q=no-results')
  check(noResults.body?.response?.numFound === 0, 'a no-results query returns nothing')

  group('metadata')

  const known = await json(`/metadata/${encodeURIComponent(FIXTURE_ITEMS[0].identifier)}`)
  const meta = known.body
  check(known.response.ok, 'metadata answers')
  check(meta?.metadata?.identifier === FIXTURE_ITEMS[0].identifier, 'metadata carries the identifier')
  check(Array.isArray(meta?.files) && meta.files.length === 1, 'metadata has one audio file')
  check(meta?.files?.[0]?.format === 'WAVE', 'the audio file is a WAV')
  check(Number(meta?.files?.[0]?.length) === FIXTURE_SECONDS, 'the audio length matches the fixture')
  check(meta?.metadata?.creator?.length > 0, 'metadata has a creator')
  check(
    String(meta?.metadata?.licenseurl ?? '').includes('publicdomain'),
    'metadata carries a public-domain licence'
  )

  const synthesized = await json('/metadata/some-unknown-item')
  check(synthesized.response.ok, 'unknown items get synthesized metadata')
  check(
    synthesized.body?.files?.[0]?.name === 'some-unknown-item.wav',
    'synthesized metadata names its file after the item'
  )

  group('audio and ranges')

  const audioPath = `/download/${encodeURIComponent(FIXTURE_ITEMS[0].identifier)}/${encodeURIComponent(
    `${FIXTURE_ITEMS[0].title}.wav`
  )}`
  const full = await fetch(`${base}${audioPath}`)
  const fullBytes = Buffer.from(await full.arrayBuffer())
  check(full.status === 200, 'audio answers with 200')
  check(full.headers.get('content-type') === 'audio/wav', 'audio is served as audio/wav')
  check(full.headers.get('accept-ranges') === 'bytes', 'audio advertises byte ranges')
  check(fullBytes.subarray(0, 4).toString() === 'RIFF', 'audio starts with RIFF')
  check(fullBytes.subarray(8, 12).toString() === 'WAVE', 'audio is a WAVE file')
  check(
    Number(full.headers.get('content-length')) === fullBytes.length,
    'content-length matches the body'
  )

  const partial = await fetch(`${base}${audioPath}`, { headers: { Range: 'bytes=0-99' } })
  const partialBytes = Buffer.from(await partial.arrayBuffer())
  check(partial.status === 206, 'a byte range answers with 206')
  check(partialBytes.length === 100, 'a byte range returns exactly the asked bytes')
  check(
    partial.headers.get('content-range') === `bytes 0-99/${fullBytes.length}`,
    'content-range names the full size'
  )
  check(partialBytes.equals(fullBytes.subarray(0, 100)), 'range bytes match the full file')

  const suffix = await fetch(`${base}${audioPath}`, { headers: { Range: 'bytes=-64' } })
  const suffixBytes = Buffer.from(await suffix.arrayBuffer())
  check(suffix.status === 206, 'a suffix range answers with 206')
  check(suffixBytes.length === 64, 'a suffix range returns the tail')
  check(suffixBytes.equals(fullBytes.subarray(-64)), 'suffix bytes match the tail')

  const beyond = await fetch(`${base}${audioPath}`, { headers: { Range: 'bytes=999999-' } })
  check(beyond.status === 416, 'an unsatisfiable range answers with 416')
  check(
    beyond.headers.get('content-range') === `bytes */${fullBytes.length}`,
    '416 names the full size'
  )

  check(parseRange('bytes=10-19', 100)?.start === 10, 'the range parser accepts closed ranges')
  check(parseRange('bytes=-5', 100)?.start === 95, 'the range parser accepts suffixes')
  check(parseRange('bytes=100-', 100) === null, 'the range parser rejects the end')

  group('covers')

  const cover = await fetch(`${base}/services/img/${encodeURIComponent(FIXTURE_ITEMS[0].identifier)}`)
  const coverBytes = Buffer.from(await cover.arrayBuffer())
  check(cover.status === 200, 'cover answers with 200')
  check(cover.headers.get('content-type') === 'image/png', 'cover is served as image/png')
  check(
    coverBytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    'cover starts with the PNG signature'
  )
  check(cover.headers.get('access-control-allow-origin') === '*', 'cover allows the renderer origin')

  const fallbackCover = await fetch(`${base}/services/img/unknown-item`)
  check(fallbackCover.status === 200, 'unknown items still get a cover')

  group('failure modes')

  const rateLimited = await json('/advancedsearch.php?q=jazz&__fail=429')
  check(rateLimited.response.status === 429, '?__fail=429 answers with 429')

  const serverError = await json('/advancedsearch.php?q=jazz&__fail=500')
  check(serverError.response.status === 500, '?__fail=500 answers with 500')

  const badJson = await fetch(`${base}/advancedsearch.php?q=jazz&__fail=bad-json`)
  const badText = await badJson.text()
  check(badJson.status === 200, '?__fail=bad-json keeps status 200')
  check(
    String(badJson.headers.get('content-type')).startsWith('text/html'),
    '?__fail=bad-json sends HTML instead of JSON'
  )
  check(badText.includes('not json'), '?__fail=bad-json body is not JSON')

  const started = Date.now()
  await fetch(`${base}/__fixtures/health?__delay=150`)
  const elapsed = Date.now() - started
  check(elapsed >= 120, '?__delay waits before answering', `${elapsed} ms`)

  const unknownRoute = await fetch(`${base}/not-a-route`)
  check(unknownRoute.status === 404, 'unknown routes answer with 404')

  const options = await fetch(`${base}/advancedsearch.php`, { method: 'OPTIONS' })
  check(options.status === 204, 'CORS preflight answers with 204')
  check(
    String(options.headers.get('access-control-allow-headers')).includes('Range'),
    'CORS preflight allows Range'
  )
} finally {
  await fixture.close()
}

console.log(
  `\n${failed === 0 ? 'fixture server checks passed' : `${failed} fixture server check(s) failed`}` +
    ` (${passed} passed)`
)
process.exit(failed === 0 ? 0 : 1)
