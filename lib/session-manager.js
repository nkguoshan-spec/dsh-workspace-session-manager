/**
 * Workspace session inspection and permanent deletion.
 *
 * The installed session backends expose no deletion API. This manager therefore
 * performs the same kind of cleanup an operator would have to do by hand, with
 * strict eligibility checks and conservative artifact ownership:
 *   - only idle, cold, top-level workspace sessions can be selected;
 *   - hidden side conversations and subagents are removed with their owner;
 *   - content-addressed attachments are removed only when no surviving session
 *     references them;
 *   - declared workspace deliverables are removed only on explicit request,
 *     and only when inside a workspace and not declared by a surviving session;
 *   - nothing outside a session directory, the attachment store, the spill
 *     store, or the declared deliverable paths is ever removed.
 */

import fs from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'

import {
  buildChildrenIndex,
  collectAttachmentRefs,
  collectPresentedPaths,
  descendantIds,
  isWithin,
  pathKey,
} from './references.js'

export const MAX_SELECTED_SESSIONS = 200
const SESSION_LOG_FILE = /^session(?:\.v\d+)?\.jsonl(?:\.zstd)?$/
const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
}

export class AdminError extends Error {
  /**
   * @param {string} code
   * @param {string} message
   * @param {number} status
   * @param {Record<string, unknown>} [details]
   */
  constructor(code, message, status = 400, details) {
    super(message)
    this.name = 'AdminError'
    this.code = code
    this.status = status
    this.details = details
  }
}

function response(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS })
}

function messageOf(error) {
  return error instanceof Error ? error.message : String(error)
}

function normalizeCurrentSessionId(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 512 && !value.includes('\0')
    ? value
    : undefined
}

function emptyRemoved() {
  return {
    sessionDirectories: 0,
    logBytes: 0,
    projectionRecords: 0,
    attachments: 0,
    attachmentBytes: 0,
    spillDirectories: 0,
    spillFiles: 0,
    spillBytes: 0,
    deliverables: 0,
    deliverableBytes: 0,
    workspaceLinks: 0,
    archiveMarks: 0,
    pinMarks: 0,
  }
}

async function mapLimit(items, limit, operation) {
  const results = new Array(items.length)
  let next = 0
  const worker = async () => {
    for (;;) {
      const index = next++
      if (index >= items.length) return
      results[index] = await operation(items[index], index)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()))
  return results
}

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 */
export class WorkspaceSessionManager {
  constructor(ctx) {
    this.ctx = ctx
    this.queue = Promise.resolve()
  }

  /**
   * Resolve a Workspace's main directory across the two registry shapes this
   * plugin has shipped against. DSH 0.3 exposed `path`; DSH 0.4 keeps the
   * directory in the Workspace's default environment instead.
   * @param {Record<string, any>} workspace
   * @returns {string | undefined}
   */
  workspacePath(workspace) {
    if (typeof workspace.path === 'string' && workspace.path.length > 0) return workspace.path
    const environments = this.ctx.workspaceRegistry?.environments
    if (typeof workspace.defaultEnvironmentId !== 'string' || typeof environments?.mainDirectory !== 'function') {
      return undefined
    }
    try {
      const directory = environments.mainDirectory(workspace.defaultEnvironmentId)
      return typeof directory === 'string' && directory.length > 0 ? directory : undefined
    } catch {
      return undefined
    }
  }

  /**
   * Serialize destructive work (and its read-only previews) inside this plugin.
   * @template T
   * @param {() => Promise<T>} operation
   * @returns {Promise<T>}
   */
  exclusive(operation) {
    const run = this.queue.then(operation, operation)
    this.queue = run.then(() => undefined, () => undefined)
    return run
  }

  /**
   * One same-origin, owner-authenticated JSON endpoint for the whole plugin.
   * @param {Request} request
   * @returns {Promise<Response>}
   */
  async handle(request) {
    let input
    try {
      input = await request.json()
    } catch {
      return response({ ok: false, error: { code: 'bad-json', message: 'Request body must be JSON.' } }, 400)
    }
    if (input === null || typeof input !== 'object' || Array.isArray(input)) {
      return response({ ok: false, error: { code: 'bad-request', message: 'Request body must be an object.' } }, 400)
    }
    try {
      if (input.action === 'list') {
        const data = await this.list(request.signal, normalizeCurrentSessionId(input.currentSessionId))
        return response({ ok: true, data })
      }
      if (input.action === 'preview') {
        const currentSessionId = normalizeCurrentSessionId(input.currentSessionId)
        const data = await this.exclusive(async () => (await this.computePlan(input.sessionIds, { currentSessionId })).plan)
        return response({ ok: true, data })
      }
      if (input.action === 'delete') {
        const report = await this.exclusive(() => this.deleteSessions(input.sessionIds, {
          deleteDeliverables: input.deleteDeliverables === true,
          currentSessionId: normalizeCurrentSessionId(input.currentSessionId),
        }))
        return report.complete
          ? response({ ok: true, data: report })
          : response({
              ok: false,
              data: report,
              error: {
                code: 'partial-failure',
                message: 'Some sessions or their artifacts could not be removed. Review the report.',
              },
            })
      }
      if (input.action === 'archive') {
        const report = await this.exclusive(() => this.archiveSessions(input.sessionIds, {
          currentSessionId: normalizeCurrentSessionId(input.currentSessionId),
        }))
        return report.complete
          ? response({ ok: true, data: report })
          : response({
              ok: false,
              data: report,
              error: {
                code: 'archive-incomplete',
                message: 'Some selected sessions could not be archived. Review the report.',
              },
            })
      }
      return response({ ok: false, error: { code: 'bad-action', message: 'Unknown action.' } }, 400)
    } catch (error) {
      if (error instanceof AdminError) {
        return response({
          ok: false,
          error: { code: error.code, message: error.message, ...(error.details ?? {}) },
        }, error.status)
      }
      this.ctx.logger?.warn?.('workspace session manager: request failed: %s', messageOf(error))
      return response({ ok: false, error: { code: 'internal', message: messageOf(error) } }, 500)
    }
  }

