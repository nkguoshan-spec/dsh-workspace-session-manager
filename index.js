/**
 * Host half of the workspace session manager.
 *
 * The destructive operation lives in one service and is reached through one
 * authenticated, same-origin exact Fetch route. The Client half renders the
 * selection UI; no deletion logic lives in the browser.
 */

import { WorkspaceSessionManager } from './lib/session-manager.js'

export const name = 'workspace-session-manager'
export const inject = [
  'connection',
  'sessionPersistence',
  'sessionQuery',
  'sessionController',
  'sessions',
  'agents',
  'workspaceRegistry',
]

const ROUTE = '/api/workspace-session-manager'

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 */
export function apply(ctx) {
  const manager = new WorkspaceSessionManager(ctx)

  ctx.inject(['connection'], (scope) => {
    scope.connection.fetch.register({
      path: ROUTE,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: (request) => manager.handle(request),
    })
  })

  ctx.logger?.info?.('workspace session manager: ready at %s', ROUTE)
}
