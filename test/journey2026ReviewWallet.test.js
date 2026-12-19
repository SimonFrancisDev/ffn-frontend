import {test} from 'node:test'
import assert from 'node:assert/strict'
import {recapProvider} from '../src/features/journey2026/reviewWallet.js'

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