  /** @returns {boolean} */
  isLive(sessionId) {
    return this.ctx.sessions.get(sessionId) !== undefined || this.ctx.agents.get(sessionId) !== undefined
  }

  /**
   * Read the current header and summary catalogs without resuming anything.
   * @param {AbortSignal | undefined} signal
   */
  async readSnapshot(signal) {
    const persisted = await this.ctx.sessionPersistence.list(signal === undefined ? undefined : { signal })
    // The Host API returns `{ items }`; accepting a bare array keeps the
    // service easy to unit-test without reproducing the wire envelope.
    const listed = await this.ctx.sessionController.list({}, signal ?? new AbortController().signal)
    const summaries = Array.isArray(listed) ? listed : listed.items
    const byPersistedId = new Map(persisted.map(record => [record.header.id, record]))
    const headers = new Map(persisted.map(record => [record.header.id, record.header]))
    for (const live of this.ctx.sessions.list()) {
      headers.set(live.id, live.header)
      if (!byPersistedId.has(live.id)) byPersistedId.set(live.id, { header: live.header })
    }
    const children = buildChildrenIndex(headers.values())
    return {
      persisted,
      byPersistedId,
      headers,
      children,
      summaries,
      workspaces: this.ctx.workspaceRegistry.list().map(workspace => (
        typeof workspace.path === 'string'
          ? workspace
          // Keep the registry object's prototype: Workspace members and
          // detachSession are getters/methods there, not own enumerable data.
          : Object.assign(Object.create(workspace), { path: this.workspacePath(workspace) })
      )),
      archived: new Set(this.ctx.workspaceRegistry.archivedSessionIds ?? []),
      pinned: new Set(this.ctx.workspaceRegistry.pinnedSessionIds ?? []),
    }
  }

  /**
   * Build sidebar-like rows, plus workspace groups and ownership hints.
   * @param {Awaited<ReturnType<WorkspaceSessionManager['readSnapshot']>>} snapshot
   * @param {{ currentSessionId?: string }} [options]
   */
  buildOverview(snapshot, options = {}) {
    const descendants = new Map()
    const rowsById = new Map()
    const currentSessionId = options.currentSessionId

    for (const summary of snapshot.summaries) {
      if (typeof summary.cwd !== 'string') continue
      if (summary.origin === 'subagent' || summary.origin === 'side') continue
      const id = summary.sessionId
      const desc = descendants.get(id) ?? descendantIds(id, snapshot.children)
      descendants.set(id, desc)
      const live = this.isLive(id)
      const running = summary.running === true || this.ctx.agents.get(id)?.status === 'running'
      let descendantRunning = false
      for (const childId of desc) {
        if (this.ctx.agents.get(childId)?.status === 'running') descendantRunning = true
      }
      let blockedReason = null
      if (id === currentSessionId) blockedReason = 'current'
      else if (running) blockedReason = 'running'
      else if (descendantRunning) blockedReason = 'descendant-running'
      const title = typeof summary.projections?.values?.title === 'string'
        ? summary.projections.values.title
        : ''
      rowsById.set(id, {
        sessionId: id,
        title,
        updatedAt: summary.updatedAt,
        blank: summary.blank === true,
        archived: snapshot.archived.has(id),
        pinned: snapshot.pinned.has(id),
        live,
        running,
        descendantRunning,
        blockedReason,
        deletable: blockedReason === null,
        // Archiving may target the current session while it is idle. It still
        // refuses running work because this batch path never stops activity.
        archivable: !snapshot.archived.has(id) && !running && !descendantRunning,
        childSessionCount: desc.length,
      })
    }

    const used = new Set()
    const groups = []
    for (const workspace of snapshot.workspaces) {
      const sessions = []
      for (const id of workspace.sessionIds) {
        const row = rowsById.get(id)
        if (row === undefined || used.has(id)) continue
        used.add(id)
        sessions.push({ ...row, workspaceId: workspace.id, workspaceTitle: workspace.title })
      }
      groups.push({
        workspaceId: workspace.id,
        title: workspace.title,
        path: workspace.path,
        ungrouped: false,
        sessions,
      })
    }
    const ungrouped = [...rowsById.values()]
      .filter(row => !used.has(row.sessionId))
      .sort((left, right) => right.updatedAt - left.updatedAt)
      .map(row => ({ ...row, workspaceId: '__ungrouped__', workspaceTitle: '' }))
    if (ungrouped.length > 0) {
      groups.push({
        workspaceId: '__ungrouped__',
        title: '',
        path: '',
        ungrouped: true,
        sessions: ungrouped,
      })
    }
    return { rowsById, descendants, groups }
  }

