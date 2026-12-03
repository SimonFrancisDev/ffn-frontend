export function canShowNftBalances({ account, isConnected, registered, networkReady, loading }) {
  return Boolean(account && isConnected && registered === true && networkReady && !loading)
}
