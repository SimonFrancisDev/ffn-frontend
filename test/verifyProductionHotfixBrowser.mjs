import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import babel from '@babel/core'
import { build } from 'esbuild'

const root = fileURLToPath(new URL('../', import.meta.url))
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || process.argv[2] || 'playwright')
const output = path.resolve(root, '../_ui-verification/production-hotfix-2026-12-03')
await mkdir(output, { recursive: true })
const parse = source => babel.parseSync(source, { configFile: false, babelrc: false, parserOpts: { plugins: ['jsx'] } })
const source = await readFile(path.join(root, 'src/Pages/Orbits/OrbitsPage.jsx'), 'utf8')
let members
babel.traverse(parse(source), { IfStatement({ node }) {
  if (node.test.left?.name === 'orbitCockpitTab' && node.test.right?.value === 'members') {
    const result = node.consequent.body.find(item => item.type === 'ReturnStatement').argument
    members = source.slice(result.start, result.end)
  }
} })
assert.ok(members, 'test must render the actual Members JSX, not a copy')
const serviceSource = await readFile(path.join(root, 'src/Services/freedomPlus.js'), 'utf8')
let levels
babel.traverse(parse(serviceSource), { VariableDeclarator({ node }) {
  if (node.id.name === 'FREEDOM_PLUS_LEVELS') levels = vm.runInNewContext(serviceSource.slice(node.init.start, node.init.end))
} })
const bundle = await build({
  entryPoints: [path.join(root, 'test/fixtures/productionHotfixBrowser.jsx')], bundle: true, write: false,
  outfile: 'fixture.js', format: 'esm', jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"development"', 'import.meta.env': '{}' },
  external: ['/images/*', '/assets/*'],
  plugins: [{ name: 'isolated-read-fixtures', setup(builder) {
    builder.onResolve({ filter: /^lucide-react$/ }, () => ({ path: 'icons', namespace: 'fixture-icons' }))
    builder.onLoad({ filter: /.*/, namespace: 'fixture-icons' }, () => ({
      resolveDir: root,
      contents: ['AlertTriangle', 'ArrowRight', 'Check', 'CheckCircle2', 'ChevronDown', 'ChevronUp', 'Coins', 'Copy', 'Lock', 'LockKeyhole', 'Network', 'RefreshCw', 'Star', 'User', 'Wallet', 'X', 'Zap'].map(name => {
        const filename = name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([a-z])([0-9])/gi, '$1-$2').toLowerCase()
        return `export {default as ${name}} from ${JSON.stringify(path.join(root, 'node_modules/lucide-react/dist/esm/icons', filename + '.js'))};`
      }).join('\n'),
    }))
    builder.onResolve({ filter: /Services\/freedomPlus$/ }, () => ({ path: 'config', namespace: 'fixture' }))
    builder.onResolve({ filter: /^fixture:actual-members$/ }, () => ({ path: 'members', namespace: 'fixture' }))
    builder.onLoad({ filter: /.*/, namespace: 'fixture' }, ({ path: name }) => ({
      loader: 'jsx', resolveDir: root,
      contents: name === 'config'
        ? `export const FREEDOM_PLUS_LEVELS = ${JSON.stringify(levels)}; export const tokenUnits = n => BigInt(n) * 1000000n; export const formatToken = n => String(Number(n || 0) / 1000000);`
        : `import {buildOrbitMembers} from './src/utils/orbitMembers.js';
          import OrbitParticipantDetails from './src/components/orbits/OrbitParticipantDetails.jsx';
          const openParticipantAccount = () => {};
          const orbitsT = (key, fallback, values={}) => fallback.replace(/{{(.*?)}}/g, (_, key) => values[key]);
          export default function Members(props) {
            const activeMembers = buildOrbitMembers(props);
            const resolvedMemberIds = Object.fromEntries(activeMembers.positions.map((p, i) => [p.occupant.toLowerCase(), 'FFN-TEST' + i]));
            const activeDownlines = activeMembers.downlines, activeSpillovers = activeMembers.others;
            return (${members});
          }`,
    }))
  } }],
})
console.log('Isolated fixture compiled; starting local browser checks.')
const js = bundle.outputFiles.find(file => file.path.endsWith('.js')).contents
const css = bundle.outputFiles.find(file => file.path.endsWith('.css')).contents
const server = createServer((request, response) => {
  if (request.url === '/fixture.js') { response.setHeader('Content-Type', 'text/javascript'); response.end(js); return }
  if (request.url === '/fixture.css') { response.setHeader('Content-Type', 'text/css'); response.end(css); return }
  if (request.url !== '/') { response.writeHead(404); response.end(); return }
  response.setHeader('Content-Type', 'text/html; charset=utf-8')
  response.end('<!doctype html><html data-theme="dark"><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/fixture.css"></head><body><div id="root"></div><script type="module" src="/fixture.js"></script></body></html>')
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
let browser
const errors = [], results = [], blocked = []
try {
  browser = await chromium.launch({ headless: true, channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' })
  for (const [width, height] of [[1440, 1000], [390, 844], [320, 740]]) {
    console.log(`Checking ${width}px viewport.`)
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
    page.on('pageerror', error => errors.push(error.message))
    await page.route('**/*', route => {
      if (new URL(route.request().url()).hostname !== '127.0.0.1') { blocked.push(new URL(route.request().url()).hostname); return route.abort() }
      return route.continue()
    })
    await page.goto(`http://127.0.0.1:${server.address().port}`, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.compact-level-card')
    for (const count of [0, 3, 4, 6, 8, 9, 11, 12, 14, 39]) {
      await page.getByLabel('Fixture positions').selectOption(String(count))
      await page.waitForFunction(n => document.querySelectorAll('.ffn-orbit-cockpit__list--members .ffn-orbit-cockpit__list-item').length === n, count)
      if (count) {
        const last = page.locator('.ffn-orbit-cockpit__list-item').last()
        await last.scrollIntoViewIfNeeded()
        assert.equal(await last.locator('span').last().textContent(), `Position ${count}`)
      }
    }
    await page.getByLabel('Fixture positions').selectOption('11')
    await page.getByLabel('Fixture cycle').selectOption('1')
    await page.waitForFunction(() => document.querySelectorAll('.ffn-orbit-cockpit__list-item').length === 39)
    assert.match(await page.locator('.ffn-orbit-cockpit__list-item').first().textContent(), /0066/)
    await page.getByLabel('Fixture cycle').selectOption('current')
    await page.waitForFunction(() => document.querySelectorAll('.ffn-orbit-cockpit__list-item').length === 11)
    for (const language of ['zh', 'en']) {
      await page.evaluate(language => window.fixtureLanguage(language), language)
      const first = page.locator('.compact-level-card').first()
      await first.locator('.compact-level-card__toggle').click()
      await page.waitForSelector('.compact-level-card__dropdown')
      assert.ok((await first.textContent()).includes(language === 'zh' ? '首次激活奖励' : 'First Activation Reward'))
      const issues = await page.evaluate(() => {
        const issues = []
        const nodes = document.querySelectorAll('.ffn-orbit-cockpit__list-item, .compact-level-card, .activation-hero__content, .activation-hero__visual')
        for (const node of nodes) {
          // The hero has a deliberately clipped ::after decoration extending 40px.
          // Check actual children there, not the pseudo-element's scroll extent.
          if (node.matches('.activation-hero__content')) {
            const bounds = node.getBoundingClientRect()
            for (const child of node.children) {
              const box = child.getBoundingClientRect()
              if (box.right > bounds.right + 2 || box.left < bounds.left - 2 || child.scrollWidth > child.clientWidth + 2) issues.push('hero content overflow')
            }
          } else if (node.scrollWidth > node.clientWidth + 2) issues.push(node.className + ': overflow ' + node.scrollWidth + '/' + node.clientWidth)
        }
        if (document.documentElement.scrollWidth > innerWidth + 2) issues.push('page overflow')
        for (const node of document.querySelectorAll('.level-orbit-preview__stage, .activation-level-price-token')) {
          const bounds = node.getBoundingClientRect(), parent = node.parentElement.getBoundingClientRect()
          if (bounds.right > parent.right + 2 || bounds.left < parent.left - 2 || node.scrollWidth > node.clientWidth + 2) issues.push(node.className + ': clipped')
        }
        for (const row of document.querySelectorAll('.ffn-orbit-cockpit__list-item')) {
          const left = row.querySelector('strong').getBoundingClientRect(), right = row.lastElementChild.getBoundingClientRect()
          if (left.right > right.left + 1 && left.bottom > right.top + 1 && right.bottom > left.top + 1) issues.push('member text overlap')
        }
        return issues
      })
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.screenshot({ path: path.join(output, `hotfix-${width}-${language}.png`), fullPage: true })
      if (issues.length) {
        const overflowing = await page.locator('.activation-hero__content').evaluate(node =>
          [...node.querySelectorAll('*')].filter(child => child.scrollWidth > child.clientWidth + 2)
            .map(child => ({ tag: child.tagName, className: child.className, width: child.clientWidth, scroll: child.scrollWidth, text: child.textContent?.slice(0, 100) })))
        console.log(JSON.stringify(overflowing))
      }
      assert.deepEqual(issues, [], `${width}px ${language}`)
      await first.locator('.compact-level-card__toggle').click()
      results.push({ width, language, memberCounts: [0, 3, 4, 6, 8, 9, 11, 12, 14, 39], historicalCycle: 'passed', overflow: false })
    }
    for (const state of ['wrong-network', 'loading', 'unavailable', 'disconnected']) {
      await page.evaluate(state => window.fixtureState(state), state)
      await page.waitForTimeout(80)
      if (state === 'wrong-network') assert.equal(await page.locator('button.activate-btn:not([disabled])').count(), 0)
      else assert.equal(await page.locator('.compact-level-card').count(), 0)
    }
    await page.close()
  }
  assert.deepEqual(errors, [])
  await writeFile(path.join(output, 'results.json'), JSON.stringify({ results, errors, blocked, externalRpcRequests: 0, note: 'Isolated actual Members JSX and actual activation component; synthetic identities, no wallet or backend connections.' }, null, 2))
  console.log(JSON.stringify({ passed: results.length, screenshots: output, errors, blocked }))
} finally {
  await browser?.close()
  await new Promise(resolve => server.close(resolve))
}
