// Build the actual site entry, not the offline sample. Only public, tracked art is copied.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {build} from 'vite'

const root=fileURLToPath(new URL('../../',import.meta.url))
const out=process.argv[2],id=process.env.FFN_REVIEW_WALLETCONNECT_ID
if(!out || !path.isAbsolute(out) || fs.readdirSync(out).length)throw Error('Expected an empty package public directory')
if(!/^[a-f\d]{32}$/i.test(id||''))throw Error('Set the FFN public WalletConnect project ID')
if(Object.keys(process.env).some(k=>k.startsWith('VITE_')))throw Error('Refusing inherited Vite configuration')
Object.assign(process.env,{VITE_API_BASE_URL:'/',VITE_CHAIN_ID:'137',VITE_CHAIN_NAME:'Polygon',
  VITE_JOURNEY_CONNECTION_REVIEW:String(process.argv[3]==='--connection-review'),
  VITE_NATIVE_CURRENCY_NAME:'POL',VITE_NATIVE_CURRENCY_SYMBOL:'POL',VITE_NATIVE_CURRENCY_DECIMALS:'18',
  VITE_RPC_URL:'https://polygon-bor-rpc.publicnode.com',VITE_BLOCK_EXPLORER_URL:'https://polygonscan.com',
  VITE_JOURNEY_2026_ENABLED:'true',VITE_JOURNEY_2026_FOUNDER_REVIEW:'true',VITE_WALLETCONNECT_PROJECT_ID:id})
await build({root,envFile:false,publicDir:false,build:{outDir:out,emptyOutDir:false,sourcemap:false}})
const tracked=execFileSync('git',['-C',root,'ls-files','-z','--','public/wrap-2026','public/images','public/assets','public/vite.svg'],{encoding:'utf8'}).split('\0').filter(Boolean)
for(const file of tracked){
  if(file.startsWith('public/wrap-2026/vendor/'))continue
  if(!/\.(png|jpg|jpeg|webp|avif|svg|gif|ico|ttf|woff2?|css|txt)$/i.test(file))continue
  const source=path.join(root,file),dest=path.join(out,file.slice(7))
  if(!fs.lstatSync(source).isFile())throw Error('Unexpected public asset type')
  fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(source,dest,fs.constants.COPYFILE_EXCL)
}
const require=createRequire(import.meta.url)
require('../stage-wrap-wallet-sdk.cjs')(path.resolve(root,'../walletconnect-ethereum-provider-2.21.10.tgz'),out)
for(const name of fs.readdirSync(out,{recursive:true})){
  if(/(^|[\\/])(\.env[^\\/]*|sample\.json|review-boot\.js)$|\.(map|pem)$/i.test(name))throw Error('Unexpected file in member package')
  if(name.endsWith('.js') && /review-token-sample|alch_[A-Za-z0-9_-]{15}|mongodb\+srv:\/\//.test(fs.readFileSync(path.join(out,name),'utf8')))
    throw Error('Unexpected private configuration or sample in member package')
}
