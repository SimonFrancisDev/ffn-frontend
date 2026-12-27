import { wrapCodes, wrapMessages } from './messages.js'

export const editionId = 'ffn-2026-137-99230984-v1'
export const editionPin = Object.freeze({id:editionId,chainId:137,block:99230984,
  hash:'0x6a0c4474682c3e394158d2ba7f7c6ebee244f5792c0a3b11ee76e95af57fc6e9',endExclusive:'2026-12-18T00:00:00.000Z'})
export const artifacts = '/wrap-2026/art/'

export function words(language) {
  const base = (language || 'en').toLowerCase().split(/[-_]/)[0]
  const index = Math.max(0, wrapCodes.indexOf(base))
  const lang = wrapCodes[index]
  return {lang, t:(key,params={})=>wrapMessages[key][index].replace(/\{(\w+)\}/g,(_,name)=>params[name])}
}

export function displayAmount({raw, decimals}, lang, step=1000) {
  const units = BigInt(raw)*BigInt(step)/1000n, scale = 10n**BigInt(decimals)
  const nf = new Intl.NumberFormat(lang)
  const whole = nf.format(units/scale)
  const tail = decimals ? (units%scale).toString().padStart(decimals,'0').replace(/0+$/,'') : ''
  if (!tail) return whole
  const sep=nf.formatToParts(1.5).find(p=>p.type==='decimal').value
  return whole + sep + [...tail].map(d=>nf.format(+d)).join('')
}

export async function readJourney({account,provider,authorize,request,signal}) {
  const owner=account?.toLowerCase()
  async function check(){
    signal.throwIfAborted()
    if(!owner || !provider?.request) throw Error('No wallet')
    const [network,accounts]=await Promise.all(['eth_chainId','eth_accounts'].map(method=>provider.request({method})))
    if (Number(network)!==137) throw Object.assign(Error('Polygon mainnet required'),{code:'JOURNEY_WRONG_CHAIN'})
    if (accounts?.[0]?.toLowerCase()!==owner) throw Error('Wallet changed')
    signal.throwIfAborted()
  }
  await check()
  const headers=await authorize(account,{interactive:false})
  await check()
  if (!headers?.Authorization) throw Object.assign(Error('No session'),{code:'JOURNEY_NO_SESSION'})
  const view=await request(headers,signal)
  await check()
  if(view?.subject!==owner || !Object.entries(editionPin).every(([k,v])=>view.edition?.[k]===v) ||
    !['member','guest','late','unavailable'].includes(view.state)) throw Error('Invalid edition')
  if(view.state==='member'){
    if(view.diploma!=null){
      const {preview,reference}=view.diploma
      const pattern=preview?/^TEST-2026-[A-F0-9]{12}$/:/^FFN-2026-[A-F0-9]{12}$/
      if(typeof preview!=='boolean'||typeof reference!=='string'||!pattern.test(reference))throw Error('Invalid award')
    }
    const {joined,days,counts,rewards}=view
    if(joined===null ? days!==null : !validDays(joined,days))throw Error('Invalid membership dates')
    for(const key of ['ffLevels','plusLevels','p4','p12','p39','ffAuto','ffRecycles']){
      const n=counts?.[key]
      if(n!==null && !(Number.isSafeInteger(n)&&n>=0))throw Error('Invalid count')
    }
    for(const key of ['USDT','FGT','FGTr']){
      const amount=rewards?.[key]
      if(amount!==null && !(amount?.decimals===6 && typeof amount.raw==='string' && /^(0|[1-9]\d{0,77})$/.test(amount.raw)))
        throw Error('Invalid token units')
    }
  }
  return view
}

function validDays(joined,days){
  if(typeof joined!=='string'||!/^\d{4}-\d\d-\d\d$/.test(joined))return false
  const join=Date.parse(joined+'T00:00:00Z'),end=Date.parse(editionPin.endExclusive)
  return Number.isFinite(join)&&join<end&&new Date(join).toISOString().slice(0,10)===joined&&
    days===(end-Math.max(join,Date.UTC(2026,0,1)))/86400000
}
