import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import vm from 'node:vm'
import babel from '@babel/core'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const parse = source => babel.parseSync(source, { configFile: false, babelrc: false, parserOpts: { plugins: ['jsx'] } })
const en = JSON.parse(read('src/locales/en/common.json'))
const zh = JSON.parse(read('src/locales/zh/common.json'))
const placeholders = value => [...value.matchAll(/{{([^}]+)}}/g)].map(match => match[1]).sort()

test('all literal activation translations exist in English and Chinese with matching placeholders', () => {
  for (const [file, helper, prefix] of [
    ['ActivationCenter/ActivationCenterPage', 'activationT', 'activationCenterPage.'],
    ['FreedomPlus/FreedomPlusActivationCenter', 'fpT', 'freedomPlusActivation.'],
    ['FreedomPlus/FreedomPlusPage', 'fpT', 'freedomPlusActivation.'],
  ]) {
    babel.traverse(parse(read('src/Pages/' + file + '.jsx')), {
      CallExpression({ node }) {
        if (node.callee.name !== helper || node.arguments[0]?.type !== 'StringLiteral') return
        const key = prefix + node.arguments[0].value
        assert.ok(en[key], `English: ${key}`)
        assert.ok(zh[key], `Chinese: ${key}`)
        assert.deepEqual(placeholders(zh[key]), placeholders(en[key]), key)
      },
    })
  }
})

test('Freedom Plus activation UI has no untranslated English JSX text except brands and token symbols', () => {
  babel.traverse(parse(read('src/Pages/FreedomPlus/FreedomPlusActivationCenter.jsx')), {
    JSXText({ node }) {
      const value = node.value.trim()
      if (!/[A-Za-z]/.test(value)) return
      assert.ok(['Freedom-Plus', 'USDT', 'FPT', 'FPTr', 'T'].includes(value), value)
    },
  })
})

for (const file of ['src/Pages/Landing/LandingPage.jsx', 'src/components/Footer/Footer.jsx']) {
  test(`${file}: live FP/NFT links use valid routes without opening unfinished programs`, () => {
    const source = read(file)
    let programs
    babel.traverse(parse(source), {
      VariableDeclarator({ node }) {
        if (node.id.name === 'PROGRAMS') programs = vm.runInNewContext('(' + source.slice(node.init.start, node.init.end) + ')')
      },
    })
    for (const [id, route] of [['freedom-plus-program', 'freedomPlus'], ['freedom-nft-program', 'freedomNft']]) {
      const program = programs.find(item => item.id === id)
      assert.equal(program.isLive, true)
      assert.equal(program.route, route)
    }
    for (const program of programs.filter(item => !['f-freedom-program', 'freedom-plus-program', 'freedom-nft-program'].includes(item.id))) {
      assert.equal(program.isLive, false, program.id)
    }
  })
}

test('all supported locales use their live-program status for FP and NFT', () => {
  for (const locale of readdirSync(new URL('../src/locales/', import.meta.url))) {
    const data = JSON.parse(read(`src/locales/${locale}/common.json`))
    for (const prefix of ['landingPage', 'footer']) {
      for (const program of ['freedom-plus-program', 'freedom-nft-program']) {
        assert.equal(data[`${prefix}.programs.${program}.status`], data[`${prefix}.programs.f-freedom-program.status`], `${locale}: ${prefix}.${program}`)
      }
    }
  }
})
