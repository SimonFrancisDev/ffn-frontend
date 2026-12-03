import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import babel from '@babel/core'

const source = readFileSync(new URL('../src/Pages/Community/CommunityPage.jsx', import.meta.url), 'utf8')
const ast = babel.parseSync(source, { configFile: false, babelrc: false, parserOpts: { plugins: ['jsx'] } })
let callback
babel.traverse(ast, {
  VariableDeclarator(path) {
    if (path.node.id.name === 'handleViewProfile') callback = path.node.init.arguments[0]
  },
})
assert.ok(callback, 'exercise the actual Community search handler')
const wallet = '0xCE38722a72c9099D9237897E18B0cfb6D51c4470'
const identity = { ok: true, type: 'wallet', walletAddress: wallet }

function setup(resolve = async () => identity, ref = { current: null }) {
  const calls = []
  const spy = name => (...args) => calls.push([name, ...args])
  const scope = {
    profileInput: wallet, profileLookupAbortRef: ref, AbortController,
    resolveIdentity: resolve, communityT: (_, fallback) => fallback,
    buildIdentityRouteState: value => ({ ffnInternalNavigation: true, address: value.walletAddress }),
    setProfileError: spy('error'), setProfileLoading: spy('loading'),
    setProfileInput: spy('input'), setProfileModalOpen: spy('modal'),
    switchToVisitor: spy('visitor'), navigate: spy('navigate'),
    toast: Object.fromEntries(['success', 'warning', 'danger'].map(key => [key, spy(key)])),
  }
  const context = vm.createContext(scope)
  const run = () => vm.runInContext(`(${source.slice(callback.start, callback.end)})()`, context)
  return { calls, scope, ref, run }
}

test('resolved search selects the visitor and opens Account with internal route state', async () => {
  const { run, calls } = setup()
  await run()
  const visitIndex = calls.findIndex(call => call[0] === 'visitor')
  const routeIndex = calls.findIndex(call => call[0] === 'navigate')
  assert.ok(visitIndex >= 0 && routeIndex > visitIndex)
  assert.equal(calls[visitIndex][1], wallet)
  assert.equal(calls[routeIndex][1], '/account')
  assert.equal(calls[routeIndex][2].state.address, wallet)
  assert.equal(calls[routeIndex][2].state.ffnInternalNavigation, true)
  assert.ok(calls.some(call => call[0] === 'modal' && call[1] === false))
  assert.ok(!calls.some(call => call[0] === 'success'), 'do not claim data loaded before the Account read')
})

test('empty, invalid and unavailable lookups do not change the viewed account or route', async () => {
  for (const failure of ['empty', 'invalid', 'unavailable']) {
    const context = setup(async () => {
      if (failure === 'unavailable') throw new Error('Lookup unavailable')
      return { ok: false, message: 'Member not found' }
    })
    if (failure === 'empty') context.scope.profileInput = '  '
    await context.run()
    assert.ok(!context.calls.some(call => ['navigate', 'visitor', 'success'].includes(call[0])))
    assert.ok(context.calls.some(call => ['warning', 'danger'].includes(call[0])))
  }
})

test('closing the lookup prevents late resolution from opening an account', async () => {
  let complete
  const context = setup(() => new Promise(resolve => { complete = resolve }))
  const request = context.run()
  context.ref.current.abort()
  complete(identity)
  await request
  assert.ok(!context.calls.some(call => ['navigate', 'visitor', 'success'].includes(call[0])))
})

test('an older lookup cannot replace the latest account or clear its loading state', async () => {
  let complete
  const ref = { current: null }
  const old = setup(() => new Promise(resolve => { complete = resolve }), ref)
  const oldRequest = old.run()
  let completeNew
  const current = setup(() => new Promise(resolve => { completeNew = resolve }), ref)
  const currentRequest = current.run()
  complete(identity)
  await oldRequest
  assert.ok(!old.calls.some(call => call[0] === 'navigate' || (call[0] === 'loading' && call[1] === false)))
  completeNew(identity)
  await currentRequest
  assert.equal(current.calls.filter(call => call[0] === 'navigate').length, 1)
})
