// Package only the approved player and the named backend sources. Never copy a checkout, .env, or member export.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'

const dir=path.dirname(fileURLToPath(import.meta.url))
const [target,backend,commit,mode]=process.argv.slice(2)
const connections=mode==='--connection-review'
if(mode && mode!=='--member' && !connections)throw Error('Unknown preview package mode')
if(!target||!backend||!/^[0-9a-f]{40}$/.test(commit??'')||fs.existsSync(target))throw Error('Expected a new package directory, a backend checkout and a full commit ID')
fs.mkdirSync(target)
const write=(name,value)=>{const dest=path.join(target,name);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,value,{flag:'wx'})}
const sources=['preview/journey2026App.js','src/config/env.js','src/services/journey2026FounderReview.js','src/services/journey2026.js',
  'src/routes/journey2026Routes.js','src/middleware/requireWalletSession.js','src/controllers/profilePrivacyController.js',
  'src/services/profilePrivacyService.js','src/models/ProfilePrivacy.js','src/utils/walletProof.js']
if(!connections)for(const f of sources)write('server/'+f,execFileSync('git',['-C',backend,'show',commit+':'+f]))
fs.mkdirSync(path.join(target,'public'))
if(mode==='--member'||connections)execFileSync(process.execPath,[path.join(dir,'build-member.mjs'),path.resolve(target,'public'),...(connections?['--connection-review']:[])],{stdio:'inherit'})
else execFileSync(process.execPath,[path.join(dir,'build.mjs'),path.join(target,'public/index.html'),'--review-page'],{stdio:'inherit'})
for(const api of ['journey/2026/me','profile-privacy/session','journey/2026/status']){
  write('api/'+api+'.js',"import {route} from '"+'../'.repeat(api.split('/').length)+"handler.js'\nexport default route('/api/"+api+"')\n")
}
write('handler.js',fs.readFileSync(path.join(dir,connections?'connection-handler.mjs':'review-handler.mjs')))
if(mode==='--member'||connections)write('.vercelignore','public/images/about/\npublic/images/freedom-nft/\npublic/images/ffreedom/\npublic/images/community/\npublic/images/support/\npublic/images/freedom-plus/\n')
write('package.json',JSON.stringify({private:true,type:'module',dependencies:connections?{}:{express:'5.2.1',mongoose:'9.4.0',ethers:'6.16.0',dotenv:'17.4.0'}}))
write('vercel.json',JSON.stringify({framework:null,buildCommand:null,outputDirectory:'public',
  rewrites:[{source:'/home',destination:'/index.html'}],
  headers:[{source:'/(.*)',headers:[['X-Robots-Tag','noindex, nofollow, noarchive'],['Referrer-Policy','no-referrer'],
    ['X-Content-Type-Options','nosniff'],['X-Frame-Options','DENY']].map(([key,value])=>({key,value}))}]}))
