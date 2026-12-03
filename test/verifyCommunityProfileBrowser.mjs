import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { mkdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { build } from 'esbuild'

const root = fileURLToPath(new URL('../', import.meta.url))
const require = createRequire(import.meta.url)
const { chromium } = require(process.argv[2] || 'playwright')
const connected = '0x0000000000000000000000000000000000000001'
const id1 = '0xCE38722a72c9099D9237897E18B0cfb6D51c4470'
const member = '0x0000000000000000000000000000000000000002'
const locked = '0x0000000000000000000000000000000000000003'
const output = path.resolve(root, '../_ui-verification/community-profile')
await mkdir(output, { recursive: true })
// Keep the actual search, router, account, privacy and visitor-context code.
// Wallet access and unrelated media/charts are replaced only in this fixture.
const stubs = {
  'hooks/useWallet': `export const useWallet = () => ({ account: '${connected}', isConnected: true, balance: '0', connect() { throw new Error('Unexpected wallet request') } })`,
  'Services/web3': "export const web3Service = { getEip1193Provider() { throw new Error('Unexpected signing request') } }",
  'constants/addresses': 'export const NETWORK_CONFIG = { chainName: "Polygon Mainnet", chainId: "0x89" }; export const CONTRACT_ADDRESSES = {}',
  'Services/freedomPlus': 'export const FREEDOM_PLUS_LEVELS = []; export const freedomPlusApi = {}',
  'community/OfficialVideoSection': 'export default function Video() { return null }',
  'charts/InstitutionalCharts': 'export function ParticipantGrowthChart() { return null }',
}
const bundle = await build({
  entryPoints: [path.join(root, 'test/fixtures/communityProfileBrowser.jsx')], bundle: true,
  write: false, format: 'esm', outfile: 'profile.js', jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"development"', 'import.meta.env': '{"VITE_API_BASE_URL":"","PROD":false}' },
  external: ['/images/*', '/assets/*'],
  plugins: [{ name: 'profile-fixture', setup(builder) {
    builder.onResolve({ filter: /useWallet$|Services\/web3$|\.\/web3$|constants\/addresses$|Services\/freedomPlus$|OfficialVideoSection$|InstitutionalCharts$/ }, args => {
      const normalized = path.resolve(args.resolveDir, args.path).replaceAll('\\', '/')
      const key = Object.keys(stubs).find(key => normalized.endsWith(key))
      return key ? { path: key, namespace: 'profile-fixture' } : undefined
    })
    builder.onLoad({ filter: /.*/, namespace: 'profile-fixture' }, args => ({ contents: stubs[args.path], loader: 'js' }))
  } }],
})
const js = bundle.outputFiles.find(file => file.path.endsWith('.js')).contents
const css = bundle.outputFiles.find(file => file.path.endsWith('.css'))?.contents || ''
const publicRoot = path.join(root, 'public')
const server = createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname
  if (pathname === '/profile.js') { res.setHeader('Content-Type', 'text/javascript'); res.end(js); return }
  if (pathname === '/profile.css') { res.setHeader('Content-Type', 'text/css'); res.end(css); return }
  if (pathname.startsWith('/images/')) {
    const target = path.resolve(publicRoot, '.' + pathname)
    if (target.startsWith(publicRoot + path.sep)) {
      try { res.setHeader('Content-Type', 'image/png'); res.end(await readFile(target)); return } catch { /* unavailable fixture asset */ }
    }
    res.writeHead(404); res.end(); return
  }
  res.setHeader('Content-Type', 'text/html')
  res.end('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/profile.css"></head><body><div id="root"></div><script type="module" src="/profile.js"></script></body></html>')
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
let browser
try {
  browser = await chromium.launch({ headless: true, channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge' })
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 960 }, reducedMotion: 'reduce' })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    let scenario = 'normal'
    let releaseLookup
    let lookupStarted
    const summaryRequests = []
    await page.route('**/*', async route => {
      const url = new URL(route.request().url())
      if (url.hostname !== '127.0.0.1') return route.abort()
      if (!url.pathname.startsWith('/api/')) return route.continue()
      assert.equal(route.request().method(), 'GET', 'no writes or signing in visitor search')
      let payload = { ok: true, data: {} }
      let status = 200
      if (url.pathname.startsWith('/api/referral/resolve/')) {
        if (scenario === 'slow') await new Promise(resolve => { releaseLookup = resolve; lookupStarted() })
        if (scenario === 'missing') { status = 404; payload = { success: false, message: 'Referral ID not found.' } }
        else if (scenario === 'error') { status = 503; payload = { success: false, message: 'Member lookup unavailable.' } }
        else payload = { success: true, walletAddress: member, shortCode: 'FFN-MEMBER' }
      } else if (url.pathname.endsWith('/summary') && url.pathname.includes('/api/orbits/')) {
        const address = url.pathname.split('/')[3]
        summaryRequests.push(address)
        payload.data = address.toLowerCase() === locked.toLowerCase()
          ? { isLocked: true, message: 'This profile is locked.' }
          : { address, isRegistered: true, earnings: { highestLevel: 3 }, tokens: {} }
      } else if (url.pathname.startsWith('/api/referral/code/')) {
        payload = { success: true, shortCode: 'FFN-MEMBER', referralLink: 'http://localhost/ref/FFN-MEMBER' }
      } else if (url.pathname.includes('/member/') && url.pathname.endsWith('/summary')) payload.data = { isRegistered: true }
      else if (url.pathname.startsWith('/api/profile-privacy/')) payload.data = { isLocked: false }
      return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(payload) })
    })
    const home = `http://127.0.0.1:${server.address().port}/community`
    const openSearch = async () => {
      await page.goto(home, { waitUntil: 'domcontentloaded' })
      await page.getByRole('button', { name: 'Search for any member of the community' }).click()
      await page.getByPlaceholder('Wallet address, FFN ID, or referral link').waitFor()
    }
    for (const [input, expected] of [[id1, id1], ['FFN-MEMBER', member], ['https://www.finfreedomnetwork.io/ref/FFN-MEMBER', member], [locked, locked]]) {
      await openSearch()
      await page.getByPlaceholder('Wallet address, FFN ID, or referral link').fill(input)
      await page.getByRole('button', { name: 'View Profile', exact: true }).click()
      await page.waitForURL('**/account')
      await page.waitForFunction(() => document.querySelector('.account-page'))
      const state = JSON.parse(await page.locator('#profile-test-state').textContent())
      assert.equal(state.subjectAddress.toLowerCase(), expected.toLowerCase())
      assert.equal(state.connectedAddress, connected)
      assert.equal(state.canTransact, false)
      assert.equal(state.mode, 'visitor')
      assert.equal(state.state.ffnInternalNavigation, true)
      assert.equal(await page.getByText('Community profile loaded.', { exact: true }).count(), 0)
      if (expected === locked) {
        await page.getByRole('heading', { name: 'Profile Locked' }).waitFor()
        assert.equal(await page.locator('.referral-engine').count(), 0)
      } else {
        await page.getByText('Registered Member', { exact: true }).waitFor()
        assert.ok(summaryRequests.some(address => address.toLowerCase() === expected.toLowerCase()))
      }
      if (input === id1) await page.screenshot({ path: path.join(output, `account-${width}.png`) })
      await page.getByRole('button', { name: 'Return to My Account', exact: true }).first().click()
      await page.waitForFunction(address => JSON.parse(document.querySelector('#profile-test-state').textContent).subjectAddress === address, connected)
      console.log(`PASS ${width}px lookup ${input}`)
    }
    for (const mode of ['missing', 'error']) {
      scenario = mode
      await openSearch()
      await page.getByPlaceholder('Wallet address, FFN ID, or referral link').fill('FFN-MISSING')
      await page.getByRole('button', { name: 'View Profile', exact: true }).click()
      await page.locator('.community-profile-switcher__error').waitFor()
      assert.equal(new URL(page.url()).pathname, '/community')
      assert.equal(JSON.parse(await page.locator('#profile-test-state').textContent()).mode, 'self')
    }
    scenario = 'slow'
    const started = new Promise(resolve => { lookupStarted = resolve })
    await openSearch()
    await page.getByPlaceholder('Wallet address, FFN ID, or referral link').fill('FFN-MEMBER')
    await page.getByRole('button', { name: 'View Profile', exact: true }).click()
    await started
    await page.keyboard.press('Escape')
    await page.locator('.community-profile-switcher__input').waitFor({ state: 'detached' })
    releaseLookup()
    await page.waitForTimeout(300)
    assert.equal(new URL(page.url()).pathname, '/community')
    assert.deepEqual(errors, [])
    await page.close()
    console.log(`PASS ${width}px: address/ID/link navigation, visitor identity, real Account reads, locked profile, own-account return, lookup errors and cancellation`)
  }
} finally {
  await browser?.close()
  await new Promise(resolve => server.close(resolve))
}
