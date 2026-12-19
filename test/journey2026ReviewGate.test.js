import test from 'node:test'
import assert from 'node:assert/strict'
import {route} from '../scripts/wrap-offline/review-handler.mjs'

test('preview cannot issue a session without both server-side release conditions',async()=>{
  delete process.env.JOURNEY_2026_WALLET_REVIEW
  delete process.env.JOURNEY_2026_REVIEW_READ_URI
  for(const [environment,clearance,store,status] of [
    ['production','verified','fixture',404],['preview','','fixture',503],['preview','verified','',503],['preview','','',503]
  ]){
    Object.assign(process.env,{VERCEL_ENV:environment,JOURNEY_2026_WALLET_REVIEW:clearance,JOURNEY_2026_REVIEW_READ_URI:store})
    for(const path of ['/api/profile-privacy/session','/api/journey/2026/me']){
      const res={setHeader(k,v){assert.equal(k,'Cache-Control');assert.match(v,/no-store/)},
        status(n){assert.equal(n,status);return this},end(){return null},json(v){return v}}
      const response=await route(path)({url:path+'?approved=true'},res)
      if(status===503)assert.equal(response.code,'PERSONAL_REVIEW_PAUSED')
    }
  }
})
