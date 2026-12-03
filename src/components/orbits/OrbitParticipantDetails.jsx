import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, Copy, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { copyText } from '../../utils/clipboard'
import './OrbitParticipantDetails.css'

export function CopyableOrbitValue({ value, label, onOpen }) {
  const { t } = useTranslation()
  const [result, setResult] = useState('')
  useEffect(() => { setResult('') }, [value])
  useEffect(() => {
    if (!result) return undefined
    const timer = setTimeout(() => setResult(''), 2500)
    return () => clearTimeout(timer)
  }, [result])
  const copyLabel = t('orbitIdentity.copy', { defaultValue: 'Copy {{label}}', label })
  return <span className="orbit-copy-value">
    {onOpen && value
      ? <button type="button" className="orbit-copy-value__link" onClick={event => { event.stopPropagation(); onOpen() }}>{value}</button>
      : <span className="orbit-copy-value__text" dir="ltr">{value || t('orbitIdentity.unavailable', { defaultValue: 'Unavailable' })}</span>}
    {value && <button type="button" className="orbit-copy-value__button" title={copyLabel} aria-label={copyLabel}
      onClick={async event => {
        event.stopPropagation()
        try { setResult(await copyText(value) ? 'copied' : 'failed') } catch { setResult('failed') }
      }}>{result === 'copied' ? <Check size={16} /> : <Copy size={16} />}</button>}
    <span className="orbit-copy-value__status" role="status">{result === 'copied'
      ? t('orbitIdentity.copied', { defaultValue: 'Copied' })
      : result === 'failed' ? t('orbitIdentity.copyFailed', { defaultValue: 'Could not copy. Select the text to copy it.' }) : ''}</span>
  </span>
}

export default function OrbitParticipantDetails({ address, referralId, onOpen }) {
  const { t } = useTranslation()
  if (!/^0x[\da-f]{40}$/i.test(address || '') || /^0x0{40}$/i.test(address)) return null
  const walletLabel = t('orbitIdentity.wallet', { defaultValue: 'Wallet address' })
  const idLabel = t('orbitIdentity.id', { defaultValue: 'User ID' })
  return <span className="orbit-participant-details">
    <span className="orbit-participant-details__field"><span className="orbit-participant-details__label">{idLabel}</span><CopyableOrbitValue value={referralId} label={idLabel} onOpen={onOpen} /></span>
    <span className="orbit-participant-details__field"><span className="orbit-participant-details__label">{walletLabel}</span><CopyableOrbitValue value={address} label={walletLabel} /></span>
  </span>
}

// A portal keeps the copy controls clear of the orbit's zoom/clipping containers.
export function OrbitIdentityTrigger({ children, address, referralId, position }) {
  const { t } = useTranslation()
  const [anchor, setAnchor] = useState(null)
  const [point, setPoint] = useState({ left: 8, top: 8 })
  const panel = useRef(null)
  const timer = useRef(null)
  const cancelClose = () => clearTimeout(timer.current)
  const closeLater = () => { cancelClose(); timer.current = setTimeout(() => setAnchor(null), 250) }
  const show = event => {
    if (!address || /^0x0{40}$/i.test(address)) return
    cancelClose()
    if (panel.current?.contains(event.target)) return
    setAnchor(event.target.closest('[data-orbit-state], .fp-orbit-node') || event.target)
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => { setAnchor(null) }, [address, position])
  useEffect(() => {
    if (!anchor || !panel.current) return undefined
    const place = () => {
      const rect = anchor.getBoundingClientRect(), popup = panel.current.getBoundingClientRect()
      setPoint({
        left: Math.max(8, Math.min(window.innerWidth - popup.width - 8, rect.left + rect.width / 2 - popup.width / 2)),
        top: Math.max(8, Math.min(window.innerHeight - popup.height - 8, rect.bottom + popup.height + 8 <= window.innerHeight ? rect.bottom + 8 : rect.top - popup.height - 8)),
      })
    }
    place()
    const resize = new ResizeObserver(place)
    resize.observe(panel.current)
    const escape = event => { if (event.key === 'Escape') setAnchor(null) }
    const outside = event => { if (!panel.current?.contains(event.target) && !anchor.contains(event.target)) setAnchor(null) }
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    document.addEventListener('keydown', escape)
    document.addEventListener('pointerdown', outside)
    return () => {
      resize.disconnect()
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
      document.removeEventListener('keydown', escape)
      document.removeEventListener('pointerdown', outside)
    }
  }, [anchor])
  const title = t('orbitIdentity.position', { defaultValue: 'Position {{position}}', position })
  return <span className="orbit-identity-trigger"
    onPointerEnter={event => { if (event.pointerType === 'mouse') show(event) }}
    onPointerLeave={closeLater}
    onFocus={event => { if (!panel.current?.contains(event.target) && event.target.matches(':focus-visible')) show(event); else cancelClose() }}
    onBlur={event => { if (!panel.current?.contains(event.relatedTarget) && !event.currentTarget.contains(event.relatedTarget)) closeLater() }}>
    {children}
    {anchor && createPortal(<section ref={panel} className="orbit-identity-popover" role="dialog" aria-label={title}
      style={point} onPointerEnter={cancelClose} onPointerLeave={closeLater}
      onClick={event => event.stopPropagation()} onPointerDown={event => event.stopPropagation()}>
      <header><strong>{title}</strong><button type="button" onClick={() => setAnchor(null)} aria-label={t('orbitIdentity.close', { defaultValue: 'Close identity details' })}><X size={16} /></button></header>
      <OrbitParticipantDetails address={address} referralId={referralId} />
    </section>, document.body)}
  </span>
}
