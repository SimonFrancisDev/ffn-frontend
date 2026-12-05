import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import babel from '@babel/core'
import { ethers } from 'ethers'
import { createRequestGate, retainedRead } from '../src/utils/walletReads.js'

const read = path => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8')
const ff = read('Pages/ActivationCenter/ActivationCenterPage.jsx')
const fp = read('Pages/FreedomPlus/FreedomPlusPage.jsx')
const cards = read('Pages/FreedomPlus/FreedomPlusActivationCenter.jsx')
const parse = source => babel.parseSync(source, { configFile: false, babelrc: false, parserOpts: { plugins: ['jsx'] } })
const evaluate = (expression, context) => new Function(...Object.keys(context), `return (${expression})`)(...Object.values(context))
function fn(source, name, context) {
  let expression
  babel.traverse(parse(source), { VariableDeclarator({ node }) {
    if (node.id.name === name) {
      const value = node.init.callee?.name === 'useCallback' ? node.init.arguments[0] : node.init
      expression = source.slice(value.start, value.end)
    }
  } })
  assert.ok(expression, name)
  return evaluate(expression, context)
}
function disabled(source, className, context) {
  let expression
  babel.traverse(parse(source), { JSXOpeningElement({ node }) {
    if (node.name.name !== 'button') return
    const attributes = node.attributes
    if (!attributes.some(a => a.name?.name === 'className' && a.value?.value === className)) return
    const attr = attributes.find(a => a.name?.name === 'disabled')
    if (attr?.value?.expression) expression = source.slice(attr.value.expression.start, attr.value.expression.end)
  } })
  assert.ok(expression)
  return evaluate(expression, context)
}

test('F-Freedom ready activation is clickable even when the displayed balance is stale', () => {
  const context = { canWriteHere: true, txStatus: { loading: false }, hasEnoughBalance: false, networkWarning: false, isEligibilityAnimating: false }
  assert.equal(disabled(ff, 'activate-btn compact-action-btn', context), false)
  for (const override of [{ canWriteHere: false }, { networkWarning: true }, { txStatus: { loading: true } }, { isEligibilityAnimating: true }]) {
    assert.equal(disabled(ff, 'activate-btn compact-action-btn', { ...context, ...override }), true)
  }
})

function preflight({ balance = 1280000000n, failure = false } = {}) {
  const calls = [], checks = [], errors = []
  const gate = createRequestGate()
  const context = {
    ethers, account: '0x0000000000000000000000000000000000000001',
    activationInFlight: { current: false }, activationGate: { current: gate },
    txStatus: { loading: false }, ensureWritableSpace: () => true,
    isFounderRepFreeLevel: () => false, formatUsdt: raw => Number(ethers.formatUnits(raw, 6)),
    setUsdtBalance: value => calls.push(['balance', value]),
    readActivationBalance: async () => { if (failure) throw new Error('Balance temporarily unavailable'); return balance },
    buildEligibilityChecks: (_level, raw) => [{ key: 'balance', passed: typeof raw === 'bigint' && raw >= 1280000000n }],
    executeLevelActivation: async level => calls.push(['activate', level]),
    activationT: (_key, fallback) => fallback, normalizeError: error => ({ message: error.message }),
    toast: { danger: message => errors.push(message) },
    setPendingActivationLevel: () => {}, setEligibilityChecksForModal: value => checks.push(value),
    setVisibleEligibilityCount: () => {}, setIsEligibilityModalOpen: () => {}, setIsEligibilityAnimating: () => {},
    window: { setTimeout: callback => setTimeout(callback, 0) },
  }
  return { ...context, calls, checks, errors, run: fn(ff, 'handleApproveAndActivate', context), gate }
}

test('F-Freedom preflight uses the live raw balance and blocks rapid repeat taps', async () => {
  const h = preflight()
  await Promise.all([h.run(8), h.run(8)])
  assert.equal(h.calls.filter(([name]) => name === 'activate').length, 1)
  assert.deepEqual(h.calls.find(([name]) => name === 'balance'), ['balance', '1280'])
  assert.equal(h.activationInFlight.current, false)
})

test('F-Freedom insufficient or failed live reads never proceed to activation', async () => {
  for (const options of [{ balance: 1279999999n }, { failure: true }]) {
    const h = preflight(options)
    await h.run(8)
    assert.ok(!h.calls.some(([name]) => name === 'activate'))
    assert.ok(h.errors.length || h.checks.some(list => list.some(check => !check.passed)))
    assert.equal(h.activationInFlight.current, false)
  }
})

