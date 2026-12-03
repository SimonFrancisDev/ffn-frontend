import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { transformSync } from 'esbuild'
import { canShowNftBalances } from '../src/utils/nftVisibility.js'

const require = createRequire(import.meta.url)
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8')
function compile(file, mocks) {
  const code = transformSync(read(file), { loader: 'jsx', format: 'cjs', jsx: 'automatic' }).code
  const module = { exports: {} }
  new Function('require', 'module', 'exports', code)(name => Object.hasOwn(mocks, name) ? mocks[name] : require(name), module, module.exports)
  return module.exports
}
const translate = (_key, { defaultValue, ...values } = {}) => defaultValue?.replace(/{{(\w+)}}/g, (_, key) => values[key])
const { default: Identity } = compile('src/components/orbits/OrbitParticipantDetails.jsx', {
  'react-i18next': { useTranslation: () => ({ t: translate }) },
  '../../utils/clipboard': { copyText: async () => true }, './OrbitParticipantDetails.css': {},
})
const address = '0x25Ec6900cA5962653DA51BCB0c8A92d475a565bb'
const render = props => renderToStaticMarkup(createElement(Identity, props))
test('identities render the complete wallet and ID, with distinct copy controls', () => {
  const html = render({ address, referralId: 'FFN-EXAMPLE', onOpen: () => {} })
  assert.ok(html.includes(address))
  assert.ok(html.includes('FFN-EXAMPLE'))
  assert.match(html, /aria-label="Copy Wallet address"/)
  assert.match(html, /aria-label="Copy User ID"/)
  assert.doesNotMatch(html, /\.\.\.|\*\*\*/)
})
test('an unresolved ID is not fabricated or copied as a placeholder', () => {
  const html = render({ address })
  assert.ok(html.includes(address))
  assert.match(html, /Unavailable/)
  assert.doesNotMatch(html, /aria-label="Copy User ID"/)
})
test('empty, invalid and zero wallets have no participant identity controls', () => {
  for (const address of [undefined, '', 'invalid', '0x' + '0'.repeat(40)]) assert.equal(render({ address }), '')
})
const registered = { account: address, isConnected: true, registered: true, networkReady: true, loading: false }
test('F-Freedom registration alone permits NFT balances; FP activation and NFT minting are not required', () => {
  assert.equal(canShowNftBalances(registered), true)
})
for (const [key, value] of [['account', null], ['isConnected', false], ['registered', false], ['registered', undefined], ['registered', 'false'], ['networkReady', false], ['loading', true]]) {
  test(`NFT balances fail closed for ${key}=${value}`, () => assert.equal(canShowNftBalances({ ...registered, [key]: value }), false))
}
test('guest gating never mounts the pool component, even with a cached summary', () => {
  let mounts = 0
  const { default: Pool } = compile('src/components/metrics/RegisteredNftPoolSummary.jsx', {
    './NftPoolSummary': { __esModule: true, default: () => { mounts++; return createElement('span', null, 'POOL 123.45') } },
  })
  for (const allowed of [false, undefined]) assert.equal(renderToStaticMarkup(createElement(Pool, { allowed })), '')
  assert.equal(mounts, 0)
  assert.match(renderToStaticMarkup(createElement(Pool, { allowed: true })), /POOL 123.45/)
  assert.equal(mounts, 1)
})
test('all NFT entry paths use the same gate and account changes remount wallet state', () => {
  const page = read('src/Pages/FreedomPlus/FreedomPlusPage.jsx')
  assert.match(page, /registered: gateway\.registered/)
  assert.match(page, /key=\{account\?\.toLowerCase\(\) \|\| 'disconnected'\}/)
  assert.match(page, /showBalances=\{showNftBalances\}/)
  assert.match(page, /tab === 'rewards' && showNftBalances &&/)
  assert.match(page, /tab === 'membership' && showNftBalances &&/)
  assert.match(page, /\(!isNftView \|\| showNftBalances\)/)
  assert.doesNotMatch(page, /<NftPoolSummary/)
  const overview = read('src/Pages/FreedomPlus/FreedomNftOverview.jsx')
  assert.match(overview, /showBalances=false/)
  assert.match(overview, /<RegisteredNftPoolSummary allowed=\{showBalances\}/)
  assert.match(overview, /showBalances&&membershipVerified&&membership\.tier>0/)
})
test('both orbit renderers attach identities and the focused modal uses the configured explorer', () => {
  for (const file of ['src/Pages/Orbits/OrbitsPage.jsx', 'src/Pages/FreedomPlus/FreedomPlusOrbit.jsx']) {
    assert.match(read(file), /<OrbitIdentityTrigger/)
  }
  const focused = read('src/Pages/FreedomPlus/FreedomPlusFocusedOrbit.jsx')
  assert.match(focused, /<OrbitParticipantDetails/)
  assert.match(focused, /NETWORK_CONFIG\.blockExplorerUrls\[0\]/)
  assert.doesNotMatch(focused, /amoy\.polygonscan/)
  assert.doesNotMatch(read('src/Pages/FreedomPlus/FreedomPlusOrbit.jsx'), /LockKeyhole/)
})
