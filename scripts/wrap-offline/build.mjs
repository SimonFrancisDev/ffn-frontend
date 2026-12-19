import {build} from 'esbuild'
import fs from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'

const dir=path.dirname(fileURLToPath(import.meta.url)),web=path.resolve(dir,'../..')
const assets=path.join(web,'public/wrap-2026'),out=process.argv[2]
if(!out||path.extname(out)!=='.html')throw Error('Supply a new .html output path')
const types={png:'image/png',jpg:'image/jpeg',svg:'image/svg+xml',ttf:'font/ttf'}
const images={}
for(const name of await fs.readdir(path.join(assets,'art'))){
  const mime=types[name.split('.').at(-1)]
  if(mime)images[name]='data:'+mime+';base64,'+(await fs.readFile(path.join(assets,'art',name))).toString('base64')
}
const base=(await Promise.all(['wrap','cinema'].map(n=>fs.readFile(path.join(assets,n+'.css'),'utf8')))).join('\n')
const virtual={
  'offline-art':'const assets='+JSON.stringify(images)+';export const art=name=>assets[name];',
  'offline-sheets':"import {art} from 'offline-art'; export const sheets="+JSON.stringify(base)+
    String.raw`.replace(/url\(["']?art\/([\w.-]+)["']?\)/g,(_,name)=>'url('+art(name)+')');`
}
const result=await build({absWorkingDir:web,entryPoints:[path.join(dir,'entry.jsx')],write:false,bundle:true,metafile:true,
  minify:true,format:'iife',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"','import.meta.env':'{}'},
  plugins:[{name:'offline-assets',setup(b){
    b.onResolve({filter:/^(offline-art|offline-sheets|\.\/art)$/},args=>({path:args.path==='./art'?'offline-art':args.path,namespace:'offline'}))
    b.onLoad({filter:/.*/,namespace:'offline'},args=>({contents:virtual[args.path]}))
    b.onResolve({filter:/\.css\?inline$/},args=>({path:path.resolve(args.resolveDir,args.path.slice(0,-7)),namespace:'inline-css'}))
    b.onLoad({filter:/.*/,namespace:'inline-css'},async args=>({contents:await fs.readFile(args.path,'utf8'),loader:'text'}))
  }}]})
if(Object.keys(result.metafile.inputs).some(n=>/Services\/|walletconnect|web3-onboard|node_modules\/ethers|JourneyCampaign|reviewWallet/i.test(n)))throw Error('Wallet or network code in offline bundle')
const js=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
const hash=createHash('sha256').update(js).digest('base64')
const notices=(await Promise.all(['SANTA-CREDIT.txt','Allura-OFL.txt'].map(n=>fs.readFile(path.join(assets,'art',n),'utf8')))).join('\n')
const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'sha256-'+hash+"\'; style-src \'unsafe-inline\'; img-src data:; font-src data:; connect-src \'none\'; form-action \'none\'; base-uri \'none\'"+'"><meta name="viewport" content="width=device-width, initial-scale=1"><title>FFN 2026 Wrap | Offline sample</title><style>html{background:#132d2c;color:white;font:16px system-ui}body{margin:2rem}</style><h1>FFN 2026 Wrap</h1><p>Offline sample. All figures are fictional.</p><div id="preview"></div><script>'+js+'</script><!--'+notices.replace(/--/g,'- -')+'--></html>'
const content=process.argv[3]==='--review-page'
  ? html.replace('Offline sample. All figures are fictional.</p>','Personal recaps are paused. This review uses fictional figures and does not ask you to connect or sign.</p>')
  : html
await fs.writeFile(out,content,{flag:'wx'})
console.log('Built offline sample: '+(Buffer.byteLength(html)/1048576).toFixed(1)+' MiB')