  /**
   * @param {AbortSignal | undefined} signal
   * @param {string | undefined} currentSessionId
   */
  async list(signal, currentSessionId) {
    const snapshot = await this.readSnapshot(signal)
    const overview = this.buildOverview(snapshot, { currentSessionId })
    const rows = [...overview.rowsById.values()]
    return {
      generatedAt: Date.now(),
      workspaces: overview.groups,
      totals: {
        sessions: rows.length,
        selectable: rows.filter(row => row.deletable).length,
      },
    }
  }

  /**
   * @param {unknown} value
   * @returns {string[]}
   */
  validateSelection(value) {
    if (!Array.isArray(value) || value.length === 0) {
      throw new AdminError('bad-selection', 'Select at least one session.', 400)
    }
    if (value.length > MAX_SELECTED_SESSIONS) {
      throw new AdminError('too-many-sessions', `Select at most ${MAX_SELECTED_SESSIONS} sessions at once.`, 400)
    }
    const result = []
    const seen = new Set()
    for (const raw of value) {
      if (typeof raw !== 'string' || raw.length === 0 || raw.length > 512 || raw.includes('\0')) {
        throw new AdminError('bad-selection', 'Every selected session must be a valid session id.', 400)
      }
      if (seen.has(raw)) continue
      seen.add(raw)
      result.push(raw)
    }
    return result
  }

  /**
   * @param {string} directory
   */
  async directoryStats(directory) {
    let stats
    try {
      stats = await fs.lstat(directory)
    } catch (error) {
      if (error?.code === 'ENOENT') {
        return { exists: false, safe: true, files: 0, bytes: 0, directories: 0 }
      }
      return { exists: false, safe: false, files: 0, bytes: 0, directories: 0, error: messageOf(error) }
    }
    if (stats.isSymbolicLink() || !stats.isDirectory()) {
      return { exists: true, safe: false, files: 0, bytes: 0, directories: 0 }
    }
    let files = 0
    let bytes = 0
    let directories = 1
    const stack = [directory]
    while (stack.length > 0) {
      const current = stack.pop()
      let entries
      try {
        entries = await fs.readdir(current, { withFileTypes: true })
      } catch (error) {
        return { exists: true, safe: false, files, bytes, directories, error: messageOf(error) }
      }
      for (const entry of entries) {
        const full = path.join(current, entry.name)
        if (entry.isSymbolicLink()) continue
        if (entry.isDirectory()) {
          directories++
          stack.push(full)
        } else if (entry.isFile()) {
          try {
            const file = await fs.lstat(full)
            files++
            bytes += file.size
          } catch (error) {
            if (error?.code !== 'ENOENT') {
              return { exists: true, safe: false, files, bytes, directories, error: messageOf(error) }
            }
          }
        }
      }
    }
    return { exists: true, safe: true, files, bytes, directories }
  }

