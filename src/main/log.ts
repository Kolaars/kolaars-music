/**
 * Diagnostics wiring for the Electron main process.
 *
 * Keeps the last uncaught exceptions, unhandled rejections, renderer crashes
 * and IPC failures in a local file under the active profile. Nothing is sent
 * anywhere; Settings only reveals the folder or deletes the files. The file is
 * meant to be attached to a GitHub issue by the user.
 */

import { app, shell } from 'electron'
import path from 'node:path'
import type { LogSnapshot, RendererLogReport } from '@shared/api'
import { userDataDir } from './db'
import { LogStore, type LogLevel } from './logStore'

let store: LogStore | null = null
let installed = false

function currentStore(): LogStore {
  const dir = path.join(userDataDir(), 'logs')
  if (!store || store.dir !== path.resolve(dir)) store = new LogStore({ dir })
  return store
}

/** Appends a record; logging must never be able to break the app itself. */
export function appendLog(
  level: LogLevel,
  scope: string,
  message: string,
  detail?: string
): void {
  try {
    currentStore().write(level, scope, message, detail)
  } catch {
    /* a full disk or a read-only profile cannot take the player down */
  }
}

function describe(error: unknown): { message: string; detail?: string } {
  if (error instanceof Error) {
    return {
      message: error.message || error.name,
      ...(error.stack ? { detail: error.stack } : {})
    }
  }
  if (typeof error === 'string') return { message: error }
  try {
    return { message: JSON.stringify(error) }
  } catch {
    return { message: String(error) }
  }
}

export function logError(scope: string, error: unknown, context?: string): void {
  const { message, detail } = describe(error)
  appendLog('error', scope, context ? `${context}: ${message}` : message, detail)
}

/**
 * Registers crash hooks and writes one startup line. Call after `loadDb`, so
 * the log lands in the profile that is actually active.
 */
export function installDiagnostics(): void {
  if (installed) return
  installed = true

  appendLog(
    'info',
    'app',
    `${app.getName()} ${app.getVersion()} started`,
    `platform=${process.platform} arch=${process.arch} electron=${process.versions.electron} chrome=${process.versions.chrome}`
  )

  // `uncaughtExceptionMonitor` observes the error without changing Node's
  // default behaviour, so this leaves crash semantics untouched.
  process.on('uncaughtExceptionMonitor', (error, origin) => {
    logError('main', error, `uncaught exception (${origin})`)
  })
  process.on('unhandledRejection', (reason) => {
    logError('main', reason, 'unhandled rejection')
  })

  app.on('render-process-gone', (_event, _contents, details) => {
    appendLog(
      'error',
      'renderer',
      `process gone: ${details.reason}`,
      `exitCode=${details.exitCode}`
    )
  })
  app.on('child-process-gone', (_event, details) => {
    appendLog(
      'error',
      'chromium',
      `${details.type} process gone: ${details.reason}`,
      `exitCode=${details.exitCode}`
    )
  })
}

export function logSnapshot(): LogSnapshot {
  return currentStore().snapshot()
}

export async function openLogs(): Promise<boolean> {
  const dir = currentStore().snapshot().dir
  return (await shell.openPath(dir)) === ''
}

export function clearLogs(): LogSnapshot {
  const current = currentStore()
  current.clear()
  return current.snapshot()
}

/**
 * Accepts an uncaught renderer error. The payload is validated and bounded
 * here because it crosses the process boundary, even though the preload bridge
 * is the only caller today.
 */
export function reportRendererError(report: RendererLogReport): boolean {
  if (!report || typeof report !== 'object') return false
  const message = String(report.message ?? '').trim()
  if (!message) return false

  const scope = String(report.scope ?? 'renderer').trim() || 'renderer'
  const location = [report.source, report.line, report.column]
    .filter((part) => part !== null && part !== undefined && part !== '')
    .join(':')
  const detail = [report.stack, location ? `at ${location}` : '']
    .filter((part): part is string => Boolean(part))
    .join('\n')

  appendLog('error', scope, message, detail || undefined)
  return true
}
