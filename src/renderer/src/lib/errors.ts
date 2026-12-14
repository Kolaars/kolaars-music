/**
 * Forwards uncaught renderer failures to the local diagnostics log.
 *
 * The renderer cannot write files (sandboxed, no Node), so the events are sent
 * through the preload bridge. Reporting is best-effort: if the main process is
 * already gone, the failure stays in the developer console and nothing loops.
 */

import { api } from './api'

let installed = false

function describe(reason: unknown): string {
  if (reason instanceof Error) return reason.message || reason.name
  if (typeof reason === 'string') return reason
  try {
    return JSON.stringify(reason)
  } catch {
    return String(reason)
  }
}

export function installErrorReporting(): void {
  if (installed) return
  installed = true
  if (!window.kolaars?.logs) return

  const report = (payload: {
    message: string
    stack?: string | null
    source?: string | null
    line?: number | null
    column?: number | null
  }): void => {
    void api.logs.report({ scope: 'renderer', ...payload }).catch(() => undefined)
  }

  window.addEventListener('error', (event) => {
    if (!(event instanceof ErrorEvent) || !event.message) return
    report({
      message: event.message,
      stack: event.error instanceof Error ? (event.error.stack ?? null) : null,
      source: event.filename || null,
      line: event.lineno || null,
      column: event.colno || null
    })
  })

  window.addEventListener('unhandledrejection', (event) => {
    report({
      message: describe(event.reason),
      stack: event.reason instanceof Error ? (event.reason.stack ?? null) : null
    })
  })
}
