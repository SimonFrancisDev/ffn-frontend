import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { build } from 'esbuild'

const root = fileURLToPath(new URL('../', import.meta.url))
const require = createRequire(import.meta.url)
const { chromium } = require(process.argv[2] || 'playwright')
const output = path.resolve(root, '../_ui-verification/leaderboard-wallet-privacy-2026-12-07', String(Date.now()))
await mkdir(output, { recursive: true })
const fixture = `
import React from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import i18next from 'i18next';
import {I18nextProvider} from 'react-i18next';
import en from './src/locales/en/common.json';
import {SpaceProvider} from './src/context/SpaceContext';
import {OverlayProvider} from './src/components/overlay';
import {ToastProvider} from './src/components/feedback';
import CommunityPage from './src/Pages/Community/CommunityPage';
import 'bootstrap/dist/css/bootstrap.min.css';
import './src/styles/variables.css';
import './src/styles/globals.css';
import './src/styles/foundation.css';
import './src/App.css';
const i18n=i18next.createInstance();
await i18n.init({lng:'en',fallbackLng:'en',keySeparator:false,resources:{en:{translation:en}}});
createRoot(document.getElementById('root')).render(<I18nextProvider i18n={i18n}><MemoryRouter><SpaceProvider walletAddress=""><OverlayProvider><ToastProvider><CommunityPage/></ToastProvider></OverlayProvider></SpaceProvider></MemoryRouter></I18nextProvider>);
`
const stubs = {
  'hooks/useWallet': 'export const useWallet=()=>({account:null,isConnected:false,connect(){throw Error("Unexpected wallet connection")}});',
  'Services/web3': 'export const web3Service={getEip1193Provider(){throw Error("Unexpected wallet request")}};',
  'community/OfficialVideoSection': 'export default function Video(){return null}',
  'charts/InstitutionalCharts': 'export function ParticipantGrowthChart(){return null}',
}
const bundle = await build({stdin:{contents:fixture,loader:'jsx',resolveDir:root},bundle:true,write:false,format:'esm',outfile:'leaderboard.js',jsx:'automatic',
  define:{'process.env.NODE_ENV':'"production"','import.meta.env':'{"VITE_API_BASE_URL":"https://fixture.local","PROD":true}'},
  external:['/images/*','/assets/*'],plugins:[{name:'offline-leaderboard',setup(builder){
    builder.onResolve({filter:/useWallet$|Services\/web3$|\.\/web3$|OfficialVideoSection$|InstitutionalCharts$/},args=>{
      const normalized=path.resolve(args.resolveDir,args.path).replaceAll('\\','/')
      const key=Object.keys(stubs).find(k=>normalized.endsWith(k))
      return key?{path:key,namespace:'fixture'}:undefined
    })
    builder.onLoad({filter:/.*/,namespace:'fixture'},args=>({contents:stubs[args.path],loader:'js'}))
  }}]})
