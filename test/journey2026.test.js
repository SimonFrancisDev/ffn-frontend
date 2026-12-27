import test from 'node:test'
import assert from 'node:assert/strict'
import {readJourney,displayAmount,words} from '../src/features/journey2026/edition.js'
import {wrapCodes,wrapMessages} from '../src/features/journey2026/messages.js'
import {sample} from './onsite/sample.mjs'
const wallet='0x'+'1'.repeat(40)
function fixture(){
  const ctl=new AbortController(),record=structuredClone(sample)
  let network='0x89',owner=wallet,auth=0,fetches=0
  const args={account:wallet,signal:ctl.signal,provider:{request:async({method})=>method==='eth_chainId'?network:[owner]},
    authorize:async()=>{auth++;return {Authorization:'Bearer fixture'}},
    request:async()=>{fetches++;return record}}
  return {args,ctl,record,counts:()=>[auth,fetches],change:()=>{owner='0x'+'2'.repeat(40)},wrongChain:()=>{network='0x13882'}}
}
test('wallet-bound view, no request with disconnected or stale credentials',async()=>{
  const f=fixture();assert.equal(await readJourney(f.args),f.record);assert.deepEqual(f.counts(),[1,1])
  for(const fn of ['change','wrongChain']){const bad=fixture();bad[fn]();await assert.rejects(readJourney(bad.args));assert.deepEqual(bad.counts(),[0,0])}
  const stale=fixture();stale.args.authorize=()=>{stale.change();return {Authorization:'fixture'}}
  await assert.rejects(readJourney(stale.args));assert.equal(stale.counts()[1],0)
})
test('refuses late, aborted, cross-wallet, testnet and wrong-edition responses',async()=>{
  for(const mode of ['abort','switched','other','testnet','wrong-id']){
    const f=fixture();f.args.request=async()=>{
      if(mode==='abort')f.ctl.abort();if(mode==='switched')f.change()
      if(mode==='other')f.record.subject='other';if(mode==='testnet')f.record.edition.chainId=80002
      if(mode==='wrong-id')f.record.edition.id='other'
      return f.record
    };await assert.rejects(readJourney(f.args))
  }
})
test('rejects wrong cutoff, false membership days, malformed counts or incorrectly scaled assets',async()=>{
  for(const mutate of [
    r=>r.edition.block++,r=>r.edition.hash='0x'+'0'.repeat(64),r=>r.edition.endExclusive='2027-01-01T00:00:00.000Z',
    r=>r.days++,r=>r.joined='2026-02-30',r=>r.counts.ffAuto=-1,r=>delete r.counts.ffAuto,
    r=>r.rewards.USDT.raw=123,r=>r.rewards.FGT.decimals=18,r=>r.rewards.FGTr={raw:'1',decimals:0}
  ]){
    const f=fixture();mutate(f.record);await assert.rejects(readJourney(f.args))
  }
})
test('exact localized amounts without rounding or precision loss, all eleven locales complete',()=>{
  assert.equal(displayAmount({raw:'90071992547409931230001',decimals:6},'en'),'90,071,992,547,409,931.230001')
  assert.equal(displayAmount({raw:'1',decimals:18},'it'),'0,000000000000000001')
  for(const language of wrapCodes){const {lang,t}=words(language);assert.equal(lang,language)
    for(const key of Object.keys(wrapMessages))assert.ok(t(key,{date:'X',asset:'X',month:'X'}))
    assert.equal(displayAmount({raw:'0',decimals:18},lang),new Intl.NumberFormat(lang).format(0))
  }
})
test('Wrap only reads the existing session and never requests interactive login',async()=>{
  const f=fixture()
  f.args.authorize=async(address,options)=>{
    assert.equal(address,wallet)
    assert.deepEqual(options,{interactive:false})
    return {}
  }
  await assert.rejects(readJourney(f.args),{code:'JOURNEY_NO_SESSION'})
  assert.deepEqual(f.counts(),[0,0])
})
test('sample and official award references cannot be interchanged',async()=>{
  const f=fixture()
  for(const preview of [true,false]){
    const reference=(preview?'TEST-2026-':'FFN-2026-')+'012345ABCDEF'
    f.record.diploma={preview,reference}
    assert.equal((await readJourney(f.args)).diploma.reference,reference)
    f.record.diploma.preview=!preview
    await assert.rejects(readJourney(f.args),/Invalid award/)
  }
})
