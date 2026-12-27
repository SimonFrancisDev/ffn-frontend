import {art} from './art'

let fontReady
export function loadGreetingFont(){
  if(!fontReady)fontReady=(async()=>{
    const face=new FontFace('FFN Allura','url("'+art('Allura-Regular.ttf')+'")')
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

function frame(g,w,h,paper,logo,lang){
  g.drawImage(paper,0,0,w,h)
  const shade=g.createLinearGradient(0,0,w,h)
  shade.addColorStop(0,'rgba(7,26,39,.84)')
  shade.addColorStop(.5,'rgba(8,42,44,.93)')
  shade.addColorStop(1,'rgba(14,25,40,.84)')
  g.fillStyle=shade;g.fillRect(0,0,w,h)
  g.strokeStyle='#dfbc76'
  for(const inset of [30,42]){
    g.lineWidth=inset===30?4:1
    g.strokeRect(inset,inset,w-inset*2,h-inset*2)
  }
  // Gold firework engravings at the corners leave a quiet centre for text.
  for(const x of [43,w-43])for(const y of [43,h-43]){
    g.save();g.translate(x,y);g.scale(x>w/2?-1:1,y>h/2?-1:1)
    for(let i=1;i<22;i++){
      const a=Math.PI*i/44,r=i%2?91:133
      g.lineWidth=i%2?1.5:3
      g.beginPath();g.moveTo(20*Math.cos(a),20*Math.sin(a))
      g.lineTo(r*Math.cos(a),r*Math.sin(a));g.stroke()
      g.fillStyle=gold;g.beginPath();g.arc((r+10)*Math.cos(a),(r+10)*Math.sin(a),2.7,0,Math.PI*2);g.fill()
    }
    g.restore()
  }
  g.direction=lang==='fa'?'rtl':'ltr';g.textBaseline='middle'
  g.drawImage(logo,135,126,350,135,w/2-113,h*.095-44,226,88)
  return (text,y,px,face,weight,color)=>{
    do{g.font=weight+' '+px+'px '+face;if(g.measureText(text).width<=w*.76)break;px--}while(px>12)
    g.textAlign='center';g.fillStyle=color;g.fillText(text,w/2,h*y)
  }
}

export function drawOrnamentCard(g,{w,h,paper,logo,title,edition,tagline,cutoff,lang,rows,greeting,diploma}){
  const center=frame(g,w,h,paper,logo,lang)
  if(diploma){
    center('FIN FREEDOM NETWORK   /   2026',.19,31,sans,600,gold)
    center(title,.31,106,serif,'italic',cream)
    center(tagline,.435,51,sans,500,gold)
    g.save();g.translate(w/2,h*.60)
    for(let i=0;i<72;i++){
      g.rotate(Math.PI/36);g.lineWidth=3
      g.beginPath();g.moveTo(0,88);g.lineTo(0,i%2?106:98);g.stroke()
    }
    g.beginPath();g.arc(0,0,80,0,Math.PI*2);g.fillStyle='#f4d899';g.fill();g.restore()
    center('50',.60,86,serif,600,'#112a33')
    g.direction='ltr'
    center(diploma.reference,.765,34,sans,600,cream)
    g.direction=lang==='fa'?'rtl':'ltr'
    center('2026',.85,53,serif,'italic',gold)
    center('FINFREEDOMNETWORK.IO',.922,23,sans,500,gold)
    return
  }
  const story=h>w,shift=rows.length?0:.15
  center(title,.19+shift,story?69:54,serif,500,cream)
  center(edition,.246+shift,story?54:37,serif,'italic',gold)
  drawFacts(g,{rows,left:w*.13,right:w*.87,top:h*.29,bottom:h*.735,lang,story})
  center(greeting,rows.length ? .796 : .59,story?85:60,lang==='en'?script:serif,400,gold)
  center(tagline,rows.length ? .85 : .675,story?33:25,sans,500,cream)
  if(cutoff)center(cutoff,.90,story?27:21,sans,500,cream)
  center('FINFREEDOMNETWORK.IO',.939,story?23:18,sans,600,gold)
}
