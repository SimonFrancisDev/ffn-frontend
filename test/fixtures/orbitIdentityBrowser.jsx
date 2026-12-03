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
import FreedomPlusFocusedOrbit from '../../src/Pages/FreedomPlus/FreedomPlusFocusedOrbit.jsx'
import RegisteredNftPoolSummary from '../../src/components/metrics/RegisteredNftPoolSummary.jsx'
import { canShowNftBalances } from '../../src/utils/nftVisibility.js'
import { FREEDOM_PLUS_LEVELS } from '../../src/Services/freedomPlus'

const i18n = i18next.createInstance()
await i18n.init({ lng: 'en', fallbackLng: 'en', keySeparator: false, resources: { en: { translation: en }, zh: { translation: zh } } })
window.fixtureLanguage = language => i18n.changeLanguage(language)
const wallet = n => '0x' + n.toString(16).padStart(40, '0')
const noop = () => {}
function Fixture() {
  const [selectedPosition, setSelectedPosition] = useState(null)
  const [access, setAccess] = useState('guest')
  const [level, setLevel] = useState(1)
  const config = FREEDOM_PLUS_LEVELS[level - 1]
  const positions = Array.from({ length: config.positions }, (_, i) => ({
    position: i + 1, ring: i < 3 ? 1 : i < 12 ? 2 : 3, cycle: 1,
    participant: wallet(i + 2), participantReferralId: `FFN-TEST${i + 2}`,
    structuralParent: wallet(1), amount: '10000000', financial: true,
    txHash: '0x' + '1'.repeat(64), blockNumber: 1, activationId: 'test-activation', placementId: 'test-placement', payments: [],
  }))
  window.fixtureAccess = setAccess
  window.fixtureLevel = setLevel
  const allowed = canShowNftBalances({
    account: access === 'disconnected' ? null : wallet(1),
    isConnected: access !== 'disconnected', registered: access !== 'guest' && access !== 'unknown',
    networkReady: access !== 'wrong-network', loading: access === 'loading',
  })
  return <main className="freedom-plus-page" style={{ maxWidth: 1000, margin: 'auto' }}>
    <div data-testid="nft-pool"><RegisteredNftPoolSummary allowed={allowed} /></div>
    <FreedomPlusFocusedOrbit account={wallet(1)} levels={FREEDOM_PLUS_LEVELS} activeLevels={new Set([1, 2, 3, 4, 5, 6, 7])}
      selectedLevel={level} setSelectedLevel={setLevel} cycle="" setCycle={noop}
      positions={positions} config={config} cycles={[1]} loading={false}
      selectedPosition={selectedPosition} setSelectedPosition={setSelectedPosition} onRefresh={noop} onBack={noop} />
  </main>
}
createRoot(document.getElementById('root')).render(<I18nextProvider i18n={i18n}><Fixture /></I18nextProvider>)
