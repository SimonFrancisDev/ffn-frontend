// Only the ribbons, stars and constellation lines have ink. Leave the sky transparent.
export function drawNightFrame(g,w,h,trim){
  g.save()
  let seed=202612
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  function star(x,y,r,color){
    g.fillStyle=color;g.beginPath();g.moveTo(x,y-r);g.quadraticCurveTo(x+r*.07,y-r*.08,x+r*.7,y)
    g.quadraticCurveTo(x+r*.07,y+r*.08,x,y+r);g.quadraticCurveTo(x-r*.07,y+r*.08,x-r*.7,y)
    g.quadraticCurveTo(x-r*.07,y-r*.08,x,y-r);g.fill()
  }
  for(let side=0;side<2;side++){
    g.save();if(side){g.translate(w,h);g.rotate(Math.PI)}
    for(let i=0;i<300;i++){
      const t=rnd(),spread=(rnd()+rnd()+rnd()-1.5)*(13+55*t)
      const x=84+270*(1-t)**2+spread,y=100+t*h*.68+spread*.35,r=rnd()
      g.globalAlpha=.24+.62*r
      if(i%43===0)star(x,y,4+4*r,'#ebcf93')
      else{g.fillStyle=['#b6c8e6','#e9d9ae','#83bfbf'][i%3];g.beginPath();g.arc(x,y,.65+r*1.9,0,Math.PI*2);g.fill()}
    }
    g.globalAlpha=1
    const points=[[.08,.24],[.117,.20],[.093,.16],[.154,.13],[.18,.15]]
    g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x*w,y*h):g.moveTo(x*w,y*h))
    g.strokeStyle='rgba(171,196,218,.49)';g.lineWidth=1.3;g.stroke()
    for(const [x,y] of points)star(x*w,y*h,5,'#dac599')
    g.restore()
  }
  function ribbon(x,y,length,wide,angle){
    g.save();g.translate(x,y);g.rotate(angle)
    const silk=g.createLinearGradient(0,0,0,wide)
    for(const [at,col] of [[0,'#4d1527'],[.12,'#aa4758'],[.29,'#853146'],[.64,'#641e33'],[.87,'#95374d'],[1,'#4b1627']])silk.addColorStop(at,col)
    g.fillStyle=silk;g.fillRect(0,0,length,wide)
    for(const pos of [2,wide-3]){g.fillStyle='#d1ac72';g.fillRect(0,pos,length,1.6)}
    g.strokeStyle='#e6ba875e';g.lineWidth=1.2;g.setLineDash([4,6]);g.beginPath();g.moveTo(0,wide-6);g.lineTo(length,wide-6);g.stroke();g.restore()
  }
  ribbon(39,34,h-68,20,Math.PI/2);ribbon(w-39,h-34,h-68,20,-Math.PI/2)
  ribbon(17,40,w-34,42,0);ribbon(17,h-87,w-34,40,0)
  g.strokeStyle='#bfa06e';g.lineWidth=1.6;g.strokeRect(29,31,w-58,h-63)
  for(const [x,y,flipX,flipY] of [[17,40,1,1],[w-17,40,-1,1],[17,h-46,1,-1],[w-17,h-46,-1,-1]]){
    g.save();g.translate(x,y);g.scale(flipX,flipY)
    g.beginPath();g.moveTo(0,4);g.lineTo(23,22);g.lineTo(38,88);g.lineTo(22,79);g.lineTo(10,94);g.closePath()
    g.fillStyle='#8c3349';g.fill();g.strokeStyle='#c6a16a';g.lineWidth=1.7;g.stroke()
    g.drawImage(trim,0,-10,198,57);g.restore()
  }
  g.restore()
}
