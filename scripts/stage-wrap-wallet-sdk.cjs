'use strict'
// Use the official, self-contained browser distribution and retain its license notice.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process')
module.exports=function stage(packagePath,output) {
  const integrity='QhsZmrMKReR7YW6QB8O3c0YTQgeK/U8I+/nbbp6W37HVx2OcWMfdcGuXd06fgtP3YzEnVr0l6T9CAtAPKSU4cg=='
  if(crypto.createHash('sha512').update(fs.readFileSync(packagePath)).digest('base64')!==integrity)throw Error('WalletConnect package integrity mismatch')
  const dest=path.join(output,'wrap-2026/vendor')
  fs.mkdirSync(dest,{recursive:true})
  for(const [entry,name] of [['package/dist/index.umd.js','walletconnect-2.21.10.js'],['package/LICENSE.md','walletconnect-LICENSE.md']])
    fs.writeFileSync(path.join(dest,name),execFileSync('tar',['-xOf',packagePath,entry],{maxBuffer:4*1024*1024}))
}
if(require.main===module)module.exports(process.argv[2],process.argv[3])
