import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import i18next from 'i18next'
import { I18nextProvider } from 'react-i18next'
import en from '../../src/locales/en/common.json'
import zh from '../../src/locales/zh/common.json'
import it from '../../src/locales/it/common.json'
import fa from '../../src/locales/fa/common.json'
import 'bootstrap/dist/css/bootstrap.min.css'
import '../../src/styles/variables.css'
import '../../src/styles/globals.css'
import '../../src/styles/foundation.css'
import '../../src/App.css'
import '../../src/Pages/FreedomPlus/FreedomPlusPage.css'
import AppShell from '../../src/components/Layout/AppShell/AppShell.jsx'
import FreedomPlusActivationCenter from '../../src/Pages/FreedomPlus/FreedomPlusActivationCenter.jsx'
import { FREEDOM_PLUS_LEVELS } from '../../src/Services/freedomPlus'
import FFreedomHeader from 'fixture:activation-header'

const i18n = i18next.createInstance()
await i18n.init({ lng: 'en', fallbackLng: 'en', keySeparator: false,
  resources: { en: { translation: en }, zh: { translation: zh }, it: { translation: it }, fa: { translation: fa } } })
const wallet = '0x0000000000000000000000000000000000000001'
const noop = () => {}
function Fixture() {
  const [fixture, setFixture] = useState({ program: 'ff', state: 'registered' })
  window.setActivationFixture = async next => {
    await i18n.changeLanguage(next.language || 'en')
    document.documentElement.dir = next.language === 'fa' ? 'rtl' : 'ltr'
    document.documentElement.dataset.theme = next.theme || 'dark'
    document.documentElement.style.fontSize = next.largeText ? '24px' : '16px'
    setFixture(next)
  }
  const { state } = fixture
  const activeLevels = new Set(state === 'unregistered' ? [] : [1, 2, 3, 4])
  return <AppShell>{fixture.program === 'ff'
    ? <FFreedomHeader state={state} />
    : <main className="freedom-plus-activation-shell"><FreedomPlusActivationCenter
      account={wallet} isConnected={state !== 'disconnected'} connect={noop}
      data={{ chain: { registered: state !== 'unregistered', usdtRaw: 100000000000n } }} loading={false}
      networkReady={state !== 'error'} networkName="Polygon Mainnet" levels={FREEDOM_PLUS_LEVELS}
      activeLevels={activeLevels} progressionData={FREEDOM_PLUS_LEVELS.map(c => ({ level: c.level, activated: activeLevels.has(c.level) }))}
      activationSummary={{ orbitSummaries: [] }} nextLevel={activeLevels.size + 1}
      sponsor={wallet} sponsorCode={state === 'long-values' ? wallet : 'FFN-TEST02'}
      referralId={state === 'long-values' ? wallet : 'FFN-TEST01'} busy=""
      gateway={{ registered: true, levelOneActive: true }} onRegister={noop} onActivate={noop} onViewOrbit={noop}
      selectedLevel={1} setSelectedLevel={noop} cycle="" setCycle={noop} loadOrbit={noop} visualOrbit={[]}
      selectedConfig={FREEDOM_PLUS_LEVELS[0]} selectedPosition={null} setSelectedPosition={noop}
      formatToken={String} short={address => address || '-'}
    /></main>}</AppShell>
}
createRoot(document.getElementById('root')).render(<I18nextProvider i18n={i18n}><Fixture /></I18nextProvider>)
