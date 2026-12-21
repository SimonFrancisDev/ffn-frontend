import {artifacts} from './edition'

export default function NavBrand(){
  return <span className="ffn-festive-lockup"><span className="ffn-festive-crop"><img src={artifacts+'ffn.png'} alt="Fin Freedom Network"/></span>
    <img className="ffn-nav-cap" src={artifacts+'santa-cap.svg'} alt=""/></span>
}
