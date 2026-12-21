export const founderReview = import.meta.env?.VITE_JOURNEY_2026_FOUNDER_REVIEW === 'true'
export const connectionReview = founderReview && import.meta.env?.VITE_JOURNEY_CONNECTION_REVIEW === 'true'

async function requireMode(expected,request=globalThis.fetch,origin=globalThis.location?.origin) {
  const paused='Wallet testing is paused for this preview. No signature was requested.'
  try {
    const r=await request('/api/journey/2026/status',{method:'GET',credentials:'same-origin',cache:'no-store',redirect:'error'})
    const status=r.ok && await r.json()
    if(!origin || status?.walletReview!==expected || status.chainId!==137 || status.origin!==origin) throw Error(paused)
  } catch { throw Error(paused) }
}
export const requireConnectionReady=(request,origin)=>requireMode(connectionReview?'connect-only':'enabled',request,origin)
export async function requireReviewReady(request,origin) {
  if(connectionReview)throw Error('Personal sign-in is not enabled in the connection preview.')
  return requireMode('enabled',request,origin)
}

// The recap only verifies account ownership. Never attach a signer or contracts here.
export function recapProvider(provider) {
  return {
    request(args) {
      if (!(connectionReview?['eth_accounts','eth_chainId']:['eth_accounts', 'eth_chainId', 'personal_sign']).includes(args?.method))
        return Promise.reject(new Error('Not available in the read-only recap'))
      return provider.request(args)
    },
    on: provider.on?.bind(provider),
    removeListener: provider.removeListener?.bind(provider),
  }
}

let library
export function loadReviewConnector() {
  if (!library) library = new Promise((resolve,reject) => {
    const script=document.createElement('script')
    script.src='/wrap-2026/vendor/walletconnect-2.21.10.js'
    script.onload=()=>{const sdk=window['@walletconnect/ethereum-provider']
      if (sdk?.EthereumProvider?.init) resolve(sdk)
      else reject(new Error('WalletConnect could not be loaded'))}
    script.onerror=()=>reject(new Error('WalletConnect could not be loaded'))
    document.head.appendChild(script)
  }).catch(error=>{library=undefined;throw error})
  return library
}
