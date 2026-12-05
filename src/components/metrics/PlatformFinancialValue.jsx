import { useTranslation } from 'react-i18next'
import { usePlatformSummary } from '../../hooks/usePlatformSummary'
import { readPlatformFinancialMetrics } from '../../utils/platformFinancialMetrics'
import AnimatedMetricValue from './AnimatedMetricValue'

export default function PlatformFinancialValue({ metric }) {
  const { t } = useTranslation()
  const snapshot = usePlatformSummary()
  const value = readPlatformFinancialMetrics(snapshot.payload)[metric]
  const stale = snapshot.status === 'error' || snapshot.payload?.data?.public?.accountingStatus === 'stale'
  return <span data-platform-metric={metric}>
    {value === null || value === undefined
      ? t('nftPoolMetrics.unavailable', { defaultValue: 'Unavailable' })
      : <AnimatedMetricValue value={value} prefix="$" decimals={2} />}
    {stale && value != null && <small role="status" style={{ display: 'block', fontSize: '12px' }}>
      {t('accounting.stale', { defaultValue: 'Last verified value; refresh pending' })}
    </small>}
  </span>
}
