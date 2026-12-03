import NftPoolSummary from './NftPoolSummary'

// Do not mount the shared summary store for visitors without verified access.
export default function RegisteredNftPoolSummary({ allowed = false }) {
  if (!allowed) return null
  return <section className="fn-pool-band"><NftPoolSummary layout="wide" /></section>
}