  /**
   * Compute everything a confirmation dialog needs, without mutating anything.
   * @param {unknown} rawIds
   * @param {{ currentSessionId?: string }} [options]
   */
  async computePlan(rawIds, options = {}) {
    const requestedIds = this.validateSelection(rawIds)
    const snapshot = await this.readSnapshot(undefined)
    const overview = this.buildOverview(snapshot, { currentSessionId: options.currentSessionId })
    const rootRows = []
    const blockers = []
    const targetIds = []
    const targetsByRoot = new Map()
    const rootByTarget = new Map()
    const seenTargets = new Set()

    for (const id of requestedIds) {
      const row = overview.rowsById.get(id)
      if (row === undefined) {
        blockers.push({ sessionId: id, title: '', reason: 'not-found' })
        continue
      }
      rootRows.push(row)
      if (row.blockedReason !== null) {
        blockers.push({ sessionId: id, title: row.title, reason: row.blockedReason })
        continue
      }
      const descendants = overview.descendants.get(id) ?? []
      const owned = [id, ...descendants]
      targetsByRoot.set(id, owned)
      for (const targetId of owned) {
        if (seenTargets.has(targetId)) continue
        seenTargets.add(targetId)
        targetIds.push(targetId)
        rootByTarget.set(targetId, id)
      }
    }

    const publicSessions = rootRows.map(row => ({
      sessionId: row.sessionId,
      title: row.title,
      workspaceId: row.workspaceId,
      workspaceTitle: row.workspaceTitle,
      updatedAt: row.updatedAt,
      archived: row.archived,
    }))
    const basePlan = {
      generatedAt: Date.now(),
      rootCount: requestedIds.length,
      relatedCount: Math.max(0, targetIds.length - rootRows.filter(row => row.blockedReason === null).length),
      rootIds: rootRows.filter(row => row.blockedReason === null).map(row => row.sessionId),
      sessions: publicSessions,
      blockers,
      artifacts: null,
    }
    if (blockers.length > 0) {
      return { plan: basePlan, internal: null }
    }

    const directories = new Map()
    const storageRootKeys = new Set()
    for (const id of targetIds) {
      const record = snapshot.byPersistedId.get(id)
      if (record?.location === undefined || record.location.kind !== 'jsonl') {
        blockers.push({ sessionId: id, title: '', reason: 'storage-unavailable' })
        continue
      }
      const artifactPath = record.location.path
      if (typeof artifactPath !== 'string' || !path.isAbsolute(artifactPath)
        || !SESSION_LOG_FILE.test(path.basename(artifactPath))) {
        blockers.push({ sessionId: id, title: '', reason: 'storage-unavailable' })
        continue
      }
      const directory = path.dirname(path.resolve(artifactPath))
      const sessionRoot = path.dirname(path.dirname(directory))
      if (!isWithin(sessionRoot, directory) || path.dirname(sessionRoot) === sessionRoot) {
        blockers.push({ sessionId: id, title: '', reason: 'unsafe-storage-path' })
        continue
      }
      storageRootKeys.add(pathKey(sessionRoot))
      directories.set(id, { artifactPath: path.resolve(artifactPath), directory, sessionRoot })
    }
    if (blockers.length === 0 && storageRootKeys.size !== 1) {
      blockers.push({ sessionId: targetIds[0] ?? '', title: '', reason: 'unsupported-storage' })
    }
    if (blockers.length > 0) {
      basePlan.blockers = blockers
      return { plan: basePlan, internal: null }
    }

    let logFiles = 0
    let logBytes = 0
    const logBytesByTarget = new Map()
    let existingLogDirectories = 0
    for (const id of targetIds) {
      const info = directories.get(id)
      const stats = await this.directoryStats(info.directory)
      if (!stats.safe) {
        blockers.push({ sessionId: id, title: '', reason: 'unsafe-storage-path' })
        break
      }
      if (stats.exists) {
        existingLogDirectories++
        logFiles += stats.files
        logBytes += stats.bytes
        logBytesByTarget.set(id, stats.bytes)
      }
    }
    if (blockers.length > 0) {
      basePlan.blockers = blockers
      return { plan: basePlan, internal: null }
    }

    const logs = new Map()
    await mapLimit(targetIds, 3, async (id) => {
      try {
        logs.set(id, await this.ctx.sessionQuery.readSession(id))
      } catch (error) {
        blockers.push({ sessionId: id, title: '', reason: 'unreadable-log', message: messageOf(error) })
      }
    })
    if (blockers.length > 0) {
      basePlan.blockers = blockers
      return { plan: basePlan, internal: null }
    }

    const attachmentCandidates = new Map()
    const deliverableCandidates = new Map()
    for (const id of targetIds) {
      const log = logs.get(id)
      const refs = collectAttachmentRefs(log.events)
      for (const entry of refs.values()) {
        const current = attachmentCandidates.get(entry.key)
        if (current === undefined) {
          attachmentCandidates.set(entry.key, {
            ...entry,
            names: new Set(entry.names),
            sessionIds: new Set([id]),
          })
        } else {
          current.sessionIds.add(id)
          for (const name of entry.names) current.names.add(name)
        }
      }
      const presented = collectPresentedPaths(log.events, log.session?.cwd ?? snapshot.headers.get(id)?.cwd)
      for (const entry of presented.values()) {
        let current = deliverableCandidates.get(entry.key)
        if (current === undefined) {
          current = { key: entry.key, path: entry.path, sessionIds: new Set() }
          deliverableCandidates.set(entry.key, current)
        }
        current.sessionIds.add(id)
      }
    }

    const targetSet = new Set(targetIds)
    const otherIds = [...snapshot.headers.keys()].filter(id => !targetSet.has(id))
    const sharedAttachments = new Set()
    const sharedDeliverables = new Set()
    let otherScanFailed = false
    if (attachmentCandidates.size > 0 || deliverableCandidates.size > 0) {
      await mapLimit(otherIds, 4, async (id) => {
        if (otherScanFailed) return
        try {
          const log = await this.ctx.sessionQuery.readSession(id)
          if (attachmentCandidates.size > 0) {
            for (const key of collectAttachmentRefs(log.events).keys()) {
              if (attachmentCandidates.has(key)) sharedAttachments.add(key)
            }
          }
          if (deliverableCandidates.size > 0) {
            for (const key of collectPresentedPaths(log.events, log.session?.cwd ?? snapshot.headers.get(id)?.cwd).keys()) {
              if (deliverableCandidates.has(key)) sharedDeliverables.add(key)
            }
          }
        } catch {
          otherScanFailed = true
        }
      })
    }
    if (otherScanFailed) {
      for (const key of attachmentCandidates.keys()) sharedAttachments.add(key)
      for (const key of deliverableCandidates.keys()) sharedDeliverables.add(key)
    }

    // ---- Attachments -----------------------------------------------------
    const attachmentStore = this.ctx.get('attachments')
    const attachmentRoot = typeof attachmentStore?.root === 'string' && path.isAbsolute(attachmentStore.root)
      ? path.resolve(attachmentStore.root)
      : undefined
    const attachmentReady = []
    let attachmentSharedCount = 0
    let attachmentMissingCount = 0
    let attachmentUnsafeCount = 0
    let attachmentUnavailableCount = 0
    for (const entry of attachmentCandidates.values()) {
      if (sharedAttachments.has(entry.key)) {
        attachmentSharedCount++
        continue
      }
      if (attachmentRoot === undefined) {
        attachmentUnavailableCount++
        continue
      }
      const prefix = entry.digest.slice(0, 2)
      const objectPath = entry.kind === 'image'
        ? path.join(attachmentRoot, 'objects', prefix, entry.digest)
        : path.join(attachmentRoot, 'file-objects', prefix, entry.digest)
      const aliasDir = entry.kind === 'file'
        ? path.join(attachmentRoot, 'files', prefix, entry.digest)
        : undefined
      if (!isWithin(attachmentRoot, objectPath) || (aliasDir !== undefined && !isWithin(attachmentRoot, aliasDir))) {
        attachmentUnsafeCount++
        continue
      }
      try {
        const stat = await fs.lstat(objectPath)
        if (stat.isSymbolicLink() || !stat.isFile()) {
          attachmentUnsafeCount++
          continue
        }
        attachmentReady.push({
          key: entry.key,
          kind: entry.kind,
          objectPath,
          aliasDir,
          bytes: stat.size,
          sessionIds: entry.sessionIds,
        })
      } catch (error) {
        if (error?.code === 'ENOENT') attachmentMissingCount++
        else attachmentUnavailableCount++
      }
    }

    // ---- Session-owned spill files --------------------------------------
    const spillStore = this.ctx.get('spillStore')
    const spillRoot = typeof spillStore?.root === 'string' && path.isAbsolute(spillStore.root)
      ? path.resolve(spillStore.root)
      : undefined
    const spillDirectories = new Map()
    let spillFiles = 0
    let spillBytes = 0
    if (spillRoot !== undefined) {
      for (const id of targetIds) {
        const hash = createHash('sha256').update(id).digest('hex').slice(0, 12)
        const directory = path.join(spillRoot, `session-${hash}`)
        const stats = await this.directoryStats(directory)
        if (!stats.safe) continue
        if (!stats.exists) continue
        spillDirectories.set(id, { directory, files: stats.files, bytes: stats.bytes })
        spillFiles += stats.files
        spillBytes += stats.bytes
      }
    }

    // ---- Explicit workspace deliverables --------------------------------
    const allowedRoots = new Set(
      snapshot.workspaces
        .map(workspace => workspace.path)
        .filter(directory => typeof directory === 'string' && directory.length > 0)
        .map(directory => pathKey(directory)),
    )
    for (const id of targetIds) {
      const cwd = snapshot.headers.get(id)?.cwd
      if (typeof cwd === 'string' && cwd.length > 0) allowedRoots.add(pathKey(cwd))
    }
    const deliverableReady = []
    let deliverableSharedCount = 0
    let deliverableOutsideCount = 0
    let deliverableUnsafeCount = 0
    let deliverableMissingCount = 0
    for (const entry of deliverableCandidates.values()) {
      if (sharedDeliverables.has(entry.key)) {
        deliverableSharedCount++
        continue
      }
      const inside = [...allowedRoots].some(root => isWithin(root, entry.path))
      if (!inside) {
        deliverableOutsideCount++
        continue
      }
      try {
        const stat = await fs.lstat(entry.path)
        if (stat.isSymbolicLink() || !stat.isFile()) {
          deliverableUnsafeCount++
          continue
        }
        deliverableReady.push({
          key: entry.key,
          path: entry.path,
          bytes: stat.size,
          sessionIds: entry.sessionIds,
        })
      } catch (error) {
        if (error?.code === 'ENOENT') deliverableMissingCount++
        else deliverableUnsafeCount++
      }
    }

    const cacheDomain = this.ctx.get('storageDomain')?.get('session_projcache')
    let projectionRecords = 0
    if (cacheDomain !== undefined) {
      const table = cacheDomain.table('sessions')
      for (const id of targetIds) if (table.get(id) !== undefined) projectionRecords++
    }

    const plan = {
      ...basePlan,
      artifacts: {
        logs: {
          directories: existingLogDirectories,
          files: logFiles,
          bytes: logBytes,
        },
        projectionCache: { records: projectionRecords },
        attachments: {
          ready: attachmentReady.length,
          bytes: attachmentReady.reduce((sum, item) => sum + item.bytes, 0),
          shared: attachmentSharedCount,
          missing: attachmentMissingCount,
          unsafe: attachmentUnsafeCount,
          unavailable: attachmentUnavailableCount,
        },
        spill: {
          directories: spillDirectories.size,
          files: spillFiles,
          bytes: spillBytes,
          supported: spillRoot !== undefined,
        },
        deliverables: {
          totalDeclared: deliverableCandidates.size,
          ready: deliverableReady.length,
          bytes: deliverableReady.reduce((sum, item) => sum + item.bytes, 0),
          shared: deliverableSharedCount,
          outsideWorkspace: deliverableOutsideCount,
          unsafe: deliverableUnsafeCount,
          missing: deliverableMissingCount,
          items: deliverableReady
            .map(item => ({ path: item.path, bytes: item.bytes, sessionIds: [...item.sessionIds] }))
            .sort((left, right) => left.path.localeCompare(right.path)),
        },
        unverifiedOtherLogs: otherScanFailed,
      },
    }

    return {
      plan,
      internal: {
        requestedIds,
        rootIds: basePlan.rootIds,
        targetIds,
        targetsByRoot,
        rootByTarget,
        directories,
        logBytesByTarget,
        attachmentReady,
        spillDirectories,
        deliverableReady,
        deliverableCandidates,
      },
    }
  }

