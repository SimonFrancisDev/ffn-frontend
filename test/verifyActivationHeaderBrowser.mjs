import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import babel from '@babel/core'
import { build } from 'esbuild'

const root = fileURLToPath(new URL('../', import.meta.url))
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || process.argv[2] || 'playwright')
const baseline = process.argv.includes('--baseline')
const output = path.resolve(root, '../_ui-verification/activation-header-2026-12-03', `${baseline ? 'before' : 'after'}-${Date.now()}`)
await mkdir(output, { recursive: true })
const parse = source => babel.parseSync(source, { configFile: false, babelrc: false, parserOpts: { plugins: ['jsx'] } })
const source = await readFile(path.join(root, 'src/Pages/ActivationCenter/ActivationCenterPage.jsx'), 'utf8')
let component, levels
babel.traverse(parse(source), { VariableDeclarator({ node }) {
  if (node.id.name === 'ActivationCenterPage') component = node.init
} })
const body = component.body.body
const main = body.find(node => node.type === 'ReturnStatement').argument
const cards = main.children.find(node => node.type === 'JSXElement' && node.openingElement.attributes.some(attr => attr.name?.name === 'className' && attr.value?.value?.startsWith('activation-levels ')))
const connected = source.slice(main.start, cards.start) + '</section>'
const disconnected = body.find(node => node.type === 'IfStatement' && node.test.type === 'UnaryExpression' && node.test.argument?.name === 'isConnected').consequent.body[0].argument
const helpers = ['ReferralCard', 'ReferralInvitationCard'].map(name => {
  const node = body.find(node => node.type === 'VariableDeclaration' && node.declarations[0].id.name === name)
  assert.ok(node, `Actual ${name} markup must exist`)
  return source.slice(node.start, node.end)
}).join('\n')
const services = await readFile(path.join(root, 'src/Services/freedomPlus.js'), 'utf8')
babel.traverse(parse(services), { VariableDeclarator({ node }) {
  if (node.id.name === 'FREEDOM_PLUS_LEVELS') levels = vm.runInNewContext(services.slice(node.init.start, node.init.end))
} })
const header = `
  import {useTranslation} from 'react-i18next';
  import {FaLock,FaShare,FaCopy,FaSyncAlt,FaCheckCircle,FaInfoCircle,FaExclamationTriangle} from 'react-icons/fa';
  import {LevelProgressionTrack} from './src/components/charts/InstitutionalCharts.jsx';
  import './src/Pages/ActivationCenter/ActivationCenterPage.css';
  export default function FFreedomHeader({state}) {
    const {t} = useTranslation();
    const activationT=(key,fallback,options)=>t('activationCenterPage.'+key,fallback,options);
    const noop=()=>{}, connect=noop, copyReferralId=noop, copyReferralLink=noop, fetchMyReferralCode=noop, switchToSelf=noop;
    const wallet='0x0000000000000000000000000000000000000001', isRegistered=state!=='unregistered';
    const isOwnSpace=state!=='error', networkWarning=state==='error', contractsError='', viewer=wallet;
    const formatViewerAddress=()=>wallet, NETWORK_CONFIG={chainName:'Polygon Mainnet',blockExplorerUrls:['https://polygonscan.com/']};
    const txStatus={error:state==='error'?'Transaction could not be completed for '+wallet:''};
    const referralAccessLoading=false,myShortCode='FFN-TEST01', referredByCode='FFN-TEST02';
    const myReferralLink='https://www.finfreedomnetwork.io/ref/FFN-TEST01', referralAccessMessage='';
    const incomingReferrer=wallet, referrerInputDisplay='', resolvedReferrerStatus='';
    const highestLevel=isRegistered?4:0, activatedCount=highestLevel, lastUpdated='December 3, 2026, 11:59:59 PM UTC';
    const totalEarnings=state==='long-values'?'123456789012345.123456':'12345.67', isDeployer=false,canWriteHere=true,isId1Wallet=false;
    const lineChartData=Array.from({length:10},(_,i)=>({level:i+1,activated:i<highestLevel}));
    ${helpers}
    return state==='disconnected'?(${source.slice(disconnected.start, disconnected.end)}):(${connected});
  }`
