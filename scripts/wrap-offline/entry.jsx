import {createRoot} from 'react-dom/client'
import i18n from 'i18next'
import {initReactI18next} from 'react-i18next'
import JourneyPlayer from '../../src/features/journey2026/JourneyPlayer'
import {editionPin} from '../../src/features/journey2026/edition'
import {sheets} from 'offline-sheets'

// An example, deliberately unbound to any wallet or account.
const example={label:'Sample / fictional figures',action:'View sample Wrap',
  description:'Preview all eight slides with fictional figures. No wallet or sign-in is used.',
  view:{state:'member',edition:editionPin,joined:'2026-12-01',days:17,
    counts:{ffLevels:4,plusLevels:2,p4:3,p12:1,p39:0,ffAuto:1,ffRecycles:4},
    rewards:{USDT:{raw:'28500000',decimals:6},FGT:{raw:'10000000',decimals:6},FGTr:{raw:'5000000',decimals:6}}}}

i18n.use(initReactI18next).init({lng:'en',fallbackLng:false,resources:{en:{translation:{}}}}).then(()=>{
  createRoot(document.getElementById('preview')).render(<JourneyPlayer example={example} inlineSheets={sheets}/>)
})
