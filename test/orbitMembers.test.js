import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildOrbitMembers } from '../src/utils/orbitMembers.js'

const owner = '0x0000000000000000000000000000000000000001'
const rows = count => Array.from({ length: count }, (_, i) => ({ number: i + 1, occupant: 'wallet-' + i, referrer: owner }))
for (const count of [0, 4, 8, 9, 11, 12, 14, 39]) {
  test(`all ${count} occupied positions remain accessible`, () => {
    const result = buildOrbitMembers({ owner, currentPositions: rows(count) })
    assert.equal(result.positions.length, count)
    assert.equal(result.downlines.length, count)
  })
}
test('historical selections never silently use current members', () => {
  const current = rows(3), historical = rows(12)
  assert.equal(buildOrbitMembers({ owner, currentPositions: current, cycle: '1', history: { 1: historical } }).positions.length, 12)
  assert.equal(buildOrbitMembers({ owner, currentPositions: current, cycle: '2', history: { 1: historical } }).positions.length, 0)
  assert.equal(buildOrbitMembers({ owner, currentPositions: current, cycle: 'current', history: { 1: historical } }).positions.length, 3)
})
test('preserves repeated wallets in distinct slots, filters empty slots and sorts without mutation', () => {
  const input = [{ number: 25, occupant: 'same' }, { number: 8, occupant: null },
    { number: 16, occupant: 'same' }, { number: 1, occupant: owner, referrer: 'other' },
    { number: 2, occupant: '0x0000000000000000000000000000000000000000' }]
  const original = structuredClone(input)
  const result = buildOrbitMembers({ owner, currentPositions: input })
  assert.deepEqual(result.positions.map(p => p.number), [1, 16, 25])
  assert.equal(result.others.length, 2)
  assert.deepEqual(input, original)
})
test('the actual cockpit renders the complete selected-cycle list', () => {
  const source = readFileSync(new URL('../src/Pages/Orbits/OrbitsPage.jsx', import.meta.url), 'utf8')
  assert.match(source, /cycle: activeCycleSelection/)
  assert.match(source, /history: cycleHistoryData\[activeLevelNumber\]/)
  assert.match(source, /activeMembers\.positions\.map/)
  assert.doesNotMatch(source, /\[\.\.\.activeDownlines, \.\.\.activeSpillovers\]\.slice/)
})