  /**
   * Find the exact Cordis effect that owns one live Agent lifecycle.
   *
   * The public `AgentHandle` disposer belongs to the API Session Controller,
   * which keeps resumed Agents alive for the lifetime of its plugin context.
   * To delete an idle, non-current session safely we must release that exact
   * lifecycle before touching the session's storage. The host exposes no
   * public "evict idle Agent" method, so this uses the effect metadata and
   * disposer that the default AgentLoop registers for this exact session id.
   * It is guarded by an idle check and an identity check and never matches a
   * running Agent, a wildcard, or a different session.
   * @param {string} sessionId
   * @returns {(() => unknown) | undefined}
   */
  findAgentLifecycleDisposer(sessionId) {
    const registry = this.ctx.registry
    if (registry === undefined || typeof registry.values !== 'function') return undefined
    const effectSymbol = Symbol.for('cordis.effect')
    const expected = `agentLoop.lifecycle(${sessionId})`
    const matches = []
    for (const runtime of registry.values()) {
      if (runtime === null || typeof runtime !== 'object' || runtime.fibers === undefined) continue
      for (const fiber of runtime.fibers) {
        const disposables = fiber?._disposables
        if (disposables === undefined) continue
        for (const candidate of disposables) {
          if (typeof candidate !== 'function') continue
          const meta = candidate[effectSymbol]
          if (meta?.label === expected) matches.push(candidate)
        }
      }
    }
    return matches.length === 1 ? matches[0] : undefined
  }

