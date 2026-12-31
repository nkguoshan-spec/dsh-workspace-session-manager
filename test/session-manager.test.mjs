import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { WorkspaceSessionManager, AdminError } from '../lib/session-manager.js'

const ROOT = 'session-11111111-1111-4111-8111-111111111111'
const CHILD = 'session-22222222-2222-4222-8222-222222222222'
const SURVIVOR = 'session-33333333-3333-4333-8333-333333333333'
const LIVE = 'session-44444444-4444-4444-8444-444444444444'

const sha = value => createHash('sha256').update(value).digest('hex')

class FakeWorkspace {
  constructor(id, workspacePath, title, ids, modern = false) {
    this.id = id
    this.title = title
    this._ids = [...ids]
    if (modern) this.defaultEnvironmentId = 'env-1'
    else this.path = workspacePath
  }
  get sessionIds() { return [...this._ids] }
  async detachSession(id) { this._ids = this._ids.filter(value => value !== id) }
}

function makeAttachments(root, entries) {
  return {
    root,
    async create() {
      for (const entry of entries) {
        const hex = sha(entry.id)
        const prefix = hex.slice(0, 2)
        if (entry.kind === 'image') {
          const file = path.join(root, 'objects', prefix, hex)
          await fs.mkdir(path.dirname(file), { recursive: true })
          await fs.writeFile(file, entry.bytes)
        } else {
          const object = path.join(root, 'file-objects', prefix, hex)
          const aliasDir = path.join(root, 'files', prefix, hex)
          await fs.mkdir(path.dirname(object), { recursive: true })
          await fs.mkdir(aliasDir, { recursive: true })
          await fs.writeFile(object, entry.bytes)
          await fs.writeFile(path.join(aliasDir, entry.name), entry.bytes)
        }
      }
    },
  }
}

