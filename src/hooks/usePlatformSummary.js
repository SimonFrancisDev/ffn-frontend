import { useEffect, useSyncExternalStore } from 'react'
import { communitySummaryStore } from '../Services/communitySummary'

export function usePlatformSummary() {
  const snapshot = useSyncExternalStore(communitySummaryStore.subscribe, communitySummaryStore.getSnapshot)
  useEffect(() => { communitySummaryStore.load().catch(() => {}) }, [])
  return snapshot
}
