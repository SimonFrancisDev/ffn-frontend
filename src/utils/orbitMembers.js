const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000'

export function buildOrbitMembers({ owner, currentPositions = [], cycle = 'current', history = {} }) {
  const source = cycle === 'current' ? currentPositions : (history[String(cycle)] || [])
  const positions = source.filter(position => position?.occupant && position.occupant.toLowerCase() !== ZERO_ADDRESS)
    .slice().sort((a, b) => Number(a.number ?? a.position) - Number(b.number ?? b.position))
  const normalizedOwner = String(owner || '').toLowerCase()
  const isDirect = position => {
    const referrer = position.originalReferrer || position.referrer || position.occupantReferrer
    return referrer && referrer.toLowerCase() !== ZERO_ADDRESS
      ? referrer.toLowerCase() === normalizedOwner
      : position.occupantType === 'downline'
  }
  return {
    positions,
    downlines: positions.filter(isDirect),
    others: positions.filter(position => !isDirect(position) && position.occupant.toLowerCase() !== normalizedOwner),
  }
}
