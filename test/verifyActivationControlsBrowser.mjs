import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import babel from '@babel/core'
import { build } from 'esbuild'
import vm from 'node:vm'

const root = fileURLToPath(new URL('../', import.meta.url))
const require = createRequire(import.meta.url)
const { chromium } = require(process.argv[2])
const output = path.resolve(root, '../_ui-verification/activation-controls-2026-12-05', String(Date.now()))
await mkdir(output, { recursive: true })
const source = await readFile(path.join(root, 'src/Pages/ActivationCenter/ActivationCenterPage.jsx'), 'utf8')
const ast = babel.parseSync(source, { configFile: false, babelrc: false, parserOpts: { plugins: ['jsx'] } })
let component, section, levels
const functions = new Map()
babel.traverse(ast, {
  VariableDeclarator({ node }) {
    if (node.id.name === 'ActivationCenterPage') component = node.init
    if (['handleApproveAndActivate', 'buildEligibilityChecks'].includes(node.id.name)) {
      const value = node.init.callee?.name === 'useCallback' ? node.init.arguments[0] : node.init
      functions.set(node.id.name, source.slice(value.start, value.end))
    }
  },
  JSXElement({ node }) {
    if (node.openingElement.attributes.some(a => a.name?.name === 'className' && a.value?.value?.startsWith('activation-levels '))) section = source.slice(node.start, node.end)
  },
})
const constants = ast.program.body.filter(node => node.type === 'VariableDeclaration' && node.start < component.start && !['API_BASE', 'estimateActivationGas', 'ActivationCenterPage'].includes(node.declarations[0].id.name)).map(node => source.slice(node.start, node.end)).join('\n')
const services = await readFile(path.join(root, 'src/Services/freedomPlus.js'), 'utf8')
babel.traverse(babel.parseSync(services, { configFile: false, babelrc: false }), { VariableDeclarator({ node }) {
  if (node.id.name === 'FREEDOM_PLUS_LEVELS') levels = vm.runInNewContext(services.slice(node.init.start, node.init.end))
} })
const icons = ast.program.body.find(node => node.type === 'ImportDeclaration' && node.source.value === 'react-icons/fa')
const fixture = `
import {useState,useRef,useCallback,useMemo} from 'react';
import {createRoot} from 'react-dom/client';
import {ethers} from 'ethers';
import i18next from 'i18next';
import {I18nextProvider,useTranslation} from 'react-i18next';
import en from './src/locales/en/common.json';
import zh from './src/locales/zh/common.json';
import 'bootstrap/dist/css/bootstrap.min.css';
import './src/styles/variables.css';
import './src/styles/globals.css';
import './src/styles/foundation.css';
import './src/App.css';
import './src/Pages/FreedomPlus/FreedomPlusPage.css';
import './src/Pages/ActivationCenter/ActivationCenterPage.css';
import FreedomPlusActivationCenter from './src/Pages/FreedomPlus/FreedomPlusActivationCenter.jsx';
import {createRequestGate} from './src/utils/walletReads.js';
${source.slice(icons.start, icons.end)}
${constants}
const i18n=i18next.createInstance();
await i18n.init({lng:'zh',fallbackLng:'en',keySeparator:false,resources:{en:{translation:en},zh:{translation:zh}}});
const noop=()=>{}, record=level=>{window.activationCalls.push(level)};
function FF({nextLevel,networkReady}) {
  const {t}=useTranslation();
  const activationT=(key,fallback,options)=>t('activationCenterPage.'+key,fallback,options);
  const [usdtBalance,setUsdtBalance]=useState('0');
  const [openLevelDetails,setOpenLevelDetails]=useState({});
  const [isEligibilityAnimating,setIsEligibilityAnimating]=useState(false);
  const [isEligibilityModalOpen,setIsEligibilityModalOpen]=useState(false);
  const [eligibilityChecksForModal,setEligibilityChecksForModal]=useState([]);
  const [visibleEligibilityCount,setVisibleEligibilityCount]=useState(0);
  const activationInFlight=useRef(false),activationGate=useRef(createRequestGate());
  const setPendingActivationLevel=noop,ensureWritableSpace=()=>true,isConnected=true;
  const activeLevels=Object.fromEntries(Array.from({length:10},(_,i)=>[i+1,i+1<nextLevel]));
  const canActivateLevel=l=>l===nextLevel,isRegistered=true,canWriteHere=true,networkWarning=!networkReady;
  const txStatus={loading:false},orbitLevelData={},financialByLevel={},levelEarnings={},downlineData={},spilloverData={},cycleData={},viewerRoleByLevel={},userLocks={};
  const tokenSummary={fgtByLevel:{},fgtrByLevel:{},lastEventByLevel:{}},highestLevel=nextLevel-1;
  const isFounderRepFreeLevel=()=>false,getLevelBackground=()=>'',handleViewLevelOrbit=noop;
  const toggleLevelDetails=level=>setOpenLevelDetails(v=>({...v,[level]:!v[level]}));
  const GoArrow=()=> <span>↑</span>, NETWORK_CONFIG={chainName:'Polygon Mainnet'};
  const readActivationBalance=async()=>100000000000n,formatUsdt=raw=>Number(ethers.formatUnits(raw,6));
  const toast={danger:message=>{window.fixtureErrors.push(message)}},normalizeError=error=>({message:error.message});
  const executeLevelActivation=async level=>record(level);
  const buildEligibilityChecks=${functions.get('buildEligibilityChecks')};
  const handleApproveAndActivate=${functions.get('handleApproveAndActivate')};
  return <div className="activation-page">${section}<output data-testid="checking">{isEligibilityModalOpen?'Checking':''}</output></div>;
}
const levels=${JSON.stringify(levels)};
function Fixture() {
  const [config,setConfig]=useState({program:'ff',level:8,networkReady:true});
  window.setFixture=async config=>{window.activationCalls=[];window.fixtureErrors=[];await i18n.changeLanguage(config.language||'zh');document.documentElement.dataset.theme=config.theme||'dark';setConfig(config)};
  const activeLevels=new Set(levels.filter(l=>l.level<config.level).map(l=>l.level));
  return config.program==='ff'?<FF key={JSON.stringify(config)} nextLevel={config.level} networkReady={config.networkReady}/>:<FreedomPlusActivationCenter
    key={JSON.stringify(config)} account="0x0000000000000000000000000000000000000001" isConnected connect={noop}
    data={{chain:{registered:config.level>1,usdtRaw:100000000000n}}} loading={true} networkReady={config.networkReady}
    networkName="Polygon Mainnet" levels={levels} activeLevels={activeLevels} progressionData={levels.map(l=>({level:l.level,activated:activeLevels.has(l.level)}))}
    activationSummary={{orbitSummaries:[]}} nextLevel={config.level} sponsor="" sponsorCode="FFN-TEST01" referralId="FFN-TEST02" busy=""
    gateway={{registered:true,levelOneActive:true}} onRegister={()=>record(1)} onActivate={item=>record(item.level)} onViewOrbit={noop}
    selectedLevel={1} setSelectedLevel={noop} cycle="" setCycle={noop} loadOrbit={noop} visualOrbit={[]} selectedConfig={levels[0]} selectedPosition={null} setSelectedPosition={noop} formatToken={String} short={x=>x||'-'} />;
}
window.activationCalls=[];window.fixtureErrors=[];
createRoot(document.getElementById('root')).render(<I18nextProvider i18n={i18n}><Fixture/></I18nextProvider>);
`
const bundle = await build({ stdin: { contents: fixture, loader: 'jsx', resolveDir: root }, bundle: true, write: false, outfile: 'fixture.js', format: 'esm', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' }, external: ['/images/*', '/assets/*'], plugins: [{ name: 'offline-rpc', setup(builder) {
  builder.onResolve({ filter: /Services\/freedomPlus$/ }, () => ({ path: 'config', namespace: 'fixture' }))
  builder.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({ contents: 'export const tokenUnits=n=>BigInt(n)*1000000n;export const formatToken=String;', loader: 'js' }))
} }] })
const js = bundle.outputFiles.find(f=>f.path.endsWith('.js')).contents
const css = bundle.outputFiles.find(f=>f.path.endsWith('.css')).contents
console.log('Compiled actual activation cards; launching offline browser')
const browser = await chromium.launch({ headless: true, channel: 'chrome' })
const results=[],errors=[]
try {
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'})
  const page=await context.newPage()
  page.on('pageerror',error=>errors.push(error.message))
  await page.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.hostname!=='fixture.local')return route.abort()
    if(url.pathname==='/fixture.js')return route.fulfill({body:js,contentType:'text/javascript'})
    if(url.pathname==='/fixture.css')return route.fulfill({body:css,contentType:'text/css'})
    return route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/fixture.css"><style>*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}</style></head><body><div id="root"></div><script type="module" src="/fixture.js"></script></body></html>'})
  })
  await page.setContent('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div></body></html>')
  await page.addStyleTag({content:Buffer.from(css).toString()+'\n*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}'})
  await page.addScriptTag({content:Buffer.from(js).toString(),type:'module'})
  await page.waitForFunction(()=>typeof window.setFixture==='function')
  console.log('Offline fixture mounted')
  for(const width of [360,390,1440]) {
    await page.setViewportSize({width,height:900})
    for(const program of ['ff','fp']) for(const level of program==='ff'?[1,8,10]:[1,4,7]) {
      await page.evaluate(config=>window.setFixture(config),{program,level,networkReady:true,language:width===1440?'en':'zh',theme:width===1440?'light':'dark'})
      const card=page.locator('.compact-level-card').nth(level-1)
      await card.evaluate(node=>node.scrollIntoView({behavior:'instant',block:'center'}))
      const button=card.locator('button.activate-btn')
      await button.waitFor({state:'visible'})
      assert.equal(await button.isEnabled(),true)
      if(width<768)await button.tap();else await button.click()
      await page.waitForFunction(level=>window.activationCalls.includes(level),level)
      assert.deepEqual(await page.evaluate(()=>window.activationCalls),[level])
      const toggle=card.locator('.compact-level-card__toggle')
      await toggle.click()
      assert.equal(await toggle.getAttribute('aria-expanded'),'true')
      await toggle.click()
      assert.equal(await toggle.getAttribute('aria-expanded'),'false')
      if(level===8||level===4)await card.screenshot({path:path.join(output,`${program}-${width}.png`)})
      results.push({width,program,level,tap:width<768,passed:true})
      console.log(`Passed ${program} level ${level} at ${width}px`)
    }
  }
  for(const program of ['ff','fp']) {
    await page.evaluate(config=>window.setFixture(config),{program,level:2,networkReady:false})
    assert.equal(await page.locator('.compact-level-card').nth(1).locator('button.activate-btn').isDisabled(),true)
  }
  assert.deepEqual(errors,[])
  assert.deepEqual(await page.evaluate(()=>window.fixtureErrors),[])
  console.log(JSON.stringify({output,cases:results.length,errors,productionRequests:0,walletTransactions:0}))
} catch(error) {
  console.error(error)
  throw error
} finally {
  await writeFile(path.join(output,'results.json'),JSON.stringify({results,errors,productionRequests:0,walletTransactions:0},null,2))
  await browser.close()
}
