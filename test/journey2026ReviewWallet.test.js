import {test} from 'node:test'
import assert from 'node:assert/strict'
import {recapProvider,requireReviewReady} from '../src/features/journey2026/reviewWallet.js'

test('review context forwards account reads and message signing, never transactions', async()=>{
  const calls=[],events=[]
  const wallet={request:async arg=>{calls.push(arg);return arg.method},on:(...args)=>events.push(args),removeListener:(...args)=>events.push(args)}
  const review=recapProvider(wallet)
  for(const method of ['eth_accounts','eth_chainId','personal_sign'])
    assert.equal(await review.request({method}),method)
  for(const method of ['eth_sendTransaction','eth_signTypedData_v4','eth_sign','wallet_sendCalls'])
    await assert.rejects(review.request({method}),/read-only/)
  const listener=()=>{}
  review.on('accountsChanged',listener);review.removeListener('accountsChanged',listener)
  assert.equal(events.length,2);assert.equal(calls.length,3)
})

test('no wallet prompt is authorized by a paused, malformed, stale-origin or wrong-network response',async()=>{
  const origin='https://approved.example',valid={walletReview:'enabled',origin,chainId:137}
  for(const [ok,body] of [[false,valid],[true,null],[true,{...valid,chainId:80002}],[true,{...valid,origin:'https://other.example'}]]){
    await assert.rejects(requireReviewReady(async()=>({ok,json:async()=>body}),origin),/paused/)
  }
  await assert.rejects(requireReviewReady(async()=>{throw Error('offline')},origin),/paused/)
  await requireReviewReady(async(url,opts)=>{assert.equal(url,'/api/journey/2026/status');assert.equal(opts.cache,'no-store')
    assert.equal(opts.redirect,'error');return {ok:true,json:async()=>valid}},origin)
})