async function fixture(t, { withDeliverables = true, modernWorkspace = false } = {}) {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'wsm-test-'))
  t.after(() => fs.rm(base, { recursive: true, force: true }))
  const home = path.join(base, 'home')
  const workspaceRoot = path.join(base, 'workspace')
  const outside = path.join(base, 'outside')
  await fs.mkdir(path.join(workspaceRoot, 'out'), { recursive: true })
  await fs.mkdir(outside, { recursive: true })
  const sessionRoot = path.join(home, 'sessions')
  const project = path.join(sessionRoot, '--workspace--')
  const logs = new Map()
  const headers = new Map()
  const records = new Map()
  const dirs = new Map()
  const makeSession = async (id, header, events) => {
    const dir = path.join(project, id)
    const file = path.join(dir, 'session.v4.jsonl.zstd')
    await fs.mkdir(dir, { recursive: true })
    await fs.writeFile(file, `fake-log-${id}`)
    dirs.set(id, dir)
    headers.set(id, header)
    records.set(id, { header, location: { kind: 'jsonl', path: file }, revision: '1' })
    logs.set(id, { session: header, inheritedEventCount: 0, events })
  }
  const now = Date.now()
  const rootHeader = { version: 4, id: ROOT, createdAt: now - 3000, cwd: workspaceRoot, isSeeded: false }
  const childHeader = { version: 4, id: CHILD, createdAt: now - 2000, cwd: workspaceRoot, isSeeded: false, parentSession: ROOT, origin: 'side' }
  const survivorHeader = { version: 4, id: SURVIVOR, createdAt: now - 1000, cwd: workspaceRoot, isSeeded: false }
  const liveHeader = { version: 4, id: LIVE, createdAt: now, cwd: workspaceRoot, isSeeded: false }

  const image = { kind: 'image', id: 'image-exclusive', bytes: 'image-exclusive-bytes' }
  const exclusiveFile = { kind: 'file', id: 'file-exclusive', name: 'exclusive.txt', bytes: 'exclusive-file-bytes' }
  const childFile = { kind: 'file', id: 'file-child', name: 'child.txt', bytes: 'child-file-bytes' }
  const sharedFile = { kind: 'file', id: 'file-shared', name: 'shared.txt', bytes: 'shared-file-bytes' }
  const imageRef = (entry) => ({
    attachmentId: `sha256:${sha(entry.id)}`, mediaType: 'image/png', bytes: 40, width: 10, height: 10, name: 'image.png',
  })
  const fileRef = (entry) => ({ attachmentId: `sha256:${sha(entry.id)}`, name: entry.name, bytes: 25 })
  const attachments = makeAttachments(path.join(home, 'attachments', 'v1'), [image, exclusiveFile, childFile, sharedFile])
  await attachments.create()
  const report = path.join(workspaceRoot, 'out', 'report.md')
  const sharedDeliverable = path.join(workspaceRoot, 'out', 'shared.txt')
  const outsideDeliverable = path.join(outside, 'outside.txt')
  await fs.writeFile(report, 'report')
  await fs.writeFile(sharedDeliverable, 'shared')
  await fs.writeFile(outsideDeliverable, 'outside')

  const rootEvents = [
    {
      type: 'user/message',
      data: { message: { role: 'user', content: [
        { type: 'image', attachment: imageRef(image) },
        { type: 'file', attachment: fileRef(exclusiveFile) },
        { type: 'file', attachment: fileRef(sharedFile) },
      ] } },
    },
    ...(withDeliverables ? [{
      type: 'deliverables/presented',
      data: { turn: 1, callId: 'call-1', files: [
        { path: report }, { path: 'out/shared.txt' }, { path: outsideDeliverable },
      ] },
    }] : []),
  ]
  const childEvents = [
    { type: 'user/message', data: { message: { role: 'user', content: [{ type: 'file', attachment: fileRef(childFile) }] } } },
  ]
  const survivorEvents = [
    { type: 'user/message', data: { message: { role: 'user', content: [{ type: 'file', attachment: fileRef(sharedFile) }] } } },
    ...(withDeliverables ? [{
      type: 'deliverables/presented', data: { turn: 1, callId: 'call-2', files: [{ path: sharedDeliverable }] },
    }] : []),
  ]
  await makeSession(ROOT, rootHeader, rootEvents)
  await makeSession(CHILD, childHeader, childEvents)
  await makeSession(SURVIVOR, survivorHeader, survivorEvents)
  await makeSession(LIVE, liveHeader, [])
  await fs.writeFile(path.join(dirs.get(ROOT), 'session.v3.jsonl.zstd'), 'older-generation')

  const spillRoot = path.join(home, 'spill')
  const spillFolder = path.join(spillRoot, `session-${createHash('sha256').update(ROOT).digest('hex').slice(0, 12)}`)
  await fs.mkdir(spillFolder, { recursive: true })
  await fs.writeFile(path.join(spillFolder, 'large.txt'), 'spilled text')

  const cache = new Map([[ROOT, { rows: {} }], [CHILD, { rows: {} }], [SURVIVOR, { rows: {} }]])
  const cacheTable = {
    get: key => cache.get(key),
    async delete(key) { return cache.delete(key) },
  }
  const workspaceOne = new FakeWorkspace('ws-1', workspaceRoot, 'Workspace one', [ROOT, CHILD, SURVIVOR, LIVE], modernWorkspace)
  const registry = {
    environments: {
      mainDirectory(id) {
        if (id !== 'env-1') throw new Error('unknown environment')
        return workspaceRoot
      },
    },
    archivedSessionIds: [ROOT],
    pinnedSessionIds: [ROOT],
    list: () => [workspaceOne],
    async archiveSession(id) {
      if (!registry.archivedSessionIds.includes(id)) registry.archivedSessionIds = [...registry.archivedSessionIds, id]
      registry.pinnedSessionIds = registry.pinnedSessionIds.filter(value => value !== id)
    },
    async unpinSession(id) { registry.pinnedSessionIds = registry.pinnedSessionIds.filter(value => value !== id) },
    async unarchiveSession(id) { registry.archivedSessionIds = registry.archivedSessionIds.filter(value => value !== id) },
  }
  const liveSessions = new Map()
  const agents = new Map()
  const lifecycle = new Set()
  const addLiveAgent = (id, status = 'idle', releasable = true) => {
    const agent = { id, session: { id }, status }
    agents.set(id, agent)
    liveSessions.set(id, { id, header: headers.get(id) })
    if (releasable) {
      const dispose = async () => {
        agents.delete(id)
        liveSessions.delete(id)
        lifecycle.delete(dispose)
      }
      Object.defineProperty(dispose, Symbol.for('cordis.effect'), {
        value: { label: `agentLoop.lifecycle(${id})` },
      })
      lifecycle.add(dispose)
    }
    return agent
  }
  const ctx = {
    logger: { info() {}, warn() {} },
    liveUnreadable: new Set(),
    attachments: { root: attachments.root },
    spillStore: { root: spillRoot },
    sessionPersistence: { async list() { return [...records.values()] } },
    sessionController: {
      async list() {
        return [
          { sessionId: ROOT, updatedAt: now - 3000, running: false, blank: false, cwd: workspaceRoot, projections: { values: { title: 'Root session' } } },
          { sessionId: CHILD, updatedAt: now - 2000, running: false, blank: false, cwd: workspaceRoot, origin: 'side', parentSessionId: ROOT, projections: { values: { title: 'Hidden child' } } },
          { sessionId: SURVIVOR, updatedAt: now - 1000, running: false, blank: false, cwd: workspaceRoot, projections: { values: { title: 'Survivor' } } },
          { sessionId: LIVE, updatedAt: now, running: false, blank: false, cwd: workspaceRoot, projections: { values: { title: 'Live session' } } },
        ]
      },
    },
    sessions: {
      list: () => [...liveSessions.values()],
      get: id => liveSessions.get(id),
    },
    agents: {
      get: id => agents.get(id),
    },
    registry: {
      values: () => [{ fibers: [{ _disposables: lifecycle }] }],
    },
    workspaceRegistry: registry,
    sessionQuery: {
      async readSession(id) {
        if (ctx.liveUnreadable.has(id)) throw new Error(`unreadable ${id}`)
        const log = logs.get(id)
        if (log === undefined) throw new Error(`missing log ${id}`)
        return log
      },
    },
    storageDomain: {
      get(name) {
        return name === 'session_projcache' ? { table: () => cacheTable } : undefined
      },
    },
    get(name) {
      if (name === 'attachments') return this.attachments
      if (name === 'spillStore') return this.spillStore
      if (name === 'storageDomain') return this.storageDomain
      return undefined
    },
  }
  addLiveAgent(LIVE, 'idle')
  const manager = new WorkspaceSessionManager(ctx)
  return {
    base, home, workspaceRoot, outside, report, sharedDeliverable, outsideDeliverable,
    dirs, records, logs, cache, registry, workspaceOne, liveSessions, agents, lifecycle, addLiveAgent, ctx, manager,
    attachmentPaths: entry => {
      const hex = sha(entry.id)
      return {
        object: path.join(attachments.root, entry.kind === 'image' ? 'objects' : 'file-objects', hex.slice(0, 2), hex),
        aliasDir: entry.kind === 'file' ? path.join(attachments.root, 'files', hex.slice(0, 2), hex) : undefined,
      }
    },
    image, exclusiveFile, childFile, sharedFile, spillFolder,
  }
}

