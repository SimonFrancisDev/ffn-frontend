import { getProfileSessionAuth } from '../../Services/profilePrivacyApi'
import { getApiUrl } from '../../Services/apiConfig'
import { earlyAccessHeaders } from '../../Services/earlyAccess'
import { web3Service } from '../../Services/web3'
import { readJourney } from './edition'
import JourneyPlayer from './JourneyPlayer'
import {connectionReview} from './reviewWallet'

const provider=()=>web3Service.getEip1193Provider()||window.ethereum
function watchWallet(close){
  const active=provider(),events=['accountsChanged','chainChanged','disconnect']
  for(const ev of events)active?.on?.(ev,close)
  return ()=>{for(const ev of events)active?.removeListener?.(ev,close)}
}
function readMember(account,signal){
  return readJourney({account,provider:provider(),signal,authorize:getProfileSessionAuth,
    request:async(headers,signal)=>{
      const res=await fetch(getApiUrl('/api/journey/2026/me'),{headers:{...earlyAccessHeaders(),...headers},cache:'no-store',signal})
      if(!res.ok)throw Error('Recap unavailable')
      return (await res.json()).data
    }})
}
export default function JourneyCampaign({account,autoReady,blocked,onOpenWallet}){
  return <JourneyPlayer key={account?.toLowerCase()||'disconnected'} account={account} autoReady={autoReady}
    blocked={blocked} onOpenWallet={onOpenWallet} readMember={readMember} watchWallet={watchWallet} connectionOnly={connectionReview}/>
}
