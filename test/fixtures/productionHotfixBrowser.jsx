import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import i18next from 'i18next'
import { I18nextProvider } from 'react-i18next'
import en from '../../src/locales/en/common.json'
import zh from '../../src/locales/zh/common.json'
import 'bootstrap/dist/css/bootstrap.min.css'
import '../../src/styles/variables.css'
import '../../src/styles/globals.css'
import '../../src/styles/foundation.css'
import '../../src/App.css'
import '../../src/Pages/Orbits/OrbitsPage.css'
import '../../src/Pages/FreedomPlus/FreedomPlusPage.css'
import FreedomPlusActivationCenter from '../../src/Pages/FreedomPlus/FreedomPlusActivationCenter.jsx'
import { FREEDOM_PLUS_LEVELS } from '../../src/Services/freedomPlus'
import Members from 'fixture:actual-members'

const i18n = i18next.createInstance()
await i18n.init({ lng: 'zh', fallbackLng: 'en', keySeparator: false, resources: { en: { translation: en }, zh: { translation: zh } } })
const wallet = n => '0x' + n.toString(16).padStart(40, '0')
const noop = () => {}
window.fixtureLanguage = language => i18n.changeLanguage(language)

function Fixture() {
  const [count, setCount] = useState(11)
  const [cycle, setCycle] = useState('current')
  const [state, setState] = useState('ready')
  window.fixtureState = setState
  const currentPositions = Array.from({ length: count }, (_, i) => ({ number: i + 1, occupant: wallet(i + 2), originalReferrer: wallet(1) }))
  const history = { 1: Array.from({ length: 39 }, (_, i) => ({ number: i + 1, occupant: wallet(i + 102), originalReferrer: wallet(1) })) }
  return <main style={{ maxWidth: 1400, margin: 'auto', padding: 12 }}>
    <section className="ffn-orbit-cockpit" style={{ position: 'relative', inset: 'auto', transform: 'none', opacity: 1, pointerEvents: 'auto', width: '100%', maxWidth: 520, margin: '0 auto 32px' }}>
      <label>Fixture positions <select aria-label="Fixture positions" value={count} onChange={event => setCount(Number(event.target.value))}>{[0, 3, 4, 6, 8, 9, 11, 12, 14, 39].map(n => <option key={n}>{n}</option>)}</select></label>
      <label>Fixture cycle <select aria-label="Fixture cycle" value={cycle} onChange={event => setCycle(event.target.value)}><option value="current">Current</option><option value="1">Archived</option></select></label>
      <Members owner={wallet(1)} currentPositions={currentPositions} history={history} cycle={cycle} />
    </section>
    <FreedomPlusActivationCenter
      account={wallet(1)} isConnected={state !== 'disconnected'} connect={noop}
      data={state === 'unavailable' || state === 'loading' ? null : { chain: { registered: false, usdtRaw: 100000000000n } }}
      loading={state === 'loading'} networkReady={state !== 'wrong-network'} networkName="Polygon Mainnet"
      levels={FREEDOM_PLUS_LEVELS} activeLevels={new Set()}
      progressionData={FREEDOM_PLUS_LEVELS.map(({ level }) => ({ level, activated: false }))} activationSummary={{ orbitSummaries: [] }}
      nextLevel={1} sponsor={wallet(2)} sponsorCode="FFN-TEST02" referralId="FFN-TEST01" busy=""
      gateway={{ registered: true, levelOneActive: true }} onRegister={noop} onActivate={noop} onViewOrbit={noop}
      selectedLevel={1} setSelectedLevel={noop} cycle="" setCycle={noop} loadOrbit={noop} visualOrbit={[]}
      selectedConfig={FREEDOM_PLUS_LEVELS[0]} selectedPosition={null} setSelectedPosition={noop}
      formatToken={String} short={address => address || '-'}
    />
  </main>
}
createRoot(document.getElementById('root')).render(<I18nextProvider i18n={i18n}><Fixture /></I18nextProvider>)
