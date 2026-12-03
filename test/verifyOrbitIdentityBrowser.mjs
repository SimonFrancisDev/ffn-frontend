import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import babel from '@babel/core'
import vm from 'node:vm'

const root = fileURLToPath(new URL('../', import.meta.url))
const require = createRequire(import.meta.url)
const { chromium } = require(process.argv[2] || 'playwright')
const output = path.resolve(root, '../_ui-verification/orbit-identity-nft-access-2026-12-03')
await mkdir(output, { recursive: true })
const source = await readFile(path.join(root, 'src/Services/freedomPlus.js'), 'utf8')
let levels
babel.traverse(babel.parseSync(source, { configFile: false, babelrc: false }), { VariableDeclarator({ node }) {
  if (node.id.name === 'FREEDOM_PLUS_LEVELS') levels = vm.runInNewContext(source.slice(node.init.start, node.init.end))
} })
const bundle = await build({
  entryPoints: [path.join(root, 'test/fixtures/orbitIdentityBrowser.jsx')], bundle: true, write: false,
  outfile: 'fixture.js', format: 'esm', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"development"' },
  external: ['/images/*', '/assets/*'],
  plugins: [{ name: 'isolated-fixtures', setup(builder) {
    builder.onResolve({ filter: /Services\/freedomPlus$/ }, () => ({ path: 'config', namespace: 'fixture' }))
    builder.onResolve({ filter: /constants\/addresses$/ }, () => ({ path: 'network', namespace: 'fixture' }))
    builder.onResolve({ filter: /^\.\/NftPoolSummary$/ }, () => ({ path: 'pool', namespace: 'fixture' }))
    builder.onLoad({ filter: /.*/, namespace: 'fixture' }, ({ path: name }) => ({ loader: 'jsx', resolveDir: root,
      contents: name === 'config' ? `export const FREEDOM_PLUS_LEVELS = ${JSON.stringify(levels)}; export const formatToken = n => String(Number(n || 0) / 1000000);`
        : name === 'network' ? `export const NETWORK_CONFIG = {blockExplorerUrls:['https://polygonscan.com']};`
        : `import {useEffect} from 'react'; export default function Pool(){useEffect(()=>{window.poolMounts=(window.poolMounts||0)+1},[]);return <p>Fixture pool: $123.45</p>}`,
    }))
  } }],
})
console.log('Identity/NFT isolated fixture compiled.')
const js = bundle.outputFiles.find(f => f.path.endsWith('.js')).contents
const css = bundle.outputFiles.find(f => f.path.endsWith('.css')).contents
const preview = '<!doctype html><html data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FFN isolated orbit preview</title><style>'
  + new TextDecoder().decode(css) + '</style></head><body><p style="padding:12px;color:#ddd;background:#18232d">Local test preview. Synthetic wallets only; no production connection.</p><div id="root"></div><script type="module">'
  + new TextDecoder().decode(js).replace(/<\/script/gi, '<\\/script') + '</script></body></html>'
