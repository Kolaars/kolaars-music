/**
 * Local diagnostics log.
 *
 * Kolaars has no telemetry and no server of its own, so a crash report is
 * whatever the user chooses to attach to an issue. That file is written here:
 * a small, rotated text log under the active profile's `logs/` directory. It is
 * never uploaded, and clearing it is a single button in Settings.
 *
 * The store deliberately has no Electron dependency. Its rotation, pruning and
 * formatting rules are checked by `scripts/test-logs.mjs` on their own.
 */

import { appendFileSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs'
import path from 'node:path'

export type LogLevel = 'info' | 'warn' | 'error'

export interface LogStoreOptions {
  dir: string
  /** Rotate before the current file grows past this many bytes. */
  maxBytes?: number
  /** Total number of files kept, including the current one. */
  maxFiles?: number
  /** Injectable clock for deterministic checks. */
  now?: () => Date
}

export interface LogFileInfo {
  name: string
  size: number
  modifiedAt: number
}

export interface LogSnapshot {
  dir: string
  file: string
  files: LogFileInfo[]
  totalBytes: number
  maxBytes: number
  maxFiles: number
}

const CURRENT = 'kolaars.log'
const ARCHIVED = /^kolaars\.(\d+)\.log$/
const DEFAULT_MAX_BYTES = 1_000_000
const DEFAULT_MAX_FILES = 5
const MAX_SCOPE = 80
const MAX_MESSAGE = 8_000
const MAX_DETAIL = 16_000

/**
 * Makes one line safe to append: no control characters, a bounded length, and
 * a visible marker when something was cut. A stack trace is passed as detail
 * and keeps its newlines.
 */
function clean(value: unknown, limit: number): string {
  const text = String(value ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\u0000/g, '')
    .trim()
  if (text.length <= limit) return text
  return `${text.slice(0, limit)}… (truncated)`
}

export class LogStore {
  readonly dir: string
  readonly maxBytes: number
  readonly maxFiles: number
  private readonly now: () => Date

  constructor(options: LogStoreOptions) {
    this.dir = path.resolve(options.dir)
    this.maxBytes = Math.max(1_000, Math.floor(options.maxBytes ?? DEFAULT_MAX_BYTES))
    this.maxFiles = Math.max(1, Math.floor(options.maxFiles ?? DEFAULT_MAX_FILES))
    this.now = options.now ?? (() => new Date())
  }

  get file(): string {
    return path.join(this.dir, CURRENT)
  }

  /** Appends one record; rotation happens before the write, never mid-line. */
  write(level: LogLevel, scope: string, message: string, detail?: string): void {
    const stamp = this.now().toISOString()
    let block = `[${stamp}] [${level}] ${clean(scope, MAX_SCOPE)}: ${clean(message, MAX_MESSAGE)}`
    if (detail) {
      const lines = clean(detail, MAX_DETAIL).split('\n')
      block += `\n${lines.map((line) => `  ${line}`).join('\n')}`
    }
    block += '\n'

    this.ensureDir()
    const size = this.sizeOf(this.file)
    if (size > 0 && size + Buffer.byteLength(block, 'utf8') > this.maxBytes) {
      this.rotate()
    }
    appendFileSync(this.file, block, 'utf8')
  }

  /** Files currently on disk, newest first. Creates the directory on demand. */
  list(): LogFileInfo[] {
    let names: string[]
    try {
      names = readdirSync(this.dir)
    } catch {
      return []
    }

    const files: LogFileInfo[] = []
    for (const name of names) {
      if (name !== CURRENT && !ARCHIVED.test(name)) continue
      const file = path.join(this.dir, name)
      try {
        const stat = statSync(file)
        if (!stat.isFile()) continue
        files.push({ name, size: stat.size, modifiedAt: stat.mtimeMs })
      } catch {
        /* a rotation may have removed the file between readdir and stat */
      }
    }
    return files.sort((a, b) => b.modifiedAt - a.modifiedAt)
  }

  snapshot(): LogSnapshot {
    this.ensureDir()
    const files = this.list()
    return {
      dir: this.dir,
      file: this.file,
      files,
      totalBytes: files.reduce((sum, entry) => sum + entry.size, 0),
      maxBytes: this.maxBytes,
      maxFiles: this.maxFiles
    }
  }

  /** Deletes this store's log files and leaves unrelated files untouched. */
  clear(): void {
    for (const entry of this.list()) {
      this.remove(path.join(this.dir, entry.name))
    }
  }

  private ensureDir(): void {
    mkdirSync(this.dir, { recursive: true })
  }

  private sizeOf(file: string): number {
    try {
      return statSync(file).size
    } catch {
      return 0
    }
  }

  private remove(file: string): void {
    try {
      rmSync(file, { force: true })
    } catch {
      /* best effort: the log must never break the app */
    }
  }

  private rotate(): void {
    if (this.maxFiles <= 1) {
      this.remove(this.file)
      return
    }

    this.remove(path.join(this.dir, `kolaars.${this.maxFiles - 1}.log`))
    for (let index = this.maxFiles - 2; index >= 1; index--) {
      try {
        renameSync(
          path.join(this.dir, `kolaars.${index}.log`),
          path.join(this.dir, `kolaars.${index + 1}.log`)
        )
      } catch {
        /* the slot may not exist yet */
      }
    }
    try {
      renameSync(this.file, path.join(this.dir, 'kolaars.1.log'))
    } catch {
      /* if this fails the next append simply keeps the current file */
    }
  }
}
