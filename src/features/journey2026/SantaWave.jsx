import {useEffect,useRef} from 'react'
import {art as imageUrl} from './art'

const frames=Array.from({length:46},(_,index)=>{
  const frame=Math.min(44,index)
  return {backgroundPosition:(frame%9)*12.5+'% '+Math.floor(frame/9)*25+'%',easing:'steps(1,end)'}
})

export default function SantaWave({repeat=false}){
  const art=useRef(null)
  useEffect(()=>{
    const reduce=matchMedia('(prefers-reduced-motion: reduce)')
    let animation,timer
    function stop(){clearTimeout(timer);animation?.cancel()}
    function wave(){
      stop()
      if(document.hidden||reduce.matches||!art.current?.animate)return
      animation=art.current.animate(frames,{duration:3000,iterations:1})
      if(repeat)timer=setTimeout(wave,18000)
    }
    wave();reduce.addEventListener('change',wave);document.addEventListener('visibilitychange',wave)
    return ()=>{stop();reduce.removeEventListener('change',wave);document.removeEventListener('visibilitychange',wave)}
  },[repeat])
  return <span ref={art} className="santa-wave" aria-hidden="true" style={{backgroundImage:'url('+imageUrl('santa-wave.png')+')'}}/>
}
