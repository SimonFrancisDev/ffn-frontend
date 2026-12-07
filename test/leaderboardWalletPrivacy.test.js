import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import babel from '@babel/core'

const source = readFileSync(new URL('../src/Pages/Community/CommunityPage.jsx', import.meta.url), 'utf8')
const ast = babel.parseSync(source, { configFile: false, babelrc: false, parserOpts: { plugins: ['jsx'] } })
const formatter = ast.program.body.find(node => node.type === 'FunctionDeclaration' && node.id.name === 'maskLeaderboardWallet')

test('leaderboard wallets show six original characters at each end and exactly six stars', () => {
  assert.ok(formatter, 'leaderboard must use its own masked wallet formatter')
  const mask = vm.runInNewContext(`(${source.slice(formatter.start, formatter.end)})`)
  assert.equal(mask('0x1234567890abcdef1234567890abcdef12345AbC'), '0x1234******345AbC')
  for (const value of ['', null, undefined, '0x1234', 'not a wallet']) assert.equal(mask(value), '---')
})

test('both leaderboard views mask wallets and have no full-wallet copy controls or hover reveal', () => {
  const preview = source.slice(source.indexOf('<section className="community-leaderboard">'), source.indexOf('</section>', source.indexOf('<section className="community-leaderboard">')))
  const modal = source.slice(source.indexOf('<div className="leaderboard-modal__body">'))
  for (const fragment of [preview, modal]) {
    assert.match(fragment, /maskLeaderboardWallet\(fullAddress\)/)
    assert.doesNotMatch(fragment, /copyText\(fullAddress|>\s*\{fullAddress\}\s*</)
    assert.doesNotMatch(fragment, /(?:title|aria-label|data-wallet|data-address)=\{fullAddress\}/)
    assert.match(fragment, /onCopy=\{\(event\) => event\.preventDefault\(\)\}/)
  }
  assert.doesNotMatch(preview, /leaderboard-address-hover|leaderboard-copy-btn/)
  assert.doesNotMatch(modal, /leaderboard\.copyWallet/)
  assert.match(modal, /copyText\(referralId, 'identity'\)/, 'FFN ID copying is unchanged')
  assert.match(modal, /handleLeaderboardProfile\(fullAddress\)/, 'existing profile navigation is preserved')
})
