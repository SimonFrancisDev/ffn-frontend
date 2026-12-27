import {useEffect,useRef,useState} from 'react'
import {art} from './art'
import {drawOrnamentCard,loadGreetingFont} from './ornamentCard'

const artwork=new Map()
function image(name){
  if(!artwork.has(name)){
    const img=new Image();img.src=art(name)
    artwork.set(name,img.decode().then(()=>img).catch(e=>{artwork.delete(name);throw e}))
  }
  return artwork.get(name)
}

// Only selected, already formatted display facts reach the PNG renderer.
async function paint(canvas,spec){
  const [paper,logo]=await Promise.all([image('atlas.png'),image('ffn.png'),loadGreetingFont()])
  const w=spec.diploma?1620:1080,h=spec.format==='story'?1920:1080
  canvas.width=w;canvas.height=h
  drawOrnamentCard(canvas.getContext('2d'),{w,h,paper,logo,...spec})
}

export default function Keepsake({t,lang,fields,cutoff,sampleLabel,diploma}){
  const [showAward,setShowAward]=useState(false)
  const award=Boolean(diploma && showAward)
  const [format,setFormat]=useState('square'),[options,setOptions]=useState({})
  const [rendered,setRendered]=useState(null),[error,setError]=useState(false)
  const picture=useRef(null)
  const selected=f=>options[f.id]??!f.sensitive
  const spec=JSON.stringify(award
    ? {diploma,lang,title:t('diploma'),tagline:t('topEarners')}
    : {format,title:t('journey'),edition:sampleLabel??t('wrap'),tagline:t('together'),lang,cutoff,greeting:t('newYear'),
    rows:fields.filter(selected).map(({label,value})=>({label,value}))})
  useEffect(()=>{
    let current=true;setRendered(null);setError(false)
    async function draw(){
      const draft=document.createElement('canvas')
      await paint(draft,JSON.parse(spec))
      if(!current)return
      const c=picture.current;c.width=draft.width;c.height=draft.height;c.getContext('2d').drawImage(draft,0,0)
      c.toBlob(b=>{if(!current)return;if(b)setRendered({spec,blob:b});else setError(true)},'image/png')
    }
    draw().catch(()=>{if(current)setError(true)});return ()=>{current=false}
  },[spec])
  const ready=rendered?.spec===spec
  function download(){
    if(!ready)return
    const u=URL.createObjectURL(rendered.blob),a=document.createElement('a')
    a.href=u
    a.download=award?'FFN-Diploma-2026-Top50'+(diploma.preview?'-TEST':'')+'.png':
      'FFN-Journey-2026-'+(sampleLabel?'SAMPLE-':'')+format+'.png'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(u),2000)
  }
  return <>
    {diploma && <div className="award-tabs">
      <button className={award?'light':'primary'} aria-pressed={!award} onClick={()=>setShowAward(false)}>{t('card')}</button>
      <button className={award?'primary':'light'} aria-pressed={award} onClick={()=>setShowAward(true)}>{t('diploma')}</button>
    </div>}
    <div className={award?'award-sheet':'card-composer'}>
    <canvas key={spec} ref={picture} role="img" aria-label={t(award?'diploma':'card')}/>
    {award?<div>
      {diploma.preview && <p role="status">{t('sampleAward')}</p>}
      <button className="gold" disabled={!ready} onClick={download}>{t('downloadDiploma')}</button>
    </div>:<div>{fields.length>0 && <fieldset><legend>{t('cardFields')}</legend><div className="card-options">{fields.map(f=><label key={f.id}><input type="checkbox" data-field={f.id} checked={selected(f)} onChange={e=>setOptions({...options,[f.id]:e.target.checked})}/>{f.label}</label>)}</div></fieldset>}
    <div className="card-tools"><select value={format} aria-label={t('cardFormat')} onChange={e=>setFormat(e.target.value)}><option value="square">{t('square')}</option><option value="story">{t('vertical')}</option></select>
    <button className="gold" disabled={!ready} onClick={download}>{t('download')}</button></div>{fields.some(f=>f.sensitive)&&<p className="details">{t('exportPrivacy')}</p>}</div>}
    {error&&<output>{t('exportError')}</output>}
    </div>
  </>
}
