import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import babel from '@babel/core'

const source = readFileSync(new URL('../src/components/overlay/OverlayProvider.jsx', import.meta.url), 'utf8')
const ast = babel.parseSync(source, { configFile: false, babelrc: false, parserOpts: { plugins: ['jsx'] } })
const names = ['openOverlay', 'updateOverlay', 'closeOverlay', 'closeAllOverlays']
const callbacks = {}
babel.traverse(ast, {
  VariableDeclarator(path) {
    if (names.includes(path.node.id.name)) callbacks[path.node.id.name] = path.node.init.arguments[0]
  },
})
function setup() {
  const renders = []
  // Deliberately do not evaluate queued setters: React can defer rendering.
  const scope = { itemsRef: { current: [] }, setItems: value => renders.push(value) }
  const context = vm.createContext(scope)
  const api = Object.fromEntries(names.map(name => {
    const node = callbacks[name]
    return [name, vm.runInContext(`(${source.slice(node.start, node.end)})`, context)]
  }))
  return { ...api, renders, scope }
}

for (const reason of ['escape', 'backdrop', 'close-button', 'api']) {
  test(`close notifies once before a deferred render: ${reason}`, () => {
    const api = setup()
    const calls = []
    api.openOverlay({ id: 'search', onClose: value => calls.push(value) })
    api.closeOverlay('search', reason)
    api.closeOverlay('search', reason)
    assert.deepEqual(calls, [reason])
    assert.equal(api.scope.itemsRef.current.length, 0)
  })
}

test('updates use the latest callback and preserve other open overlays', () => {
  const api = setup()
  let original = 0
  let updated = 0
  api.openOverlay({ id: 'a', onClose: () => original++ })
  api.openOverlay({ id: 'b' })
  api.updateOverlay('a', { onClose: () => updated++ })
  api.closeOverlay('a')
  assert.equal(original, 0)
  assert.equal(updated, 1)
  assert.equal(api.scope.itemsRef.current[0].id, 'b')
})

test('unmount cleanup and closeAll preserve silent-close behavior', () => {
  const api = setup()
  let calls = 0
  api.openOverlay({ id: 'a', onClose: () => calls++ })
  api.closeOverlay('a', 'unmount', { notify: false })
  api.openOverlay({ id: 'b', onClose: () => calls++ })
  api.closeAllOverlays()
  api.closeOverlay('b')
  assert.equal(calls, 0)
  assert.equal(api.scope.itemsRef.current.length, 0)
})

test('a close callback can open another overlay without losing it', () => {
  const api = setup()
  api.openOverlay({ id: 'a', onClose: () => api.openOverlay({ id: 'b' }) })
  api.closeOverlay('a')
  assert.equal(api.scope.itemsRef.current[0].id, 'b')
  assert.equal(api.renders.at(-1)[0].id, 'b')
})
