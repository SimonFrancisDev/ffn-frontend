import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { displayAmount, words } from './edition'
import { art } from './art'
import Keepsake from './Keepsake'
import SantaWave from './SantaWave'
import RewardArt from './RewardArt'
import design from './cinema-layout.css?inline'

const seenKey='ffn:holiday-wrap:2026:invitation-seen'
let seenInTab=false
let reopenAfterConnection=false
function Logo() {return <span className="holiday-lockup"><span className="brand"><img src={art('ffn.png')} alt="Fin Freedom Network"/></span><img className="header-cap" src={art('santa-cap.svg')} alt=""/></span>}

function Counter({amount,lang}){
  const [step,setStep]=useState(0)
  useEffect(()=>{
    if(matchMedia('(prefers-reduced-motion:reduce)').matches){setStep(1000);return}
    let id;const start=performance.now()
    function frame(now){const n=Math.min(1000,Math.floor((now-start)*1000/550));setStep(n);if(n<1000)id=requestAnimationFrame(frame)}
    id=requestAnimationFrame(frame);return ()=>cancelAnimationFrame(id)
  },[amount])
  return <strong dir="auto">{displayAmount(amount,lang,step)}</strong>
}

export default function JourneyPlayer({account,autoReady=true,blocked=false,onOpenWallet,readMember,watchWallet,example,inlineSheets}){
  const {i18n}=useTranslation(),{lang,t}=words(i18n.resolvedLanguage || i18n.language)
  const [shadow,setShadow]=useState(null),[styles,setStyles]=useState(0)
  const [mode,setMode]=useState('idle'),[view,setView]=useState(null),[page,setPage]=useState(0),[reveal,setReveal]=useState(false)
  const dialog=useRef(null),beacon=useRef(null),load=useRef(null),furthest=useRef(0)
  useEffect(()=>{
    const host=document.createElement('div');host.dataset.ffnJourney='2026';document.body.append(host)
    setShadow(host.attachShadow({mode:'open'}))
    return ()=>{load.current?.abort();host.remove()}
  },[])
  const close=useCallback(()=>{
    load.current?.abort();setMode('idle');setView(null);setReveal(false);setPage(0);furthest.current=0
    requestAnimationFrame(()=>beacon.current?.focus({preventScroll:true}))
  },[])
  useEffect(()=>{
    return watchWallet?.(close)
  },[account,close,watchWallet])
  const ready=Boolean(inlineSheets)||styles===2
  useEffect(()=>{
    if(!ready || !autoReady || blocked || mode!=='idle')return
    if(account && reopenAfterConnection){reopenAfterConnection=false;setMode('invite');return}
    if(seenInTab)return
    try{if(localStorage.getItem(seenKey)==='1')return}catch{}
    setMode('invite')
  },[ready,autoReady,blocked,mode,account])
  useLayoutEffect(()=>{
    const d=dialog.current
    if(!blocked && mode!=='idle' && d && !d.open){
      d.showModal()
      if(mode==='invite'){seenInTab=true;try{localStorage.setItem(seenKey,'1')}catch{}}
    }
  },[mode,blocked])
  async function play(){
    if(load.current)load.current.abort()
    const ctl=new AbortController();load.current=ctl;setPage(0);setReveal(false);furthest.current=0
    if(example){setView(example.view);setMode('film');return}
    if(!account){reopenAfterConnection=false;setView({state:'guest'});setMode('film');return}
    setMode('loading')
    try{
      const data=await readMember(account,ctl.signal)
      if(!ctl.signal.aborted){setView(data);setMode(data.state==='unavailable'?'noRecord':'film')}
    }catch(error){
      if(ctl.signal.aborted)return
      setView(null)
      if(error?.code==='JOURNEY_NO_SESSION')setMode('noSession')
      else setMode(error?.code==='JOURNEY_WRONG_CHAIN'?'wrongChain':'readFailed')
    }
  }
  const member=view?.state==='member',num=n=>n==null?t('unavailable'):new Intl.NumberFormat(lang).format(n)
  const date=d=>new Intl.DateTimeFormat(lang,{day:'numeric',month:'long',year:'numeric',calendar:'gregory',timeZone:'UTC'}).format(new Date(d))
  const c=view?.counts || {}, fact=(k,v)=>[k,num(v)]
  const ending={title:t('together'),line:t('thanks'),art:'together',card:true}
  const scenes=member?[
    {title:t('arrival'),line:view.joined?t('startStory',{date:date(view.joined+'T00:00:00Z')}):null,facts:[fact(t('days'),view.days)],art:'atlas'},
    {title:t('momentum'),facts:[fact('F-Freedom / '+t('levels'),c.ffLevels),fact('Freedom Plus / '+t('levels'),c.plusLevels)],art:'orbit'},
    {title:'F-Freedom / '+t('cycles'),facts:['p4','p12','p39'].map(k=>fact(k.toUpperCase(),c[k])),art:'orbit'},
    {title:'F-Freedom / '+t('turn'),facts:[fact(t('auto'),c.ffAuto),fact(t('recycles'),c.ffRecycles)],art:'atlas'},
    ...['USDT','FGT','FGTr'].map(asset=>({asset,title:asset==='USDT'?t('received'):t('earned',{asset}),line:t('privateStory'),art:'orbit'})),ending
  ]:[{title:t('christmas'),line:t(view?.state==='late'?'late':view?.state==='unavailable'?'unavailable':'inviteGuest'),art:'atlas'},ending]
  const scene=scenes[page]||ending
  const go=n=>{if(n>=scenes.length){close();return}setReveal(false);setPage(n);furthest.current=Math.max(n,furthest.current)}
  const amount=scene.asset && view?.rewards?.[scene.asset]
  const exportFields=member?[
    ...(view.joined?[{id:'joined',label:t('joined'),value:date(view.joined+'T00:00:00Z')}]:[]),
    ...(view.days!=null?[{id:'days',label:t('days'),value:num(view.days)}]:[]),
    ...[['ffLevels','F-Freedom / '+t('levels')],['plusLevels','Freedom Plus / '+t('levels')],...['p4','p12','p39'].map(k=>[k,k.toUpperCase()+' / '+t('cycles')]),['ffAuto','F-Freedom / '+t('auto')],['ffRecycles','F-Freedom / '+t('recycles')]].filter(([k])=>c[k]!=null).map(([id,label])=>({id,label,value:num(c[id])})),
    ...['USDT','FGT','FGTr'].filter(id=>view.rewards?.[id]!=null).map(id=>({id,label:id==='USDT'?t('received'):t('earned',{asset:id}),value:displayAmount(view.rewards[id],lang),sensitive:true}))
  ]:[]
  if(!shadow)return null
  return createPortal(<>
    {inlineSheets?<style>{inlineSheets}</style>:['wrap','cinema'].map(k=><link key={k} rel="stylesheet" href={'/wrap-2026/'+k+'.css'} onLoad={()=>setStyles(n=>n+1)}/>)}
    <style>{':host{--gold:#ffe5aa;--aqua:#9ae5db;font:16px/1.45 system-ui;color:#fff7e8} [hidden]{display:none!important} .header-cap{display:block} .fact strong{overflow-wrap:anywhere} .film-foot{flex-wrap:wrap} button:focus-visible,select:focus-visible{outline:2px solid #9ae5db;outline-offset:3px}'}</style>
    <style>{design}</style>
    {ready && !blocked && <div lang={lang} dir={lang==='fa'?'rtl':'ltr'}>
    <button ref={beacon} className="beacon santa-beacon" hidden={mode!=='idle'} aria-label={t(account?'open':'greeting')} onClick={()=>setMode('invite')}>{mode==='idle'&&<SantaWave repeat/>}<span className="beacon-label">{t('wrap')}</span></button>
    {mode!=='idle' && <dialog ref={dialog} id={mode==='film'?'cinema':'invitation'} aria-labelledby={mode==='film'?'scene-title':'invite-title'}
      onCancel={e=>{e.preventDefault();close()}}>
      {mode!=='film'?<div className="ticket"><div className="ticket-top"><SantaWave/><span>FIN FREEDOM NETWORK<br/><small>{t('holiday')} / 2026</small></span></div>
        <button className="close" onClick={close} aria-label={t('close')}>&times;</button>
        <div className="ticket-text"><span className="kicker">{t('invite')}</span><h2 id="invite-title">{t('journey')}<br/><em>{t('wrap')}</em></h2>
        {['noRecord','wrongChain','noSession','readFailed'].includes(mode)?<><p role="status">{t(mode)}</p><div className="actions"><button className="gold" onClick={close}>{t('close')}</button></div></>:<>
        <p>{example?.description??t(account?'inviteMember':'inviteGuest')}</p><div className="actions">
          {!account&&onOpenWallet&&<button className="gold" onClick={()=>{reopenAfterConnection=true;close();onOpenWallet()}}>{t('connectWallet')}</button>}
          <button disabled={mode==='loading'} className={!account&&onOpenWallet?'quiet':'gold'} onClick={play}>{example?.action??t(account?'open':onOpenWallet?'guest':'greeting')}{mode==='loading'?' ...':''}</button><button className="quiet" onClick={close}>{t('later')}</button></div></>}</div>
        <footer className="ticket-foot">FIN FREEDOM NETWORK <span>{t('pass')} / 2026</span></footer></div>:
        <article className="stage" data-art={scene.art}><header className="film-head"><Logo/><span className="film-edition">{t('journey')} / {t('wrap')}</span><button className="close" id="exit" onClick={close} aria-label={t('close')}>&times;</button></header>
        <div className="film-ribbon" aria-hidden="true"><i/><b>&#10022;</b><i/></div>
        <div className="film-body"><section key={page} id="scene" className={'appear'+(scene.card?' card-scene':'')} aria-live="polite">
          {scene.asset&&<RewardArt asset={scene.asset} shower={Boolean(reveal&&amount&&BigInt(amount.raw)>0n)}/>}
          <span id="chapter" className="kicker">{example?.label??t('annual')} / {num(page+1)}</span><h2 id="scene-title">{scene.title}</h2>{scene.line&&<p>{scene.line}</p>}
          {scene.facts && <div className="facts">{scene.facts.map(([label,value])=><div className="fact" key={label}><strong>{value}</strong><small>{label}</small></div>)}</div>}
          {scene.asset && <><button className="light" aria-expanded={reveal} onClick={()=>setReveal(!reveal)}>{t(reveal?'hide':'show')}</button>
            {reveal && <div className="fact">{amount?<Counter amount={amount} lang={lang}/>:<strong>{t('unavailable')}</strong>}<small>{scene.asset}</small></div>}</>}
          {member && <p className="details">{t('through',{date:date(Date.parse(view.edition.endExclusive)-1)})}</p>}
          {scene.card && <Keepsake t={t} lang={lang} fields={exportFields} sampleLabel={example?.label} cutoff={member?t('through',{date:date(Date.parse(view.edition.endExclusive)-1)}):''}/>}
        </section></div><footer className="film-foot"><div><span id="count">{num(page+1)} / {num(scenes.length)}</span>
        <div id="segments" aria-hidden="true">{scenes.map((_,i)=><i key={i} className={i===page?'seen current':i<=furthest.current?'seen':''}/>)}</div></div>
        <div className="actions"><button className="light" disabled={!page} onClick={()=>go(page-1)}>{t('back')}</button><button className="primary" onClick={()=>go(page+1)}>{t(page===scenes.length-1?'finish':'next')}</button></div></footer></article>}
    </dialog>}</div>}
  </>,shadow)
}
