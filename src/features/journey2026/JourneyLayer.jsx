import { Component, lazy, Suspense, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useSession } from '../../context/SessionContext'
import { getApiUrl } from '../../Services/apiConfig'
import { DECIMAL_CHAIN_ID } from '../../constants/addresses'
import { observeVisibility } from './visibility'

const Campaign = lazy(() => import('./JourneyCampaign'))

export function useJourneyVisibility(account) {
  const wallet = account?.toLowerCase() || null
  const [allowed, setAllowed] = useState(undefined)
  useEffect(() => {
    if (Number(DECIMAL_CHAIN_ID) !== 137) return
    return observeVisibility({
      url: getApiUrl('/api/journey/2026/visibility'), wallet,
      publish: visible => setAllowed(visible ? wallet : undefined),
    })
  }, [wallet])
  return allowed === wallet
}

// A failed optional import or player render must not replace an operational page.
class JourneyBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? null : this.props.children }
}

export function JourneyLayer(props) {
  const { isAcknowledged } = useSession()
  const { pathname } = useLocation()
  return <JourneyBoundary><Suspense fallback={null}>
    <Campaign {...props} autoReady={isAcknowledged}
      blocked={!isAcknowledged && ['/', '/home'].includes(pathname)} />
  </Suspense></JourneyBoundary>
}
