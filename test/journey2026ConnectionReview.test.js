import test from 'node:test'
import assert from 'node:assert/strict'
import {route} from '../scripts/wrap-offline/connection-handler.mjs'

test('connection preview can advertise account pairing, never a session or member record',()=>{
  const host='review.example',origin='https://'+host
  const vars={VERCEL_ENV:'preview',JOURNEY_2026_REVIEW_ORIGIN:origin,JOURNEY_2026_WALLET_REVIEW:'connect-only'}
  const old=Object.fromEntries(Object.keys(vars).map(k=>[k,process.env[k]]))
  const call=(path,method='GET',domain=host)=>{
    const res={setHeader(k,v){assert.equal(k,'Cache-Control');assert.match(v,/no-store/)},status(n){this.code=n;return this},json(body){this.body=body},end(){}}
    route(path)({method,headers:{host:domain}},res);return res
  }
  try{
    Object.assign(process.env,vars)
    const status='/api/journey/2026/status',ready=call(status)
    assert.equal(ready.code,200);assert.deepEqual(ready.body,{walletReview:'connect-only',chainId:137,origin})
    assert.equal(call(status,'GET','wrong.example').code,404);assert.equal(call(status,'POST').code,405)
    for(const [p,m] of [['/api/profile-privacy/session','POST'],['/api/journey/2026/me','GET']]){
      const denied=call(p,m);assert.equal(denied.code,403);assert.deepEqual(denied.body,{ok:false,code:'SIGN_IN_NOT_ENABLED'})
    }
    process.env.JOURNEY_2026_WALLET_REVIEW='verified';assert.equal(call(status).code,404)
    Object.assign(process.env,vars,{VERCEL_ENV:'production'});assert.equal(call(status).code,404)
  }finally{for(const [k,v] of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v}}
})
