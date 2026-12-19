const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
async function main(){
  const url=new URL(process.env.FFN_TESTER_LINK)
  assert.match(url.origin,/^https:\/\/ffn-wrap-2026-founders-review-[a-z0-9]+\.vercel\.app$/)
  assert.equal(url.pathname,'/home');assert.ok(url.searchParams.has('_vercel_share'))
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{for(const width of [390,1280]){
    const ctx=await browser.newContext({viewport:{width,height:850},reducedMotion:'reduce',acceptDownloads:true})
    try{
      const page=await ctx.newPage();page.setDefaultTimeout(15000)
      let sockets=0,external=0
      page.on('websocket',()=>sockets++)
      await page.route('**/*',route=>{
        const r=new URL(route.request().url())
        if(r.protocol==='https:' && r.origin!==url.origin){external++;return route.abort()}
        return route.continue()
      })
      await page.addInitScript(()=>{
        window.walletTouches=0
        Object.defineProperty(window,'ethereum',{get(){window.walletTouches++;throw Error('No wallet in design review')}})
      })
      await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:60000})
      await page.getByRole('button',{name:'View sample Wrap'}).click()
      for(let i=1;i<=8;i++){
        assert.equal(await page.locator('#count').innerText(),i+' / 8')
        assert.match(await page.locator('#chapter').innerText(),/fictional figures/i)
        if(i>=5&&i<=7)await page.locator('button[aria-expanded=false]').click()
        if(i<8)await page.locator('.film-foot .primary').click()
      }
      for(const [format,height] of [['square',1080],['story',1920]]){
        await page.locator('.card-tools select').selectOption(format)
        const download=page.waitForEvent('download')
        await page.locator('.card-tools button').click()
        const png=await download
        assert.equal(png.suggestedFilename(),'FFN-Journey-2026-SAMPLE-'+format+'.png')
        const bytes=await fs.readFile(await png.path())
        assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
        assert.equal(bytes.readUInt32BE(16),1080);assert.equal(bytes.readUInt32BE(20),height)
      }
      assert.equal(await page.evaluate(()=>window.walletTouches),0);assert.equal(sockets,0);assert.equal(external,0)
      for(const [method,pathname] of [['get','/api/journey/2026/me'],['post','/api/profile-privacy/session']]){
        const res=await ctx.request[method](url.origin+pathname,{maxRedirects:0})
        assert.equal(res.status(),503);assert.equal((await res.json()).code,'PERSONAL_REVIEW_PAUSED')
      }
      console.log(width+'px: signed-out share access, 8 slides, both PNG formats, no wallet access; private endpoints paused')
    }finally{await ctx.close()}
  }}finally{await browser.close()}
}
main().catch(e=>{console.error(String(e.message).replace(/(https?:\/\/|_vercel_share=)\S+/g,'[redacted]').slice(0,600));process.exitCode=1})
