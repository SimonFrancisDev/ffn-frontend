let app
export function route(path){
  return async (req,res)=>{
    res.setHeader('Cache-Control','private, no-store')
    if(process.env.VERCEL_ENV!=='preview')return res.status(404).end()
    const origin=process.env.JOURNEY_2026_REVIEW_ORIGIN
    if(process.env.JOURNEY_2026_WALLET_REVIEW!=='verified' || !process.env.JOURNEY_2026_REVIEW_READ_URI ||
        !req.headers?.host || origin!=='https://'+req.headers.host.toLowerCase())
      return res.status(503).json({ok:false,code:'PERSONAL_REVIEW_PAUSED',
      message:path.endsWith('/session')?'Wallet sign-in is paused. Do not sign a message.':'Personal recaps are not available on this preview.'})
    if(path==='/api/journey/2026/status'){
      if(req.method!=='GET')return res.status(405).end()
      return res.status(200).json({walletReview:'enabled',chainId:137,origin})
    }
    try {
      if(!app){
        // Shared config validates these at import. Neither private recap route uses an RPC or the production DB.
        Object.assign(process.env,{CHAIN_ID:'137',JOURNEY_2026_ENABLED:'true',JOURNEY_2026_FOUNDER_REVIEW:'true',
          JOURNEY_2026_REVIEW_STORE:'members',RPC_URL:'http://127.0.0.1:1',WS_RPC_URL:'ws://127.0.0.1:1',MONGODB_URI:'mongodb://127.0.0.1:1/unused'})
        for(const k of ['USDT','ESCROW','REGISTRATION','LEVEL_MANAGER','P4_ORBIT','P12_ORBIT','P39_ORBIT'])
          process.env[k+'_ADDRESS']='0x'+'0'.repeat(40)
        app=import('./server/preview/journey2026App.js').then(m=>m.createJourneyPreviewApp()).catch(e=>{app=undefined;throw e})
      }
      const api=await app
      req.url=path+new URL(req.url,'https://preview.invalid').search
      return api(req,res)
    }catch{return res.status(503).json({ok:false,message:'Private recap service unavailable.'})}
  }
}
