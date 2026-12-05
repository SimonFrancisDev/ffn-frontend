// One shared API refresh loop while observed and visible; never starts an RPC provider.
export function createCommunitySummaryStore(fetchSummary, { now = Date.now, ttlMs = 15000, browser = globalThis.window, document = globalThis.document } = {}) {
  let snapshot = { status: 'idle', payload: null, updatedAt: null }
  let inflight = null
  const listeners = new Set()
  let timer = null
  const refreshVisible = () => {
    if (!document?.hidden) load().catch(() => {})
  }
  const publish = (next) => {
    snapshot = next
    listeners.forEach(listener => listener())
  }
  const load = ({ force = false } = {}) => {
    if (inflight) return inflight
    if (!force && snapshot.status === 'ready' && now() - snapshot.updatedAt < ttlMs) {
      return Promise.resolve(snapshot.payload)
    }
    inflight = Promise.resolve().then(fetchSummary).then(payload => {
      if (payload?.ok === false || !payload?.data?.public) throw new Error('Invalid community summary')
      publish({ status: 'ready', payload, updatedAt: now() })
      return payload
    }).catch(error => {
      publish({ ...snapshot, status: 'error' })
      throw error
    }).finally(() => { inflight = null })
    publish({ ...snapshot, status: 'loading' })
    return inflight
  }
  return {
    load,
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener)
      if (listeners.size === 1 && browser && document) {
        timer = browser.setInterval(refreshVisible, 30000)
        browser.addEventListener('focus', refreshVisible)
        document.addEventListener('visibilitychange', refreshVisible)
      }
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0 && browser && document) {
          browser.clearInterval(timer)
          timer = null
          browser.removeEventListener('focus', refreshVisible)
          document.removeEventListener('visibilitychange', refreshVisible)
        }
      }
    },
  }
}