test('list groups sessions and marks the currently viewed session as protected', async (t) => {
  const f = await fixture(t)
  const data = await f.manager.list(undefined, LIVE)
  const group = data.workspaces.find(item => item.workspaceId === 'ws-1')
  assert.ok(group)
  assert.deepEqual(group.sessions.map(row => row.sessionId), [ROOT, SURVIVOR, LIVE])
  const root = group.sessions.find(row => row.sessionId === ROOT)
  assert.equal(root.title, 'Root session')
  assert.equal(root.deletable, true)
  assert.equal(root.childSessionCount, 1)
  assert.equal(root.archived, true)
  assert.equal(root.pinned, true)
  const live = group.sessions.find(row => row.sessionId === LIVE)
  assert.equal(live.deletable, false)
  assert.equal(live.blockedReason, 'current')
  assert.equal(data.totals.selectable, 2)
})

test('DSH 0.4 workspace environments provide the registered root for lists and previews', async (t) => {
  const f = await fixture(t, { modernWorkspace: true })
  assert.equal(f.workspaceOne.path, undefined)
  const listed = await f.manager.list(undefined, undefined)
  assert.equal(listed.workspaces[0].path, f.workspaceRoot)
  const { plan } = await f.manager.computePlan([ROOT])
  assert.deepEqual(plan.blockers, [])
  assert.equal(plan.artifacts.deliverables.ready, 1)
  assert.equal(plan.artifacts.deliverables.items[0].path, f.report)
})

