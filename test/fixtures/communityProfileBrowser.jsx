import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom'
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { SpaceProvider, useSpace } from '../../src/context/SpaceContext'
import { OverlayProvider } from '../../src/components/overlay'
import { ToastProvider } from '../../src/components/feedback'
import CommunityPage from '../../src/Pages/Community/CommunityPage'
import AccountPage from '../../src/Pages/Account/AccountPage'

await i18n.use(initReactI18next).init({ lng: 'en', fallbackLng: 'en', resources: { en: { translation: {} } } })

function StateProbe() {
  const { connectedAddress, subjectAddress, mode, canTransact } = useSpace()
  const location = useLocation()
  return <output hidden id="profile-test-state">{JSON.stringify({ connectedAddress, subjectAddress, mode, canTransact, path: location.pathname, state: location.state })}</output>
}

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <SpaceProvider walletAddress="0x0000000000000000000000000000000000000001">
      <OverlayProvider><ToastProvider>
        <Link to="/community">Community</Link>
        <StateProbe />
        <Routes>
          <Route path="/community" element={<CommunityPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/orbits" element={<h1>Orbit route</h1>} />
        </Routes>
      </ToastProvider></OverlayProvider>
    </SpaceProvider>
  </BrowserRouter>
)
