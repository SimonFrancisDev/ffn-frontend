import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFileSync } from 'node:fs'
import babel from '@babel/core'

const source = readFileSync(new URL('../src/Pages/Dashboard/DashboardPage.jsx', import.meta.url), 'utf8')
const ast = babel.parseSync(source, { configFile: false, babelrc: false, parserOpts: { plugins: ['jsx'] } })
const nodes = {}
babel.traverse(ast, {
  FunctionDeclaration(path) { if (path.node.id.name === 'buildGlobalMetrics') nodes.mapper = path.node },
  VariableDeclarator(path) { if (path.node.id.name === 'fetchCommunitySummary') nodes.loader = path.node.init.arguments[0] },
})
const summary = { data: { public: { generatedGross: '81570.00', nftPoolAllocated: '6559.84', operationsAllocated: '1639.96', currentEscrowLocked: '120.00' } } }
const stats = { data: { generatedGross: '73795.20', totalReceipts: 42 } }
function deferred() { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no }); return { promise, resolve, reject } }
for (const last of ['stats', 'summary']) {
  test(`financial state remains canonical when ${last} finishes last`, async () => {
    const requests = { stats: deferred(), summary: deferred() }
    let state = {}, commits = 0
    const context = vm.createContext({
      communityRequestRef: { current: 0 },
      fetchJson: path => requests[path.endsWith('summary') ? 'summary' : 'stats'].promise,
      setPublicSummary() {}, setTotalParticipants() {}, setIndexedTreasury() {},
      setCommunityStats(update) { state = update(state); commits++ },
    })
    context.buildGlobalMetrics = vm.runInContext(`(${source.slice(nodes.mapper.start, nodes.mapper.end)})`, context)
    const run = vm.runInContext(`(${source.slice(nodes.loader.start, nodes.loader.end)})`, context)
    const promise = run()
    requests[last === 'stats' ? 'summary' : 'stats'].resolve(last === 'stats' ? summary : stats)
    await Promise.resolve()
    assert.equal(commits, 0)
    requests[last].resolve(last === 'stats' ? stats : summary)
    await promise
    assert.equal(commits, 1)
    assert.equal(state.generatedGross, '81570.00')
    assert.equal(state.operationsAllocated, '1639.96')
    assert.equal(state.currentEscrowLocked, '120.00')
    assert.equal(state.totalReceipts, 42)
  })
}
test('only one loader owns financial state and FP charge card binds to charges', () => {
  assert.doesNotMatch(source, /const fetchCommunityStats =/)
  assert.match(source, /value=\{isFreedomPlus \? communityStats\.systemChargeTotal : indexedTreasury\.currentEscrowLocked\}/)
  assert.match(source, /<DashboardView key=\{identity\} program=\{program\}/)
})

function harness(fetchJson) {
  let state = { generatedGross: '123.00' }, commits = 0
  const context = vm.createContext({
    communityRequestRef: { current: 0 }, fetchJson,
    setPublicSummary() {}, setTotalParticipants() {}, setIndexedTreasury() {},
    setCommunityStats(update) { state = update(state); commits++ },
  })
  context.buildGlobalMetrics = vm.runInContext(`(${source.slice(nodes.mapper.start, nodes.mapper.end)})`, context)
  return { run: vm.runInContext(`(${source.slice(nodes.loader.start, nodes.loader.end)})`, context), state: () => state, commits: () => commits }
}

test('stats failure does not erase verified financial summary', async () => {
  const h = harness(path => path.endsWith('summary') ? Promise.resolve(summary) : Promise.reject(new Error('unavailable')))
  await h.run()
  assert.equal(h.state().generatedGross, '81570.00')
  assert.equal(h.state().operationsAllocated, '1639.96')
})

test('failed or missing summary cannot substitute receipt earnings or artificial zeros', async () => {
  for (const response of [null, { data: {} }, new Error('unavailable')]) {
    const h = harness(path => path.endsWith('stats') ? Promise.resolve(stats) : response instanceof Error ? Promise.reject(response) : Promise.resolve(response))
    await assert.rejects(h.run())
    assert.equal(h.commits(), 0)
    assert.equal(h.state().generatedGross, '123.00')
  }
})

test('legitimate zero totals are not replaced by earnings fallback', async () => {
  const h = harness(path => Promise.resolve(path.endsWith('summary') ? { data: { public: { generatedGross: '0.00', operationsAllocated: '0.00' } } } : stats))
  await h.run()
  assert.equal(h.state().generatedGross, '0.00')
  assert.equal(h.state().operationsAllocated, '0.00')
})

test('an older overlapping refresh cannot replace the newer financial summary', async () => {
  const first = deferred(), second = deferred()
  let count = 0
  const h = harness(path => path.endsWith('stats') ? Promise.resolve(stats) : (++count === 1 ? first.promise : second.promise))
  const older = h.run(), newer = h.run()
  second.resolve(summary)
  await newer
  first.resolve({ data: { public: { generatedGross: '1.00' } } })
  await older
  assert.equal(h.commits(), 1)
  assert.equal(h.state().generatedGross, '81570.00')
})
