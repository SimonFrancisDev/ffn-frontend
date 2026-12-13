import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'

const read = path => readFileSync(new URL('../' + path, import.meta.url))
const zh = JSON.parse(read('src/locales/zh/common.json'))

test('Chinese Services menu uses the five requested terms', () => {
  for (const [key, value] of Object.entries({
    freedomPlusProgram: '自由增强版计划', freedomNftProgram: '财务自由 NFT 计划',
    finFreedomCoin: '财务自由代币 (FFC)', finFreedomMarketplace: 'FFN 交易市场',
    finFreedomInstitute: '财务自由研究院',
  })) assert.equal(zh[`navbar.menus.services.${key}.label`], value)
})

test('each listed Support PDF has a complete preview set from the current original', () => {
  const manifest = JSON.parse(read('src/Pages/Support/slidePreviews.json'))
  const sources = [...read('src/Pages/Support/SupportPage.jsx').toString().matchAll(/src: '(\/docs\/[^']+\.pdf)'/g)].map(m => m[1])
  assert.ok(sources.length)
  assert.deepEqual(Object.keys(manifest).sort(), sources.sort())
  for (const [source, { pages, base, sha256 }] of Object.entries(manifest)) {
    assert.equal(createHash('sha256').update(read('public' + source)).digest('hex'), sha256)
    assert.ok(Number.isInteger(pages) && pages > 0)
    assert.equal(readdirSync(new URL('../public' + base, import.meta.url)).length, pages)
    for (let n = 1; n <= pages; n++) {
      const bytes = read(`public${base}/${n}.webp`)
      assert.equal(bytes.toString('ascii', 0, 4), 'RIFF')
      assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
      assert.equal(bytes.readUInt32LE(4) + 8, bytes.length)
    }
  }
})
