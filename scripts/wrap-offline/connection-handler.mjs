// This build has no signing, session or database implementation.
export function route(path) {
  return (req,res)=>{
    res.setHeader('Cache-Control','private, no-store')
    const origin=process.env.JOURNEY_2026_REVIEW_ORIGIN
    if(process.env.VERCEL_ENV!=='preview' || process.env.JOURNEY_2026_WALLET_REVIEW!=='connect-only' ||
       !req.headers?.host || origin!=='https://'+req.headers.host.toLowerCase())return res.status(404).end()
    if(path!=='/api/journey/2026/status')return res.status(403).json({ok:false,code:'SIGN_IN_NOT_ENABLED'})
    if(req.method!=='GET')return res.status(405).end()
    return res.status(200).json({walletReview:'connect-only',chainId:137,origin})
  }
}