test('batch archive rechecks eligibility and never deletes session files', async (t) => {
  const f = await fixture(t)
  const logFile = path.join(f.dirs.get(ROOT), 'session.v4.jsonl.zstd')
  const before = await fs.readFile(logFile)
  f.addLiveAgent(SURVIVOR, 'running')
  const blocked = await f.manager.archiveSessions([SURVIVOR], { currentSessionId: SURVIVOR })
  assert.equal(blocked.complete, false)
  assert.equal(blocked.archivedCount, 0)
  assert.equal(blocked.results[0].reason, 'running')
  assert.equal(f.registry.archivedSessionIds.includes(SURVIVOR), false)
  f.agents.get(SURVIVOR).status = 'idle'
  const archived = await f.manager.archiveSessions([SURVIVOR], { currentSessionId: SURVIVOR })
  assert.equal(archived.complete, true)
  assert.equal(archived.archivedCount, 1)
  assert.equal(f.registry.archivedSessionIds.includes(SURVIVOR), true)
  assert.deepEqual(await fs.readFile(logFile), before)
})

test('preview reports exact ownership and keeps shared artifacts', async (t) => {
  const f = await fixture(t)
  const { plan } = await f.manager.computePlan([ROOT])
  assert.deepEqual(plan.blockers, [])
  assert.equal(plan.rootCount, 1)
  assert.equal(plan.relatedCount, 1)
  assert.equal(plan.artifacts.logs.directories, 2)
  assert.equal(plan.artifacts.logs.files, 3)
  assert.equal(plan.artifacts.projectionCache.records, 2)
  assert.equal(plan.artifacts.attachments.ready, 3)
  assert.equal(plan.artifacts.attachments.shared, 1)
  assert.equal(plan.artifacts.spill.files, 1)
  assert.equal(plan.artifacts.deliverables.ready, 1)
  assert.equal(plan.artifacts.deliverables.shared, 1)
  assert.equal(plan.artifacts.deliverables.outsideWorkspace, 1)
  assert.equal(plan.artifacts.deliverables.items[0].path, f.report)
})

