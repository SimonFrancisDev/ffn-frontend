import test from 'node:test'
import assert from 'node:assert/strict'
import { readPlatformFinancialMetrics } from '../src/utils/platformFinancialMetrics.js'
import { createCommunitySummaryStore } from '../src/Services/communitySummaryStore.js'

const payload = { data: { public: { totalGeneratedVolume: '85838.00', systemChargeTotal: '8583.80',
  nftPoolAllocated: '6867.04', nftPoolDistributed: '4121.08', nftPoolLiveBalance: '2745.96', nftPoolBalanceVerified: true,
  operationsAllocated: '1716.76', operationsUtilized: '1109.00', operationsLiveBalance: '607.76', operationsBalanceVerified: true } } }
test('global money uses the same fields for public, program and Admin views', () => {
  assert.deepEqual(readPlatformFinancialMetrics(payload), { totalGenerated: '85838.00', systemCharge: '8583.80',
    nftAccumulated: '6867.04', nftDistributed: '4121.08', nftCurrent: '2745.96', operationsAccumulated: '1716.76', operationsDisbursed: '1109.00', operationsCurrent: '607.76' })
})
test('unknown does not become zero or use recipient earnings as generated volume', () => {
  const values = readPlatformFinancialMetrics({ data: { public: { totalGross: '999', operationsLiveBalance: '50' } } })
  assert.ok(Object.values(values).every(value => value === null))
  assert.equal(readPlatformFinancialMetrics({ data: { public: { totalGeneratedVolume: '0.00' } } }).totalGenerated, '0.00')
})
test('explicit unavailable vault balance beats a legacy alias', () => {
  assert.equal(readPlatformFinancialMetrics({ data: { public: { ...payload.data.public, devOperations: { currentBalance: null } } } }).operationsCurrent, null)
})
test('only one refresh timer exists; hidden pages are quiet and unmount cleans it up', async () => {
  let tick, timers = 0, cleared = 0, calls = 0, now = 0
  const events = new Map()
  const browser = { setInterval(fn) { tick = fn; timers++; return 1 }, clearInterval() { cleared++ }, addEventListener(name, fn) { events.set(name, fn) }, removeEventListener(name) { events.delete(name) } }
  const document = { hidden: false, addEventListener(name, fn) { events.set(name, fn) }, removeEventListener(name) { events.delete(name) } }
  const store = createCommunitySummaryStore(async () => { calls++; return payload }, { browser, document, now: () => now })
  const off1 = store.subscribe(() => {}), off2 = store.subscribe(() => {})
  assert.equal(timers, 1)
  await store.load()
  now = 30000; document.hidden = true; tick(); await Promise.resolve()
  assert.equal(calls, 1)
  document.hidden = false; events.get('visibilitychange')(); await store.load()
  assert.equal(calls, 2)
  off1(); assert.equal(cleared, 0)
  off2(); assert.equal(cleared, 1); assert.equal(events.size, 0)
})
