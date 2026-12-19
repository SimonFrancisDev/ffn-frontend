import {artifacts} from './edition'

let fontReady
export function loadGreetingFont(){
  if(!fontReady)fontReady=(async()=>{
    const face=new FontFace('FFN Allura','url("'+artifacts+'Allura-Regular.ttf")')
    document.fonts.add(await face.load())
  })().catch(()=>{fontReady=null}) // Use the local script/serif fallback if the font is unavailable.
  return fontReady
}

const sans='system-ui,sans-serif',serif='Georgia,serif'
const script='"FFN Allura","Segoe Script","Snell Roundhand",Georgia,serif'
const cream='#fff9ed',gold='#ffe0a6'

function wrapped(g,text,width,lang){
  const lines=[];let line=''
  for(const word of text.trim().split(/\s+/u)){
    const next=line?line+' '+word:word
    if(g.measureText(next).width<=width){line=next;continue}
    if(line)lines.push(line)
    line=''
    // Long exact amounts and unspaced labels must wrap, never round or truncate.
    const chars=typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter(lang,{granularity:'grapheme'}).segment(word),s=>s.segment):Array.from(word)
    for(const char of chars){
      if(line && g.measureText(line+char).width>width){lines.push(line);line=''}
      line+=char
    }
  }
  if(line)lines.push(line)
  return lines
}

function drawFacts(g,{rows,left,right,top,bottom,lang,story}){
  if(!rows.length)return
  const width=right-left,gutter=20,labelW=width*.55,valW=width-labelW-gutter,rtl=lang==='fa'
  let size=story?33:28,layout,total
  for(;;size--){
    layout=rows.map(({label,value})=>{
      g.font='500 '+size+'px '+sans;const labels=wrapped(g,label,labelW,lang)
      g.font='650 '+(size+1)+'px '+sans;const values=wrapped(g,value,valW,lang)
      return {labels,values,height:Math.max(labels.length,values.length)*(size+4)+Math.ceil(size*.27)}
    })
    total=layout.reduce((n,r)=>n+r.height,0)
    if(total<=bottom-top || size<=12)break
  }
  const extra=Math.min(story?14:7,Math.max(0,(bottom-top-total)/rows.length))
  let y=(top+bottom-total-extra*rows.length)/2
  function column(lines,x,cy,align,weight,px,color){
    g.textAlign=align;g.font=weight+' '+px+'px '+sans;g.fillStyle=color
    lines.forEach((s,i)=>g.fillText(s,x,cy+(i-(lines.length-1)/2)*(size+4)))
  }
  for(let i=0;i<layout.length;i++){
    const {labels,values,height}=layout[i],cy=y+(height+extra)/2
    column(labels,rtl?right:left,cy,rtl?'right':'left',500,size,cream)
    column(values,rtl?left:right,cy,rtl?'left':'right',650,size+1,gold)
    y+=height+extra
    if(i<layout.length-1){g.fillStyle='rgba(255,219,177,.25)';g.fillRect(left,y,width,1)}
  }
}

export function drawOrnamentCard(g,{w,h,paper,logo,cap,title,edition,tagline,cutoff,lang,rows}){
  const story=h>w, left=w*(story ? .445 : .425),right=w*.958,mid=(left+right)/2,width=right-left
  g.drawImage(paper,0,0,w,h)
  const shade=g.createLinearGradient(w*.35,0,w,0)
  shade.addColorStop(0,'rgba(42,0,5,0)');shade.addColorStop(.3,'rgba(42,0,5,.19)');shade.addColorStop(1,'rgba(42,0,5,.23)')
  g.fillStyle=shade;g.fillRect(0,0,w,h)
  g.direction=lang==='fa'?'rtl':'ltr';g.textBaseline='middle'
  function center(text,y,px,face,weight,color){
    do{g.font=weight+' '+px+'px '+face;if(g.measureText(text).width<=width)break;px--}while(px>12)
    g.textAlign='center';g.fillStyle=color;g.fillText(text,mid,y)
  }
  const shift=rows.length?0:h*.14,logoY=h*(story ? .066 : .027)+shift
  g.save();g.shadowColor='#fff3d8';g.shadowBlur=3
  g.drawImage(logo,135,126,350,135,mid-102,logoY,204,79);g.restore()
  g.save();g.translate(mid-102,logoY+1);g.rotate(-.1);g.drawImage(cap,-1,-14,57,42);g.restore()
  center(title,h*.139+shift,story?66:55,serif,'500',cream)
  center(edition,h*.194+shift,story?51:40,serif,'italic',gold)
  center(tagline,h*.242+shift,story?27:23,sans,'500',cream)
  drawFacts(g,{rows,left,right,top:h*.274,bottom:h*.698,lang,story})
  // Deliberately verbatim from the approved English greeting; metric labels follow the site language.
  g.direction='ltr'
  center('Happy Festive Season',h*.770,story?90:79,script,'400',cream)
  center('From All Of Us at',h*.825,story?34:27,sans,'500',cream)
  center('Fin Freedom Network',h*.870,story?50:43,serif,'600',gold)
  g.direction=lang==='fa'?'rtl':'ltr'
  if(cutoff)center(cutoff,h*.934,story?25:22,sans,'500',cream)
  center('FINFREEDOMNETWORK.IO',h*.969,story?23:19,sans,'600',gold)
}