test('delete removes session-owned records and artifacts, retaining shared files', async (t) => {
  const f = await fixture(t)
  const report = await f.manager.deleteSessions([ROOT], { deleteDeliverables: false })
  assert.equal(report.complete, true)
  assert.equal(report.removed.sessionDirectories, 2)
  assert.equal(report.removed.attachments, 3)
  assert.equal(report.removed.spillFiles, 1)
  assert.equal(report.removed.deliverables, 0)
  assert.equal(report.removed.projectionRecords, 2)
  await assert.rejects(fs.stat(f.dirs.get(ROOT)))
  await assert.rejects(fs.stat(f.dirs.get(CHILD)))
  await fs.stat(f.dirs.get(SURVIVOR))
  for (const entry of [f.image, f.exclusiveFile, f.childFile]) {
    const target = f.attachmentPaths(entry)
    await assert.rejects(fs.stat(target.object))
    if (target.aliasDir) await assert.rejects(fs.stat(target.aliasDir))
  }
  const shared = f.attachmentPaths(f.sharedFile)
  await fs.stat(shared.object)
  await fs.stat(path.join(shared.aliasDir, 'shared.txt'))
  await fs.stat(f.report)
  await fs.stat(f.sharedDeliverable)
  await fs.stat(f.outsideDeliverable)
  await assert.rejects(fs.stat(f.spillFolder))
  assert.equal(f.cache.has(ROOT), false)
  assert.equal(f.cache.has(CHILD), false)
  assert.equal(f.cache.has(SURVIVOR), true)
  assert.deepEqual(f.workspaceOne.sessionIds, [SURVIVOR, LIVE])
  assert.equal(f.registry.pinnedSessionIds.includes(ROOT), false)
  assert.equal(f.registry.archivedSessionIds.includes(ROOT), false)
  assert.deepEqual(report.warnings, [])
})

test('workspace deliverables are removed only when explicitly selected', async (t) => {
  const f = await fixture(t)
  const report = await f.manager.deleteSessions([ROOT], { deleteDeliverables: true })
  assert.equal(report.complete, true)
  assert.equal(report.removed.deliverables, 1)
  await assert.rejects(fs.stat(f.report))
  await fs.stat(f.sharedDeliverable)
  await fs.stat(f.outsideDeliverable)
})

test('the current session, running sessions, and running descendants block deletion', async (t) => {
  const f = await fixture(t)
  f.addLiveAgent(ROOT, 'idle')
  const current = await f.manager.computePlan([ROOT], { currentSessionId: ROOT })
  assert.equal(current.plan.blockers[0].reason, 'current')
  await assert.rejects(f.manager.deleteSessions([ROOT], { currentSessionId: ROOT }), error => {
    assert.ok(error instanceof AdminError)
    assert.equal(error.code, 'blocked')
    assert.equal(error.status, 409)
    return true
  })
  await fs.stat(f.dirs.get(ROOT))
  assert.ok(f.agents.has(ROOT), 'a protected current Agent is never evicted')

  f.agents.get(ROOT).status = 'running'
  const running = await f.manager.computePlan([ROOT])
  assert.equal(running.plan.blockers[0].reason, 'running')
  await assert.rejects(f.manager.deleteSessions([ROOT]), AdminError)
  assert.ok(f.agents.has(ROOT))

  f.agents.get(ROOT).status = 'idle'
  f.addLiveAgent(CHILD, 'running')
  const second = await f.manager.list(undefined)
  const row = second.workspaces[0].sessions.find(item => item.sessionId === ROOT)
  assert.equal(row.deletable, false)
  assert.equal(row.blockedReason, 'descendant-running')
  await assert.rejects(f.manager.deleteSessions([ROOT]), AdminError)
  await fs.stat(f.dirs.get(ROOT))
})

test('idle in-memory agents are released before deletion, without touching the current Agent', async (t) => {
  const f = await fixture(t)
  f.addLiveAgent(ROOT, 'idle')
  f.addLiveAgent(CHILD, 'idle')
  const preview = await f.manager.computePlan([ROOT], { currentSessionId: LIVE })
  assert.deepEqual(preview.plan.blockers, [])
  assert.equal(f.agents.has(ROOT), true, 'preview itself does not evict')
  const report = await f.manager.deleteSessions([ROOT], { currentSessionId: LIVE, deleteDeliverables: true })
  assert.equal(report.complete, true)
  assert.equal(f.agents.has(ROOT), false)
  assert.equal(f.agents.has(CHILD), false)
  assert.equal(f.liveSessions.has(ROOT), false)
  assert.equal(f.liveSessions.has(LIVE), true, 'unrelated loaded sessions stay live')
  await assert.rejects(fs.stat(f.dirs.get(ROOT)))
  await assert.rejects(fs.stat(f.dirs.get(CHILD)))
  await assert.rejects(fs.stat(f.report))
})

