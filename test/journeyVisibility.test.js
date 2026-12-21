import test from 'node:test'
import assert from 'node:assert/strict'
import { observeVisibility } from '../src/features/journey2026/visibility.js'

const flush=()=>new Promise(r=>setImmediate(r))
function visitor(wallet, decide){
  const page=new EventTarget(),log=[]
  const stop=observeVisibility({wallet,page,url:'/visibility',publish:x=>log.push(x),
    request:async(url,opts)=>{
      assert.equal(opts.cache,'no-store')
      const visible=await decide(JSON.parse(opts.body).wallet)
      return {ok:true,json:async()=>({visible})}
    }})
  return {log,stop,focus(hidden=false){page.hidden=hidden;page.dispatchEvent(new Event('visibilitychange'))}}
}
test('independent visitors, promotion, demotion, focus and failures',async t=>{
  let sixth='A'
  const check=w=>{if(!sixth)throw Error('offline');return w===sixth}
  const a=visitor('A',check),b=visitor('B',check)
  t.after(()=>{a.stop();b.stop()})
  await flush()
  assert.deepEqual([a.log,b.log],[[true],[false]])
  sixth='B';a.focus();b.focus();await flush()
  assert.deepEqual([a.log.at(-1),b.log.at(-1)],[false,true])
  b.focus(true);assert.equal(b.log.at(-1),false)
  sixth=null;b.focus();await flush();assert.equal(b.log.at(-1),false)
})
test('a stale response may never restore a disconnected wallet',async()=>{
  let resolve
  const a=visitor('A',()=>new Promise(r=>{resolve=r}))
  a.stop();resolve(true);await flush()
  assert.deepEqual(a.log,[])
})