await writeFile(path.join(output, 'preview.html'), preview)
if (process.argv.includes('--preview-only')) {
  console.log('Isolated offline preview: ' + path.join(output, 'preview.html'))
  process.exit(0)
}
const server = createServer((request, response) => {
  if (request.url === '/fixture.js') { response.setHeader('Content-Type', 'text/javascript'); return response.end(js) }
  if (request.url === '/fixture.css') { response.setHeader('Content-Type', 'text/css'); return response.end(css) }
  if (request.url !== '/') { response.writeHead(404); return response.end() }
  response.setHeader('Content-Type', 'text/html; charset=utf-8')
  response.end('<!doctype html><html data-theme="dark"><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/fixture.css"></head><body><div id="root"></div><script type="module" src="/fixture.js"></script></body></html>')
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
let browser
const errors = [], external = [], results = []
try {
  browser = await chromium.launch({ headless: true, channel: 'chrome' })
  for (const width of [1440, 390, 320]) {
    console.log(`Checking identity/copy/NFT access at ${width}px.`)
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', hasTouch: width < 500 })
    const page = await context.newPage()
    page.on('pageerror', e => errors.push(e.message))
    await page.route('**/*', route => {
      if (new URL(route.request().url()).hostname !== '127.0.0.1') { external.push(route.request().resourceType()); return route.abort() }
      return route.continue()
    })
    await page.addInitScript(() => {
      window.copied = []
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { if (window.failCopy) throw new Error('Denied'); window.copied.push(text) } } })
      document.execCommand = () => false
    })
    await page.goto(`http://127.0.0.1:${server.address().port}`, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.fp-orbit-node')
    assert.equal(await page.locator('.fp-orbit-node.is-filled .lucide-lock-keyhole').count(), 0)
    for (const access of ['guest', 'disconnected', 'unknown', 'loading', 'wrong-network']) {
      await page.evaluate(value => window.fixtureAccess(value), access)
      await page.waitForTimeout(40)
      assert.equal(await page.locator('[data-testid="nft-pool"]').textContent(), '')
      assert.equal(await page.evaluate(() => window.poolMounts || 0), 0)
    }
    await page.evaluate(() => window.fixtureAccess('registered'))
    await page.waitForFunction(() => window.poolMounts === 1)
    await page.evaluate(() => window.fixtureAccess('guest'))
    await page.waitForFunction(() => !document.querySelector('[data-testid="nft-pool"]').textContent)
    for (const language of ['en', 'zh']) {
      console.log(`Checking ${width}px ${language}.`)
      await page.evaluate(lng => window.fixtureLanguage(lng), language)
      const first = page.locator('.fp-orbit-node').first()
      await page.mouse.move(0, 0)
      await page.keyboard.press('Tab')
      await first.focus()
      await page.locator('.orbit-identity-popover').waitFor()
      await page.keyboard.press('Escape')
      await page.locator('.orbit-identity-popover').waitFor({ state: 'detached' })
      await first.scrollIntoViewIfNeeded()
      await first.hover()
      const popup = page.locator('.orbit-identity-popover')
      await popup.waitFor()
      await popup.hover()
      await page.waitForTimeout(350)
      assert.equal(await popup.isVisible(), true, 'hover panel must remain usable for copying')
      const address = '0x' + '2'.padStart(40, '0')
      assert.ok((await popup.textContent()).includes(address))
      await popup.locator('.orbit-copy-value__button').first().click()
      await popup.locator('.orbit-copy-value__button').last().click()
      assert.deepEqual(await page.evaluate(() => window.copied.slice(-2)), ['FFN-TEST2', address])
      const layout = await popup.evaluate(node => {
        const box = node.getBoundingClientRect()
        return { left: box.left, right: box.right, bottom: box.bottom, overflow: node.scrollWidth > node.clientWidth + 1,
          textOverflow: [...node.querySelectorAll('.orbit-copy-value__text')].some(n => n.scrollWidth > n.clientWidth + 1) }
      })
      assert.ok(layout.left >= 0 && layout.right <= width + 1 && layout.bottom <= 900)
      assert.equal(layout.overflow || layout.textOverflow, false)
      await page.screenshot({ path: path.join(output, `identity-${width}-${language}.png`) })
      await page.keyboard.press('Escape')
      await popup.waitFor({ state: 'detached' })
      if (width < 500) await first.tap()
      else await first.click()
      const modal = page.locator('.fp-position-modal')
      await modal.waitFor()
      assert.ok((await modal.textContent()).includes(address))
      assert.ok((await modal.textContent()).includes('FFN-TEST2'))
      assert.match(await modal.locator('.fp-position-proof').getAttribute('href'), /^https:\/\/polygonscan.com\/tx\//)
      await modal.locator('.orbit-participant-details .orbit-copy-value__button').last().click()
      assert.equal(await page.evaluate(() => window.copied.at(-1)), address)
      await page.evaluate(() => { window.failCopy = true })
      await modal.locator('.orbit-copy-value__button').first().click()
      await page.waitForFunction(() => document.querySelector('.fp-position-modal .orbit-copy-value__status')?.textContent.includes('copy') || document.querySelector('.fp-position-modal .orbit-copy-value__status')?.textContent.includes('失败'))
      await page.evaluate(() => { window.failCopy = false })
      await page.screenshot({ path: path.join(output, `modal-${width}-${language}.png`) })
      const overflow = await modal.evaluate(node => [...node.querySelectorAll('.orbit-copy-value, .orbit-copy-value__text')].some(n => n.scrollWidth > n.clientWidth + 1))
      assert.equal(overflow, false, 'full wallet text must fit in the details modal')
      await page.keyboard.press('Escape')
      await modal.waitFor({ state: 'detached' })
      results.push({ width, language, copy: 'passed', hover: 'passed', modal: 'passed', guestVisibility: 'passed' })
    }
    for (let level = 1; level <= 7; level++) {
      await page.evaluate(level => window.fixtureLevel(level), level)
      await page.waitForFunction(count => document.querySelectorAll('.fp-orbit-node').length === count, levels[level - 1].positions)
    }
    await context.close()
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(external, [])
  await writeFile(path.join(output, 'results.json'), JSON.stringify({ results, errors, external, note: 'Actual identity, orbit and gate components; mocked identities, network configuration and pool. No production traffic.' }, null, 2))
  console.log(JSON.stringify({ passed: results.length, errors, external, output }))
} finally {
  await browser?.close()
  await new Promise(resolve => server.close(resolve))
}
