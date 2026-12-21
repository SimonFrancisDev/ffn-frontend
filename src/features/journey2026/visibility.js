// Public decoration eligibility only. No wallet prompts, blockchain calls or stored rank.
export function observeVisibility({ url, wallet, publish, page = document, request = fetch }) {
  let timer, active, stopped = false
  async function refresh() {
    clearTimeout(timer)
    active?.abort()
    if (stopped || page.hidden) {
      if (!stopped) publish(false)
      return
    }
    const controller = new AbortController()
    active = controller
    const deadline = setTimeout(() => controller.abort(), 8000)
    try {
      const res = await request(url, {
        method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wallet }), signal: controller.signal,
      })
      const data = res.ok && await res.json()
      if (!stopped && active === controller) publish(!controller.signal.aborted && data?.visible === true)
    } catch {
      if (!stopped && active === controller) publish(false)
    } finally {
      clearTimeout(deadline)
      if (!stopped && active === controller && !page.hidden) timer = setTimeout(refresh, 30000)
    }
  }
  page.addEventListener('visibilitychange', refresh)
  refresh()
  return () => {
    stopped = true
    clearTimeout(timer)
    active?.abort()
    page.removeEventListener('visibilitychange', refresh)
  }
}
