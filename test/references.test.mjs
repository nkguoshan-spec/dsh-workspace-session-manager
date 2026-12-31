import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import path from 'node:path'

import {
  buildChildrenIndex,
  collectAttachmentRefs,
  collectPresentedPaths,
  descendantIds,
  isWithin,
} from '../lib/references.js'

const sha = value => createHash('sha256').update(value).digest('hex')

test('descendants follow recorded parent links without including independent roots', () => {
  const headers = [
    { id: 'a' }, { id: 'b', parentSession: 'a', origin: 'side' }, { id: 'c', parentSession: 'b' },
    { id: 'independent' },
  ]
  const children = buildChildrenIndex(headers)
  assert.deepEqual(descendantIds('a', children), ['b', 'c'])
  assert.deepEqual(descendantIds('independent', children), [])
})

test('attachment extraction finds image and file refs in copied history and deduplicates', () => {
  const image = { attachmentId: `sha256:${sha('i')}`, mediaType: 'image/png', bytes: 12, width: 2, height: 2 }
  const file = { attachmentId: `sha256:${sha('f')}`, name: 'a.txt', bytes: 3 }
  const refs = collectAttachmentRefs([{
    type: 'user/message', data: { content: [{ type: 'image', attachment: image }, { type: 'file', attachment: file }] },
  }, { data: { nested: [image, file, { attachmentId: 'not-a-digest', mediaType: 'image/png' }] } }])
  assert.equal(refs.size, 2)
  assert.equal(refs.get(`image:${image.attachmentId}`).kind, 'image')
  assert.equal(refs.get(`file:${file.attachmentId}`).kind, 'file')
  assert.equal(refs.get(`file:${file.attachmentId}`).names.has('a.txt'), true)
})

test('presented paths resolve relative legacy paths and ignore malformed declarations', () => {
  const cwd = path.resolve('C:/work/project')
  const absolute = path.join(cwd, 'out', 'a.md')
  const found = collectPresentedPaths([
    { type: 'deliverables/presented', data: { files: [{ path: absolute }, { path: 'relative.txt' }, { path: '' }, { path: 42 }] } },
    { type: 'user/message', data: {} },
  ], cwd)
  assert.equal(found.size, 2)
  assert.ok(found.has(absolute.toLowerCase()) || found.has(absolute))
  assert.equal([...found.values()].some(value => value.path.endsWith('relative.txt')), true)
})

test('path containment rejects sibling prefix tricks', () => {
  assert.equal(isWithin('C:/work/app', 'C:/work/app/sub/a.txt'), true)
  assert.equal(isWithin('C:/work/app', 'C:/work/application/a.txt'), false)
  assert.equal(isWithin('C:/work/app', 'C:/work/app'), true)
})
