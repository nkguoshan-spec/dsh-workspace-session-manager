import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const source = fs.readFileSync(path.join(here, '..', 'client.js'), 'utf8')

function dictionary(name) {
  const marker = `    const ${name} = {`
  const start = source.indexOf(marker)
  assert.notEqual(start, -1, `${name} exists`)
  const end = source.indexOf('\n    }', start)
  const body = source.slice(start + marker.length, end)
  return Object.fromEntries([...body.matchAll(/^\s{6}(\w+): (['"])(.*?)\2,$/gm)]
    .map(match => [match[1], match[3]]))
}

test('English and Chinese interface dictionaries have the same keys and placeholders', () => {
  const en = dictionary('EN')
  const zh = dictionary('ZH')
  assert.ok(Object.keys(en).length > 60)
  assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort())
  for (const key of Object.keys(en)) {
    const placeholders = value => [...value.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort()
    assert.deepEqual(placeholders(zh[key]), placeholders(en[key]), `placeholders differ for ${key}`)
  }
})

test('every literal translate key exists and every reason has a localized label', () => {
  const en = dictionary('EN')
  const used = [...source.matchAll(/\bt\('([A-Za-z0-9_]+)'/g)].map(match => match[1])
  for (const key of used) assert.ok(key in en, `missing translation key ${key}`)
  const reasonsBlock = source.slice(source.indexOf('const REASON_KEYS = {'), source.indexOf('\n    }', source.indexOf('const REASON_KEYS = {')))
  const reasons = [...reasonsBlock.matchAll(/(?:'([^']+)'|(\w+)):\s*'([^']+)'/g)]
  assert.ok(reasons.length >= 10)
  for (const [, quoted, bare, key] of reasons) {
    assert.ok(key in en, `reason ${quoted ?? bare} has no text for ${key}`)
  }
})

test('the interface uses only host theme color tokens and no Harness Client package import', () => {
  const theme = new Set([
    '--dsw-alias-bg-base', '--dsw-alias-bg-layer-1', '--dsw-alias-bg-layer-2', '--dsw-alias-bg-overlay',
    '--dsw-alias-border-l1', '--dsw-alias-border-l2', '--dsw-alias-brand-primary',
    '--dsw-alias-label-primary', '--dsw-alias-label-secondary', '--dsw-alias-state-error-primary',
    '--dsw-alias-state-idle-primary', '--dsw-alias-state-success-primary', '--dsw-alias-state-warn-primary',
    '--dsw-specific-sidebar-fill',
  ])
  for (const [token] of source.matchAll(/--dsw-[a-z0-9-]+/g)) assert.ok(theme.has(token), `unexpected theme token ${token}`)
  assert.equal(/@deepseek-ai\/dsh-client-ui-primitives|from ['"]@deepseek-ai\/dsh-/.test(source), false)
})

test('batch management enters from a regular post-Archive action and temporarily takes over the browser', () => {
  assert.equal(source.includes('workspace-session-manager.open'), false)
  assert.match(source, /ctx\.slots\.inject\(['"]sidebar\.footer\.action['"],\s*\(\)\s*=>\s*ctx\.slots\.register\(\{[\s\S]*?id:\s*['"]workspace-session-manager\.batch-actions['"]/)
  assert.equal(source.includes('sidebar.session.row.leading'), false)
  assert.equal(source.includes('sidebar.workspaces.session.row.action'), false)
  assert.equal(source.includes('sidebar.session.row.trailing'), false)
  assert.equal(source.includes('sidebar.session.row.hover'), false)
  assert.match(source, /ctx\.contextMenus\.register\(\{[\s\S]*?id:\s*['"]workspace-session-manager\.manage['"],\s*target:\s*['"]session['"],\s*order:\s*700,/)
  assert.match(source, /label:\s*t\(['"]menuManage['"]\),[\s\S]*?icon:\s*\{\s*key:\s*['"]workspaceSessionManager\.manage['"]\s*\},\s*afterContent:\s*true,/)
  assert.match(source, /run:\s*\(\)\s*=>\s*\{\s*enterSelection\(\)\s*\}/)
  assert.match(source, /actions\.push\(\{\s*id:\s*['"]delete['"],[\s\S]*?label:\s*t\(['"]menuDelete['"]\),[\s\S]*?danger:\s*true,\s*afterContent:\s*true,/)
  assert.match(source, /run:\s*\(\)\s*=>\s*deleteSessionDirect\(target\.sessionId\)/)
  assert.match(source, /api\(['"]delete['"],\s*\{\s*sessionIds:\s*\[sessionId\],\s*deleteDeliverables:\s*true,\s*currentSessionId:\s*currentRootId,?\s*\}\)/)
  assert.match(source, /disabled:\s*selectionState\.currentRootId === undefined \|\| target\.sessionId === selectionState\.currentRootId/)
  assert.match(source, /ctx\.slots\.inject\(['"]sidebar\.workspaces['"],\s*\(\)\s*=>\s*ctx\.slots\.register\(\{[\s\S]*?id:\s*['"]workspace-session-manager\.batch['"],\s*priority:\s*-1/)
  assert.match(source, /function exitSelection\(\) \{[\s\S]*?unmountBatchSlot\(\)/)
  assert.match(source, /ctx\.effect\(\(\)\s*=>\s*ctx\.contextMenus\.register\(/)
  assert.match(source, /observe:\s*\(\)\s*=>\s*\[ctx\.locale,\s*ctx\.workspaces\.list,\s*selectionObservable\]/)
  assert.match(source, /inject:\s*\['slots',\s*'locale',\s*'contextMenus',\s*'workspaces'\]/)
})

test('batch rows select by left click or downward drag and expose archive and delete exits', () => {
  assert.match(source, /menuManage:\s*'批量管理'/)
  assert.match(source, /menuManage:\s*'Batch manage'/)
  assert.match(source, /className:\s*`wsm-batch-row/)
  assert.match(source, /role:\s*'checkbox'/)
  assert.match(source, /onContextMenu:\s*event\s*=>\s*\{[\s\S]*?event\.preventDefault\(\)/)
  assert.match(source, /onPointerDown:\s*event\s*=>\s*\{[\s\S]*?dragRef\.current\s*=\s*\{\s*start:\s*index,\s*moved:\s*false\s*\}/)
  assert.match(source, /onPointerEnter:\s*\(\)\s*=>\s*\{[\s\S]*?selectRange\(drag\.start,\s*index\)/)
  assert.match(source, /className:\s*'wsm-batch-checkbox'/)
  assert.match(source, /className:\s*'wsm-batch-footer'/)
  assert.match(source, /\.wsm-batch-footer\{[^}]*width:100%/)
  assert.match(source, /onClick:\s*openArchiveSelection/)
  assert.match(source, /onClick:\s*openPreviewSelection/)
  assert.match(source, /api\(['"]archive['"],\s*\{\s*sessionIds:\s*selectedIds,\s*currentSessionId:\s*currentRootId\s*\}\)/)
  assert.match(source, /row\.deletable !== true && row\.blockedReason === 'current' \? t\('batchCurrentArchiveOnly'\)/)
  assert.match(source, /selectedRows\.every\(row => row\.archivable === true\)/)
  assert.match(source, /selectedRows\.every\(row => row\.deletable === true\)/)
})

test('plugin display metadata is complete in both languages and the icon stays within limits', () => {
  const root = path.join(here, '..')
  for (const locale of ['en', 'zh']) {
    const meta = JSON.parse(fs.readFileSync(path.join(root, 'locale', `${locale}.json`), 'utf8')).meta
    assert.ok(meta.title.length > 0)
    assert.ok(meta.description.length > 40)
    assert.equal(meta.detail, undefined)
  }
  const icon = path.join(root, 'icon.svg')
  const bytes = fs.statSync(icon).size
  assert.ok(bytes > 0 && bytes <= 256 * 1024)
  const svg = fs.readFileSync(icon, 'utf8')
  assert.match(svg, /^<svg[^>]+width="36" height="36" viewBox="0 0 36 36"/)
  assert.equal(/<script|<style|<image|on[a-z]+=/i.test(svg), false)
})
