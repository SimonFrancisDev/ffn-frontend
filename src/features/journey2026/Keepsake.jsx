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
async function paint(canvas,{format,title,edition,tagline,cutoff,lang,rows}){
  const [paper,logo,cap]=await Promise.all([image('ornaments-'+format+'.jpg'),image('ffn.png'),image('santa-cap.svg'),loadGreetingFont()])
  const w=1080,h=format==='story'?1920:1080
  canvas.width=w;canvas.height=h
  drawOrnamentCard(canvas.getContext('2d'),{w,h,paper,logo,cap,title,edition,tagline,cutoff,lang,rows})
}

export default function Keepsake({t,lang,fields,cutoff,sampleLabel}){
  const [format,setFormat]=useState('square'),[options,setOptions]=useState({})
  const [rendered,setRendered]=useState(null),[error,setError]=useState(false)
  const picture=useRef(null)
  const selected=f=>options[f.id]??!f.sensitive
  const spec=JSON.stringify({format,title:t('journey'),edition:sampleLabel??t('wrap'),tagline:t('together'),lang,cutoff,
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
  function download(){if(!ready)return;const u=URL.createObjectURL(rendered.blob),a=document.createElement('a');a.href=u;a.download='FFN-Journey-2026-'+(sampleLabel?'SAMPLE-':'')+format+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(u),2000)}
  return <div className="card-composer"><canvas ref={picture} role="img" aria-label={t('card')}/>
    <div>{fields.length>0 && <fieldset><legend>{t('cardFields')}</legend><div className="card-options">{fields.map(f=><label key={f.id}><input type="checkbox" data-field={f.id} checked={selected(f)} onChange={e=>setOptions({...options,[f.id]:e.target.checked})}/>{f.label}</label>)}</div></fieldset>}
    <div className="card-tools"><select value={format} aria-label={t('cardFormat')} onChange={e=>setFormat(e.target.value)}><option value="square">{t('square')}</option><option value="story">{t('vertical')}</option></select>
    <button className="gold" disabled={!ready} onClick={download}>{t('download')}</button></div>{fields.some(f=>f.sensitive)&&<p className="details">{t('exportPrivacy')}</p>}{error&&<output>{t('exportError')}</output>}</div>
  </div>
}
