/**
 * Pure helpers for reading session-owned references from durable event data.
 * Keeping these functions independent of Cordis makes the destructive path
 * easy to test against synthetic event logs.
 */

import path from 'node:path'

const ATTACHMENT_ID = /^sha256:([0-9a-f]{64})$/

/**
 * Normalize a path for equality comparisons. Windows paths are case-insensitive.
 * @param {string} value
 * @returns {string}
 */
export function pathKey(value) {
  const resolved = path.resolve(value)
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved
}

/**
 * Whether `candidate` is equal to or below `root`.
 * @param {string} root
 * @param {string} candidate
 * @returns {boolean}
 */
export function isWithin(root, candidate) {
  const relative = path.relative(path.resolve(root), path.resolve(candidate))
  return relative === ''
    || (relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative))
}

/**
 * Build a parent-to-children index for the Session lineage exposed by headers.
 * Only side conversations and subagents record `parentSession`; ordinary forks
 * are independent roots and are deliberately not included.
 * @param {Iterable<{ id: string, parentSession?: string }>} headers
 * @returns {Map<string, { id: string, parentSession?: string }[]>}
 */
export function buildChildrenIndex(headers) {
  const children = new Map()
  for (const header of headers) {
    if (typeof header.parentSession !== 'string' || header.parentSession.length === 0) continue
    const list = children.get(header.parentSession)
    if (list === undefined) children.set(header.parentSession, [header])
    else list.push(header)
  }
  return children
}

/**
 * Resolve every descendant of a Session through recorded parent links.
 * The root itself is not included. A cycle in a malformed log is ignored.
 * @param {string} rootId
 * @param {Map<string, { id: string }[]>} children
 * @returns {string[]}
 */
export function descendantIds(rootId, children) {
  const result = []
  const visited = new Set([rootId])
  const queue = [...(children.get(rootId) ?? [])]
  for (let index = 0; index < queue.length; index++) {
    const header = queue[index]
    if (visited.has(header.id)) continue
    visited.add(header.id)
    result.push(header.id)
    queue.push(...(children.get(header.id) ?? []))
  }
  return result
}

/**
 * Collect every durable attachment reference from event data. The current
 * attachment service stores images and files as content-addressed objects; both
 * shapes are found by structure instead of by a single expected message type so
 * copied history, tool results, and future content wrappers remain covered.
 * @param {readonly unknown[]} events
 * @returns {Map<string, { key: string, kind: 'image' | 'file', attachmentId: string, digest: string, bytes: number, names: Set<string> }>}
 */
export function collectAttachmentRefs(events) {
  const found = new Map()
  const seen = new WeakSet()

  const visit = (value) => {
    if (value === null || typeof value !== 'object') return
    if (seen.has(value)) return
    seen.add(value)
    if (Array.isArray(value)) {
      for (const item of value) visit(item)
      return
    }
    if (typeof value.attachmentId === 'string') {
      const match = ATTACHMENT_ID.exec(value.attachmentId)
      if (match !== null) {
        const kind = typeof value.mediaType === 'string'
          ? 'image'
          : typeof value.name === 'string' ? 'file' : undefined
        if (kind !== undefined) {
          const key = `${kind}:${value.attachmentId}`
          let entry = found.get(key)
          if (entry === undefined) {
            entry = {
              key,
              kind,
              attachmentId: value.attachmentId,
              digest: match[1],
              bytes: typeof value.bytes === 'number' && Number.isFinite(value.bytes) && value.bytes >= 0
                ? value.bytes
                : 0,
              names: new Set(),
            }
            found.set(key, entry)
          }
          if (kind === 'file') entry.names.add(value.name)
        }
      }
    }
    for (const item of Object.values(value)) visit(item)
  }

  visit(events)
  return found
}

/**
 * Collect files explicitly declared by the `present` tool. New declarations are
 * absolute; legacy relative declarations resolve against the Session's original
 * working directory, as the Web deliverables consumer does.
 * @param {readonly unknown[]} events
 * @param {string | undefined} cwd
 * @returns {Map<string, { key: string, path: string }>}
 */
export function collectPresentedPaths(events, cwd) {
  const found = new Map()
  if (!Array.isArray(events)) return found
  for (const event of events) {
    if (event === null || typeof event !== 'object' || event.type !== 'deliverables/presented') continue
    const files = event.data?.files
    if (!Array.isArray(files)) continue
    for (const file of files) {
      if (file === null || typeof file !== 'object' || typeof file.path !== 'string') continue
      const raw = file.path
      if (raw.length === 0 || raw.includes('\0')) continue
      let resolved
      if (path.isAbsolute(raw)) resolved = path.resolve(raw)
      else if (typeof cwd === 'string' && cwd.length > 0) resolved = path.resolve(cwd, raw)
      else continue
      const key = pathKey(resolved)
      if (!found.has(key)) found.set(key, { key, path: resolved })
    }
  }
  return found
}

/**
 * Build candidate display paths for a deletion preview.
 * @param {Map<string, { path: string }>} presented
 * @returns {{ key: string, path: string }[]}
 */
export function presentedList(presented) {
  return [...presented.values()]
}