  /**
   * Release one idle, in-memory DSH Agent through its exact lifecycle effect.
   * Returns false when the session is already cold. The caller has already
   * checked that this session is not the current view and not running.
   * @param {string} sessionId
   * @returns {Promise<boolean>}
   */
  async evictIdleAgent(sessionId) {
    const agent = this.ctx.agents.get(sessionId)
    if (agent === undefined) {
      if (this.ctx.sessions.get(sessionId) !== undefined) {
        throw new Error('The session is still held in memory without a releasable Agent.')
      }
      return false
    }
    if (agent.status !== 'idle') {
      throw new Error('The session is no longer idle.')
    }
    if (agent.session?.id !== sessionId || agent.id !== sessionId) {
      throw new Error('The live Agent identity does not match the selected session.')
    }
    const dispose = this.findAgentLifecycleDisposer(sessionId)
    if (dispose === undefined) {
      throw new Error('This deployment does not expose a releasable lifecycle for the live Agent.')
    }
    await dispose()
    if (this.ctx.agents.get(sessionId) !== undefined || this.ctx.sessions.get(sessionId) !== undefined) {
      throw new Error('The live Agent did not release its session.')
    }
    return true
  }

  /**
   * Archive selected sessions without deleting any logs or files. Eligibility
   * is rechecked from disk and live Agent state; known blockers reject the
   * whole selection before anything changes. The idle current session may be
   * archived; running work is refused because this path never stops activity.
   * Activity discovered by the
   * workspace registry while archiving is reported per session.
   * @param {unknown} rawIds
   * @param {{ currentSessionId?: string }} [options]
   */
  async archiveSessions(rawIds, options = {}) {
    const requestedIds = this.validateSelection(rawIds)
    const snapshot = await this.readSnapshot()
    const overview = this.buildOverview(snapshot, { currentSessionId: options.currentSessionId })
    const results = []
    let blocked = false
    for (const id of requestedIds) {
      const row = overview.rowsById.get(id)
      if (row === undefined) {
        blocked = true
        results.push({ sessionId: id, title: '', ok: false, reason: 'not-found', error: 'The session no longer exists.' })
      } else if (row.archived) {
        blocked = true
        results.push({ sessionId: id, title: row.title, ok: false, reason: 'archived', error: 'The session is already archived.' })
      } else if (row.archivable !== true) {
        blocked = true
        results.push({
          sessionId: id,
          title: row.title,
          ok: false,
          reason: row.running ? 'running' : 'descendant-running',
          error: 'The session is running or has running work.',
        })
      } else {
        results.push({ sessionId: id, title: row.title, ok: true })
      }
    }
    if (blocked) {
      return { complete: false, requestedCount: requestedIds.length, archivedCount: 0, results }
    }
    let archivedCount = 0
    for (const result of results) {
      try {
        await this.ctx.workspaceRegistry.archiveSession(result.sessionId)
        archivedCount++
      } catch (error) {
        result.ok = false
        result.reason = 'active'
        result.error = messageOf(error)
      }
    }
    return {
      complete: results.every(result => result.ok),
      requestedCount: requestedIds.length,
      archivedCount,
      results,
    }
  }

