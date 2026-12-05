const amount = value => typeof value === 'string' && /^\d+(?:\.\d+)?$/.test(value) ? value : null

export function readPlatformFinancialMetrics(payload) {
  const data = payload?.data?.public || {}
  const nft = data.nftRewardPool || {}
  const ops = data.devOperations || {}
  const field = (object, name, fallback) => Object.hasOwn(object, name) ? object[name] : fallback
  return {
    totalGenerated: amount(field(data, 'totalGeneratedVolume', data.generatedGross)),
    systemCharge: amount(data.systemChargeTotal),
    nftAccumulated: amount(field(nft, 'totalInflow', data.nftPoolAllocated)),
    nftDistributed: amount(field(nft, 'totalDistributed', data.nftPoolDistributed)),
    nftCurrent: data.nftPoolBalanceVerified === true || nft.balanceVerified === true
      ? amount(field(nft, 'currentBalance', data.nftPoolLiveBalance)) : null,
    operationsAccumulated: amount(field(ops, 'totalInflow', data.operationsAllocated)),
    operationsDisbursed: amount(field(ops, 'totalUtilized', data.operationsUtilized)),
    operationsCurrent: data.operationsBalanceVerified === true || ops.balanceVerified === true
      ? amount(field(ops, 'currentBalance', data.operationsLiveBalance)) : null,
  }
}