const js=Buffer.from(bundle.outputFiles.find(f=>f.path.endsWith('.js')).contents).toString()
const css=Buffer.from(bundle.outputFiles.find(f=>f.path.endsWith('.css')).contents).toString()
const entries=Array.from({length:12},(_,i)=>({address:'0x1234'+(i+1).toString(16).padStart(36,'a'),referralId:'FFN-TEST'+String(i+1).padStart(2,'0'),totalEarned:'10970.00',totalGross:'12000.00',receiptCount:12}))
const masks=entries.map(e=>e.address.slice(0,6)+'******'+e.address.slice(-6))
console.log('Leaderboard fixture compiled; launching offline Chrome')
const browser=await chromium.launch({headless:true,channel:'chrome'})
const results=[]
try{
  for(const width of [320,390,1440])for(const theme of ['dark','light']){
    const page=await browser.newPage({viewport:{width,height:960},hasTouch:width<768,isMobile:width<768,reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url())
      if(url.hostname!=='fixture.local')return route.abort()
      assert.equal(route.request().method(),'GET','read-only fixture')
      let payload={ok:true,data:{}}
      if(url.pathname.includes('leaderboard'))payload.data=entries
      else if(/top-referrers|most-active/.test(url.pathname))payload.data=[]
      else if(url.pathname.includes('profile-privacy'))payload.data={isLocked:false}
      return route.fulfill({contentType:'application/json',body:JSON.stringify(payload)})
    })
    await page.setContent('<!doctype html><html data-theme="'+theme+'"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div></body></html>')
    await page.evaluate(()=>{
      window.copiedValues=[]
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{window.copiedValues.push(value)}}})
    })
    await page.addStyleTag({content:css+'\n*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}'})
    await page.addScriptTag({content:js,type:'module'})
    console.log('Mounted '+width+'px '+theme+' fixture')
    await page.locator('.leaderboard-item').first().waitFor()
    const board=page.locator('.community-leaderboard')
    await board.evaluate(node=>node.scrollIntoView({behavior:'instant',block:'start'}))
    await page.screenshot({path:path.join(output,'initial-'+width+'-'+theme+'.png'),animations:'disabled'})
    const verifyMasked=async region=>{
      const elements=region.locator('.leaderboard-wallet-masked')
      assert.ok(await elements.count()>0)
      for(const text of await elements.allTextContents())assert.ok(masks.includes(text.trim()),text)
      const html=await region.innerHTML()
      for(const entry of entries)assert.ok(!html.includes(entry.address),'full wallet must not be rendered or exposed in attributes')
      assert.equal(await region.locator('.leaderboard-address-hover').count(),0)
      const checks=await elements.evaluateAll(nodes=>nodes.map(node=>{
        const event=new Event('copy',{bubbles:true,cancelable:true})
        node.dispatchEvent(event)
        const rect=node.getBoundingClientRect()
        return {blocked:event.defaultPrevented,selection:getComputedStyle(node).userSelect,overflow:node.scrollWidth>node.clientWidth+1,right:rect.right,left:rect.left}
      }))
      for(const check of checks){assert.equal(check.blocked,true);assert.equal(check.selection,'none');assert.equal(check.overflow,false);assert.ok(check.left>=0&&check.right<=width+1)}
    }
    for(let tab=0;tab<3;tab++){
      await board.locator('.leaderboard-tab').nth(tab).click()
      await verifyMasked(board)
      await board.locator('.leaderboard-address').first().hover()
      assert.equal(await board.locator('.leaderboard-copy-btn').count(),0)
      await board.locator('.view-all-btn').click()
      const modal=page.locator('.leaderboard-modal')
      await modal.waitFor()
      await verifyMasked(modal)
      assert.equal(await modal.locator('.leaderboard-modal-field--wallet .leaderboard-copy-btn').count(),0)
      assert.equal(await modal.locator('.leaderboard-modal-row').count(),entries.length)
      const funds=await modal.locator('.leaderboard-modal-funds').allTextContents()
      assert.ok(funds.every(value=>value.includes(tab===2?'12,000':'10,970')),'earnings remain unchanged')
      await modal.locator('.leaderboard-modal-field--id .leaderboard-copy-btn').first().click()
      assert.equal((await page.evaluate(()=>window.copiedValues)).at(-1),'FFN-TEST01')
      const boxes=await modal.locator('.leaderboard-modal-row').first().locator('.leaderboard-modal-field').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom}}))
      for(let a=0;a<boxes.length;a++)for(let b=a+1;b<boxes.length;b++){
        const x=boxes[a],y=boxes[b];assert.ok(!(x.left<y.right-1&&x.right>y.left+1&&x.top<y.bottom-1&&x.bottom>y.top+1),'fields must not overlap')
      }
      if(tab===0)await page.screenshot({path:path.join(output,'modal-'+width+'-'+theme+'.png'),animations:'disabled'})
      await page.keyboard.press('Escape')
      await modal.waitFor({state:'detached'})
      results.push({width,theme,tab,passed:true})
    }
    await board.evaluate(node=>node.scrollIntoView({behavior:'instant',block:'start'}))
    await page.screenshot({path:path.join(output,'preview-'+width+'-'+theme+'.png'),animations:'disabled'})
    assert.ok((await page.evaluate(()=>window.copiedValues)).every(v=>v.startsWith('FFN-')))
    assert.deepEqual(errors,[])
    await page.close()
    console.log('PASS '+width+'px '+theme+' all tabs, preview/modal masking, copy protection, ID copying and layout')
  }
}finally{
  await writeFile(path.join(output,'results.json'),JSON.stringify({results,productionRequests:0,blockchainRequests:0},null,2))
  await browser.close()
}
console.log(JSON.stringify({output,cases:results.length,passed:true}))
