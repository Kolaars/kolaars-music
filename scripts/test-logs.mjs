#!/usr/bin/env node
/**
 * Unit checks for the local diagnostics log.
 *
 * The log must survive a crash long enough for the user to attach it to an
 * issue, and it must never grow without bound. Both are file-system rules that
 * a code review cannot prove, so `src/main/logStore.ts` is compiled on its own
 * and exercised against a temporary directory.
 *
 * Usage: npm run test:logs
 */
import { spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const source = path.join(root, 'src', 'main', 'logStore.ts')

const tsc = path.join(root, 'node_modules', 'typescript', 'bin', 'tsc')
if (!existsSync(tsc)) {
  console.error('typescript is not installed — run `npm install` first')
  process.exit(1)
}

const outDir = mkdtempSync(path.join(os.tmpdir(), 'kolaars-logs-'))
const compiled = spawnSync(
  process.execPath,
  [
    tsc,
    source,
    '--outDir',
    outDir,
    '--module',
    'esnext',
    '--target',
    'es2022',
    '--moduleResolution',
    'bundler',
    '--skipLibCheck',
    '--strict'
  ],
  { cwd: root, encoding: 'utf8' }
)

if (compiled.status !== 0) {
  console.error(compiled.stdout ?? '')
  console.error(compiled.stderr ?? '')
  rmSync(outDir, { recursive: true, force: true })
  process.exit(1)
}

const { LogStore } = await import(pathToFileURL(path.join(outDir, 'logStore.js')).href)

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

const work = mkdtempSync(path.join(os.tmpdir(), 'kolaars-logtest-'))
const read = (file) => {
  try {
    return readFileSync(file, 'utf8')
  } catch {
    return ''
  }
}

try {
  group('first write')

  const fixed = new Date('2026-11-26T12:34:56.000Z')
  const logs = path.join(work, 'logs')
  const store = new LogStore({ dir: logs, now: () => fixed })

  check(!existsSync(logs), 'the directory is created lazily')
  const empty = store.snapshot()
  check(existsSync(logs), 'a snapshot creates the directory')
  check(empty.totalBytes === 0 && empty.files.length === 0, 'a fresh log is empty')
  check(empty.file === path.join(logs, 'kolaars.log'), 'the current file is kolaars.log')
  check(empty.maxBytes === 1_000_000, 'the default rotation size is 1 MB')
  check(empty.maxFiles === 5, 'five files are kept by default')

  store.write('error', 'renderer', 'something broke', 'Error: boom\n  at app.js:1:1')
  const text = read(store.file)
  check(text.includes('[2026-11-26T12:34:56.000Z]'), 'records carry an ISO timestamp')
  check(text.includes('[error] renderer: something broke'), 'records carry level, scope and message')
  check(text.includes('  Error: boom'), 'stack detail is indented')
  check(text.endsWith('\n'), 'records end with a newline')

  group('sanitising')

  store.write('info', 'ipc\u0000', 'line\u0000one')
  const sanitised = read(store.file)
  check(!sanitised.includes('\u0000'), 'NUL characters never reach the file')
  check(sanitised.includes('lineone'), 'the readable part of the message survives')

  store.write('warn', 'long', 'x'.repeat(9_000))
  const truncated = read(store.file)
  check(truncated.includes('… (truncated)'), 'very long messages are truncated')
  check(!truncated.includes('x'.repeat(9_000)), 'the full 9 000-character message is not written')

  group('rotation')

  const rotating = new LogStore({
    dir: path.join(work, 'rotating'),
    maxBytes: 600,
    maxFiles: 3,
    now: () => fixed
  })
  for (let index = 0; index < 30; index++) {
    rotating.write('error', 'rotate', `message ${index} ${'y'.repeat(40)}`)
  }
  const snapshot = rotating.snapshot()
  const files = readdirSync(rotating.dir)
  check(snapshot.files.length > 1, 'the file rotates once it is full', `${snapshot.files.length} files`)
  check(snapshot.files.length <= 3, 'rotation never exceeds maxFiles', `${snapshot.files.length} files`)
  check(files.includes('kolaars.log') && files.includes('kolaars.1.log'), 'the current and first archive exist')
  check(!files.includes('kolaars.3.log'), 'no file beyond maxFiles - 1 survives')
  check(
    snapshot.totalBytes === snapshot.files.reduce((sum, entry) => sum + entry.size, 0),
    'the snapshot total matches the listed files'
  )
  check(read(rotating.file).includes('message 29'), 'the newest message is in the current file')
  check(!read(rotating.file).includes('message 0 '), 'the oldest message was rotated away')

  group('clear')

  const mixed = new LogStore({ dir: path.join(work, 'mixed'), now: () => fixed })
  mixed.write('info', 'app', 'hello')
  writeFileSync(path.join(mixed.dir, 'notes.txt'), 'keep me', 'utf8')
  mixed.clear()
  const left = readdirSync(mixed.dir)
  check(!left.some((name) => name.startsWith('kolaars')), 'clear removes log files')
  check(left.includes('notes.txt'), 'clear leaves unrelated files alone')
  check(mixed.snapshot().files.length === 0, 'the snapshot is empty after clearing')

  group('single-file mode')

  const single = new LogStore({
    dir: path.join(work, 'single'),
    maxBytes: 1_000,
    maxFiles: 1,
    now: () => fixed
  })
  for (let index = 0; index < 40; index++) {
    single.write('error', 'single', `entry ${index} ${'z'.repeat(50)}`)
  }
  const singleFiles = readdirSync(single.dir)
  check(singleFiles.length === 1 && singleFiles[0] === 'kolaars.log', 'maxFiles=1 keeps only the current file')
  check(read(single.file).includes('entry 39'), 'the current file keeps the newest entries')
} finally {
  rmSync(outDir, { recursive: true, force: true })
  rmSync(work, { recursive: true, force: true })
}

console.log(
  failed === 0
    ? `\nall ${passed} log checks passed`
    : `\n${failed} failed, ${passed} passed`
)
process.exit(failed === 0 ? 0 : 1)
