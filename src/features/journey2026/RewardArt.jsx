import {artifacts} from './edition'

// Art only: the fixed particle count is not a conversion from the member's balance.
const drops=[[9,10,0],[51,0,80],[28,6,150],[75,3,240],[39,11,325],[62,7,400],[16,4,485],[47,15,570],[68,12,650],[24,12,740]]
export default function RewardArt({asset,shower}){
  const src=artifacts+'reward-'+asset.toLowerCase()+(asset==='USDT'?'.svg':'.png')
  return <div className="wrap-token-stage"><img className="reward-token" src={src} alt=""/>
    {shower&&['start','end'].map((side,s)=><span key={side} aria-hidden="true" className={'wrap-coin-stream at-'+side}>
      {drops.map(([x,stack,delay],i)=><img key={i} alt="" src={src} style={{left:(s?82-x:x)+'%',bottom:stack+'%',animationDelay:(delay+s*85)+'ms','--drift':(i%2?5:-5)+'px','--tilt':(i%3-1)*18+'deg'}}/>)}
    </span>)}
  </div>
}