test('F-Freedom a wallet change cancels an in-flight preflight', async () => {
  const h = preflight()
  const pending = h.run(8)
  h.gate.cancel()
  await pending
  assert.ok(!h.calls.some(([name]) => name === 'activate'))
})

test('actual F-Freedom eligibility uses exact live USDT units at every level', () => {
  const levelPrices = { 1: '10', 2: '20', 3: '40', 4: '80', 5: '160', 6: '320', 7: '640', 8: '1280', 9: '2560', 10: '5120' }
  const build = fn(ff, 'buildEligibilityChecks', {
    ethers, levelPrices, isFounderRepFreeLevel: () => false,
    activationT: (_key, fallback) => fallback, isConnected: true, networkWarning: false,
    NETWORK_CONFIG: { chainName: 'Polygon Mainnet' }, isRegistered: true, canActivateLevel: () => true,
  })
  for (const level of Object.keys(levelPrices).map(Number)) {
    const required = ethers.parseUnits(levelPrices[level], 6)
    assert.equal(build(level, required).find(item => item.key === 'balance').passed, true)
    assert.equal(build(level, required - 1n).find(item => item.key === 'balance').passed, false)
    assert.equal(build(level, null).find(item => item.key === 'balance').passed, false)
  }
})

test('F-Freedom balance-read timeout is bounded, reports failure and clears its timer', async () => {
  let cleared = false
  const readBalance = fn(ff, 'readActivationBalance', {
    account: 'test', contracts: { usdt: { balanceOf: () => new Promise(() => {}) } },
    activationT: (_key, fallback) => fallback,
    window: { setTimeout: (callback, delay) => { assert.equal(delay, 20000); queueMicrotask(callback); return 1 }, clearTimeout: () => { cleared = true } },
  })
  await assert.rejects(readBalance(), /Unable to verify/)
  assert.equal(cleared, true)
})

test('Freedom Plus background refresh does not disable an already-ready level', () => {
  let expression
  babel.traverse(parse(cards), { JSXAttribute({ node }) {
    if (node.name.name === 'disabled' && node.value?.expression?.type === 'LogicalExpression') {
      const candidate = cards.slice(node.value.expression.start, node.value.expression.end)
      if (candidate.includes('ready')) expression = candidate
    }
  } })
  const context = { ready: true, loading: true, busy: '', networkReady: true }
  assert.equal(evaluate(expression, context), false)
  for (const override of [{ ready: false }, { busy: 'level-2' }, { networkReady: false }]) {
    assert.equal(evaluate(expression, { ...context, ...override }), true)
  }
})

test('Freedom Plus keeps confirmed levels through stale API refreshes, but honors fresh chain negatives', () => {
  let updater
  babel.traverse(parse(fp), { CallExpression({ node }) {
    if (node.callee.name === 'setData' && node.arguments[0]?.type === 'ArrowFunctionExpression') updater = fp.slice(node.arguments[0].start, node.arguments[0].end)
  } })
  const unavailable = { ok: false }
  const context = {
    apiData: { participant: { registered: false } }, levels: [{ level: 1, active: false }, { level: 2, active: false }],
    participantRead: { ok: true }, chainLevels: new Map(), chainRegistration: false, confirmedRegistration: null,
    ZERO: ethers.ZeroAddress, retainedRead, formatToken: String, normalizeMembership: value => value,
    usdt: unavailable, fgtAvailable: unavailable, fgtTotal: unavailable, fgtLocked: unavailable,
    fptAvailable: unavailable, fptTotal: unavailable, fptLocked: unavailable,
    fptrAvailable: unavailable, fptrTotal: unavailable, fptrLocked: unavailable, membershipRaw: unavailable,
  }
  const previous = { levels: [{ level: 1, active: true }, { level: 2, active: true }], chain: { registered: true } }
  const stale = evaluate(updater, context)(previous)
  assert.equal(stale.chain.registered, true)
  assert.equal(stale.levels[1].active, true)
  const fresh = evaluate(updater, { ...context, confirmedRegistration: false, chainLevels: new Map([[2, false]]) })(previous)
  assert.equal(fresh.levels[1].active, false)
  assert.equal(fresh.levels[0].active, false)
  assert.equal(fresh.chain.registered, false)
})
