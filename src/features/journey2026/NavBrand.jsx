import {artifacts} from './edition'

export default function NavBrand(){
  return <span className="ffn-festive-lockup"><span className="ffn-festive-crop"><img src={artifacts+'ffn.png'} alt="Fin Freedom Network"/></span>
    <span className="ffn-nav-spark" aria-hidden="true">&#10022;</span></span>
}