test('an unreleasable idle Agent blocks deletion before any file changes', async (t) => {
  const f = await fixture(t)
  f.addLiveAgent(ROOT, 'idle', false)
  const preview = await f.manager.computePlan([ROOT], { currentSessionId: LIVE })
  assert.deepEqual(preview.plan.blockers, [])
  await assert.rejects(f.manager.deleteSessions([ROOT], { currentSessionId: LIVE }), error => {
    assert.ok(error instanceof AdminError)
    assert.equal(error.code, 'blocked')
    assert.equal(error.details.blockers[0].reason, 'live')
    return true
  })
  assert.ok(f.agents.has(ROOT))
  await fs.stat(f.dirs.get(ROOT))
  await fs.stat(f.report)
})

test('an unreadable surviving log makes artifact cleanup conservative', async (t) => {
  const f = await fixture(t)
  f.ctx.liveUnreadable.add(SURVIVOR)
  const { plan } = await f.manager.computePlan([ROOT])
  assert.equal(plan.artifacts.unverifiedOtherLogs, true)
  assert.equal(plan.artifacts.attachments.ready, 0)
  assert.equal(plan.artifacts.attachments.shared, 4)
  assert.equal(plan.artifacts.deliverables.ready, 0)
  assert.equal(plan.artifacts.deliverables.shared, 3)
  const report = await f.manager.deleteSessions([ROOT], { deleteDeliverables: true })
  assert.equal(report.complete, true)
  assert.equal(report.removed.attachments, 0)
  assert.equal(report.removed.deliverables, 0)
  await fs.stat(f.report)
  await fs.stat(f.attachmentPaths(f.image).object)
})

test('unsupported storage locations block deletion before any file is touched', async (t) => {
  const f = await fixture(t)
  const record = f.records.get(ROOT)
  f.records.set(ROOT, { ...record, location: { kind: 'sqlite', path: 'ignored' } })
  const { plan } = await f.manager.computePlan([ROOT])
  assert.ok(plan.blockers.some(blocker => blocker.reason === 'storage-unavailable'))
  await assert.rejects(f.manager.deleteSessions([ROOT]), AdminError)
  await fs.stat(f.dirs.get(ROOT))
  await fs.stat(f.report)
})

test('HTTP handler exposes list, preview, and delete without leaking internals', async (t) => {
  const f = await fixture(t)
  const post = body => new Request('http://127.0.0.1/api/workspace-session-manager', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  const listed = await (await f.manager.handle(post({ action: 'list' }))).json()
  assert.equal(listed.ok, true)
  assert.equal(listed.data.totals.sessions, 3)
  const preview = await (await f.manager.handle(post({ action: 'preview', sessionIds: [ROOT], currentSessionId: LIVE }))).json()
  assert.equal(preview.ok, true)
  assert.equal(preview.data.artifacts.attachments.ready, 3)
  assert.equal(preview.data.artifacts.attachments.ready[0]?.objectPath, undefined)
  const archived = await (await f.manager.handle(post({ action: 'archive', sessionIds: [SURVIVOR], currentSessionId: LIVE }))).json()
  assert.equal(archived.ok, true)
  assert.equal(archived.data.archivedCount, 1)
  assert.equal(f.registry.archivedSessionIds.includes(SURVIVOR), true)
  const blocked = await (await f.manager.handle(post({ action: 'delete', sessionIds: [] }))).json()
  assert.equal(blocked.ok, false)
  const deleted = await (await f.manager.handle(post({ action: 'delete', sessionIds: [ROOT], deleteDeliverables: true, currentSessionId: LIVE }))).json()
  assert.equal(deleted.ok, true)
  assert.equal(deleted.data.removed.deliverables, 1)
  await assert.rejects(fs.stat(f.report))
})