  /**
   * Permanently delete selected sessions and their session-owned artifacts.
   * @param {unknown} rawIds
   * @param {{ deleteDeliverables?: boolean, currentSessionId?: string }} [options]
   */
  async deleteSessions(rawIds, options = {}) {
    const { plan, internal } = await this.computePlan(rawIds, { currentSessionId: options.currentSessionId })
    if (plan.blockers.length > 0 || internal === null) {
      throw new AdminError(
        'blocked',
        'One or more selected sessions cannot be deleted right now.',
        409,
        { blockers: plan.blockers },
      )
    }

    // The API controller keeps resumed Agents alive beyond their last client
    // reference. Release only idle, non-current Agents, and only after every
    // eligibility check and preview scan has succeeded. A running Agent is
    // never evicted; if it started in the meantime nothing is changed.
    for (const id of internal.targetIds) {
      const agent = this.ctx.agents.get(id)
      if (agent?.status === 'running') {
        throw new AdminError('blocked', 'A selected session started running. Nothing was changed.', 409, {
          blockers: [{ sessionId: id, title: '', reason: 'running' }],
        })
      }
    }
    let evicted = 0
    for (const id of internal.targetIds) {
      try {
        if (await this.evictIdleAgent(id)) evicted++
      } catch (error) {
        throw new AdminError('blocked', 'A selected session could not be released from memory. No files were changed.', 409, {
          blockers: [{ sessionId: id, title: '', reason: 'live', message: messageOf(error) }],
        })
      }
    }
    if (evicted > 0) {
      this.ctx.logger?.info?.('workspace session manager: released %d idle in-memory session(s)', evicted)
    }
    const stillLive = internal.targetIds.filter(id => this.isLive(id))
    if (stillLive.length > 0) {
      throw new AdminError('blocked', 'A selected session became active again. No files were changed.', 409, {
        blockers: stillLive.map(sessionId => ({ sessionId, title: '', reason: 'live' })),
      })
    }

    this.ctx.logger?.info?.(
      'workspace session manager: deleting %d session(s) (%d including related sessions)',
      internal.rootIds.length,
      internal.targetIds.length,
    )

    const removed = emptyRemoved()
    const warnings = []
    const results = []
    const deletedTargetIds = new Set()
    const failedRootIds = new Set()
    const errorWarning = (code, message, details = {}) => {
      warnings.push({ code, message, severity: 'error', ...details })
    }

    // Session logs are the primary record. Descendants go first and the visible
    // root goes last, so a failure never leaves a deleted owner with hidden children.
    for (const rootId of internal.rootIds) {
      const owned = internal.targetsByRoot.get(rootId) ?? [rootId]
      const order = [...owned.slice(1), rootId]
      let ok = true
      let failureMessage = ''
      for (const id of order) {
        if (this.isLive(id)) {
          ok = false
          failureMessage = 'The session became active while it was being deleted.'
          break
        }
        const info = internal.directories.get(id)
        try {
          await fs.rm(info.directory, { recursive: true, force: true })
          deletedTargetIds.add(id)
        } catch (error) {
          ok = false
          failureMessage = messageOf(error)
          errorWarning('session-log-remove-failed', failureMessage, { sessionId: id })
          break
        }
      }
      if (ok) {
        const stats = await Promise.all(owned.map(id => this.directoryStats(internal.directories.get(id).directory)))
        // Directories should now be gone; raw log bytes are reported from the plan.
        if (stats.some(item => item.exists)) {
          ok = false
          failureMessage = 'A session directory still exists after removal.'
          errorWarning('session-log-still-present', failureMessage, { sessionId: rootId })
        }
      }
      if (ok) {
        results.push({ sessionId: rootId, ok: true, relatedCount: Math.max(0, owned.length - 1) })
      } else {
        failedRootIds.add(rootId)
        results.push({ sessionId: rootId, ok: false, error: failureMessage, relatedCount: Math.max(0, owned.length - 1) })
      }
    }

    for (const id of deletedTargetIds) removed.sessionDirectories++

    const remainingTargetIds = new Set()
    for (const id of internal.targetIds) {
      if (failedRootIds.has(internal.rootByTarget.get(id))) remainingTargetIds.add(id)
    }
    const successfulIds = [...deletedTargetIds].filter(id => !remainingTargetIds.has(id))
    for (const id of successfulIds) removed.logBytes += internal.logBytesByTarget.get(id) ?? 0

    // ---- Attachments -----------------------------------------------------
    for (const candidate of internal.attachmentReady) {
      if ([...candidate.sessionIds].some(id => remainingTargetIds.has(id))) continue
      let changed = false
      if (candidate.aliasDir !== undefined) {
        try {
          await fs.rm(candidate.aliasDir, { recursive: true, force: true })
          changed = true
        } catch (error) {
          errorWarning('attachment-remove-failed', messageOf(error), { path: candidate.aliasDir })
        }
      }
      try {
        await fs.unlink(candidate.objectPath)
        changed = true
      } catch (error) {
        if (error?.code !== 'ENOENT') {
          errorWarning('attachment-remove-failed', messageOf(error), { path: candidate.objectPath })
        }
      }
      if (changed) {
        removed.attachments++
        removed.attachmentBytes += candidate.bytes
      }
    }

    // ---- Spill files -----------------------------------------------------
    for (const id of successfulIds) {
      const spill = internal.spillDirectories.get(id)
      if (spill === undefined) continue
      try {
        const current = await fs.lstat(spill.directory)
        if (current.isSymbolicLink() || !current.isDirectory()) continue
        await fs.rm(spill.directory, { recursive: true, force: true })
        removed.spillDirectories++
        removed.spillFiles += spill.files
        removed.spillBytes += spill.bytes
      } catch (error) {
        if (error?.code !== 'ENOENT') errorWarning('spill-remove-failed', messageOf(error), { path: spill.directory })
      }
    }

    // ---- Explicit workspace deliverables ---------------------------------
    if (options.deleteDeliverables === true) {
      for (const item of internal.deliverableReady) {
        if ([...item.sessionIds].some(id => remainingTargetIds.has(id))) continue
        try {
          const current = await fs.lstat(item.path)
          if (current.isSymbolicLink() || !current.isFile()) {
            errorWarning('deliverable-not-regular-file', 'Skipped a path that is no longer a regular file.', { path: item.path })
            continue
          }
          await fs.unlink(item.path)
          removed.deliverables++
          removed.deliverableBytes += item.bytes
        } catch (error) {
          if (error?.code !== 'ENOENT') {
            errorWarning('deliverable-remove-failed', messageOf(error), { path: item.path })
          }
        }
      }
    }

    // ---- Derived projection cache ---------------------------------------
    const cacheDomain = this.ctx.get('storageDomain')?.get('session_projcache')
    if (cacheDomain !== undefined) {
      const table = cacheDomain.table('sessions')
      for (const id of successfulIds) {
        try {
          if (await table.delete(id)) removed.projectionRecords++
        } catch (error) {
          errorWarning('projection-cache-remove-failed', messageOf(error), { sessionId: id })
        }
      }
    }

    // ---- Workspace accounting / archive / pin ----------------------------
    const registry = this.ctx.workspaceRegistry
    for (const workspace of registry.list()) {
      for (const id of successfulIds) {
        if (!workspace.sessionIds.includes(id)) continue
        try {
          await workspace.detachSession(id)
          removed.workspaceLinks++
        } catch (error) {
          errorWarning('workspace-link-remove-failed', messageOf(error), { sessionId: id, workspaceId: workspace.id })
        }
      }
    }
    for (const id of successfulIds) {
      try {
        if (registry.pinnedSessionIds.includes(id)) {
          await registry.unpinSession(id)
          removed.pinMarks++
        }
      } catch (error) {
        errorWarning('pin-remove-failed', messageOf(error), { sessionId: id })
      }
      try {
        if (registry.archivedSessionIds.includes(id)) {
          await registry.unarchiveSession(id)
          removed.archiveMarks++
        }
      } catch (error) {
        errorWarning('archive-mark-remove-failed', messageOf(error), { sessionId: id })
      }
    }

    const complete = results.every(result => result.ok) && warnings.every(warning => warning.severity !== 'error')
    this.ctx.logger?.info?.(
      'workspace session manager: finished; complete=%s deletedDirs=%d warnings=%d',
      complete,
      removed.sessionDirectories,
      warnings.length,
    )
    return { complete, results, removed, warnings }
  }
}