const bundle = await build({ entryPoints: [path.join(root, 'test/fixtures/activationHeaderBrowser.jsx')], bundle: true,
  write: false, outfile: 'fixture.js', format: 'esm', jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"development"', 'import.meta.env': '{}' }, external: ['/images/*', '/assets/*'],
  plugins: [{ name: 'isolated-headers', setup(builder) {
    builder.onResolve({ filter: /^fixture:activation-header$/ }, () => ({ path: 'header', namespace: 'fixture' }))
    builder.onResolve({ filter: /Services\/freedomPlus$/ }, () => ({ path: 'config', namespace: 'fixture' }))
    builder.onLoad({ filter: /.*/, namespace: 'fixture' }, ({ path: name }) => ({ loader: 'jsx', resolveDir: root,
      contents: name === 'header' ? header : `export const FREEDOM_PLUS_LEVELS=${JSON.stringify(levels)};export const tokenUnits=n=>BigInt(n)*1000000n;export const formatToken=String;` }))
  } }],
})
const js = bundle.outputFiles.find(f => f.path.endsWith('.js')).contents
const css = bundle.outputFiles.find(f => f.path.endsWith('.css')).contents
console.log('Actual activation headers compiled; no wallet or backend connections.')
const server = createServer((req, res) => {
  if (req.url === '/fixture.js') { res.setHeader('Content-Type', 'text/javascript'); res.end(js); return }
  if (req.url === '/fixture.css') { res.setHeader('Content-Type', 'text/css'); res.end(css); return }
  if (req.url !== '/') { res.writeHead(404); res.end(); return }
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.end('<!doctype html><html data-theme="dark"><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/fixture.css"></head><body><div id="root"></div><script type="module" src="/fixture.js"></script></body></html>')
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
let browser
const results = [], errors = [], blocked = []
try {
  browser = await chromium.launch({ headless: true, channel: 'chrome' })
  const page = await browser.newPage({ viewport: { width: 390, height: 900 }, reducedMotion: 'reduce' })
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', route => {
    if (new URL(route.request().url()).hostname !== '127.0.0.1') { blocked.push('external request'); return route.abort() }
    return route.continue()
  })
  await page.goto(`http://127.0.0.1:${server.address().port}`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.activation-hero')
  for (const width of baseline ? [320, 390] : [320, 360, 390, 430, 768, 844, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    for (const program of ['ff', 'fp']) for (const language of baseline ? ['en'] : ['en', 'zh', 'it', 'fa']) {
      const states = baseline ? ['registered', 'unregistered'] : ['registered', 'unregistered', 'error', 'long-values', 'disconnected']
      if (!baseline && width === 390) states.push('large-text')
      for (const state of states) {
        const theme = language === 'it' ? 'light' : 'dark'
        await page.evaluate(config => window.setActivationFixture(config), { program, state, language, theme, largeText: state === 'large-text' })
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
        const measure = await page.evaluate(() => {
          const issues = [], viewport = innerWidth
          const roots = document.querySelectorAll('.activation-hero, .activation-page > .activation-notices__item, .activation-page > .activation-inline-notice')
          for (const root of roots) for (const node of [root, ...root.querySelectorAll('*')]) {
            if (node instanceof SVGElement || !node.getClientRects().length) continue
            const rect = node.getBoundingClientRect(), style = getComputedStyle(node)
            if (!rect.width || style.visibility === 'hidden') continue
            if (rect.left < -2 || rect.right > viewport + 2) issues.push({ kind: 'outside viewport', className: String(node.className), left: Math.round(rect.left), right: Math.round(rect.right) })
            // Measure actual text, not decorative pseudo-elements that intentionally extend outside panels.
            for (const text of node.childNodes) if (text.nodeType === Node.TEXT_NODE && text.textContent.trim()) {
              const range = document.createRange(); range.selectNodeContents(text)
              for (const box of range.getClientRects()) if (box.left < rect.left - 2 || box.right > rect.right + 2) issues.push({ kind: 'text clipped', className: String(node.className) })
            }
          }
          const track = document.querySelector('.level-progress'), visual = document.querySelector('.activation-hero__visual')
          return { issues: issues.slice(0, 20), trackerWidth: track ? Math.round(track.getBoundingClientRect().width) : null,
            panelWidth: visual ? Math.round(visual.getBoundingClientRect().width) : null,
            progressionCount: document.querySelectorAll('.level-progress__item').length }
        })
        if (state !== 'disconnected') assert.equal(measure.progressionCount, program === 'ff' ? 10 : 7, 'populate every real level')
        results.push({ width, program, language, state, theme, ...measure })
        if ([320, 390, 1440].includes(width) && language === 'en' && state === 'registered') {
          await page.evaluate(() => scrollTo(0, 0))
          await page.locator('.activation-hero').screenshot({ path: path.join(output, `${program}-${width}.png`), animations: 'disabled', timeout: 60000 })
        }
      }
    }
    console.log(`Checked populated activation headers at ${width}px`)
  }
  const failures = results.filter(r => r.issues.length)
  await writeFile(path.join(output, 'results.json'), JSON.stringify({ baseline, results, failures: failures.length, errors, blocked }, null, 2))
  console.log(JSON.stringify({ cases: results.length, failures: failures.length, errors, blocked, output, firstFailure: failures[0] }))
  assert.deepEqual(errors, [])
  assert.deepEqual(blocked, [])
  if (!baseline) assert.equal(failures.length, 0, 'No clipped activation headers')
} finally {
  await writeFile(path.join(output, 'results.json'), JSON.stringify({ baseline, results, failures: results.filter(r => r.issues.length).length, errors, blocked }, null, 2))
  await browser?.close()
  await new Promise(resolve => server.close(resolve))
}
