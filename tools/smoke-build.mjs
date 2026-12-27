/**
 * Runs the built files in apps/web/dist, not the source, through create, add, lock, unlock.
 * Uses jsdom, so it checks the bundle and its logic. It does not check layout, or the
 * Content-Security-Policy, which only a real browser enforces.
 *
 *   npm run build && node tools/smoke-build.mjs
 */
import 'fake-indexeddb/auto'
import { readdirSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import assert from 'node:assert/strict'

const assets = new URL('../apps/web/dist/assets/', import.meta.url)
const file = (pattern) => new URL(readdirSync(assets).find((f) => pattern.test(f)), assets).href

const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: 'http://127.0.0.1:4173/', pretendToBeVisual: true })
const { window } = dom
for (const name of ['window', 'document', 'HTMLElement', 'HTMLIFrameElement', 'Node', 'Element', 'Event', 'FormData', 'MutationObserver'])
  Object.defineProperty(globalThis, name, { value: window[name] ?? window, configurable: true })
Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true })
for (const name of ['addEventListener', 'removeEventListener']) globalThis[name] = window[name].bind(window)

let started = 0
globalThis.Worker = class {
  dead = false
  scope = { postMessage: (data) => setTimeout(() => this.dead || this.onmessage({ data: structuredClone(data) })) }
  constructor() {
    this.loaded = (async () => {
      Object.defineProperty(globalThis, 'self', { value: this.scope, configurable: true })
      await import(`${file(/^vault\.worker.*\.js$/)}?run=${++started}`)
    })()
  }
  postMessage(data) {
    this.loaded.then(() => this.scope.onmessage({ data: structuredClone(data) }))
  }
  terminate() {
    this.dead = true
  }
}
await import(file(/^index.*\.js$/))

const text = () => window.document.body.textContent
const until = async (what, test) => {
  for (let i = 0; i < 200; i++) {
    const found = test()
    if (found) return console.log('ok  ', what), found
    await new Promise((r) => setTimeout(r, 25))
  }
  throw new Error(`Never happened: ${what}\n${text()}`)
}
const button = (name) => [...window.document.querySelectorAll('button')].find((b) => b.textContent.startsWith(name))
const input = (label) => [...window.document.querySelectorAll('label')].find((l) => l.textContent.startsWith(label))?.querySelector('input,textarea')
const type = (label, value) => {
  const el = input(label)
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, value)
  el.dispatchEvent(new window.Event('input', { bubbles: true }))
}
const PASSWORD = 'plum anchor violet tractor'

await until('first screen asks for a master password', () => input('Type it again'))
type('Master password', PASSWORD)
type('Type it again', PASSWORD)
button('Create vault').click()
;(await until('vault opens', () => button('Create item'))).click()
await until('form opens', () => input('Title'))
type('Title', 'Example mail')
type('Password', 'S3cret!value')
type('One-time code key', 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ')
button('Save').click()
await until('one-time code shows', () => /\d{3} \d{3}/.test(text()))
button('Lock').click()
await until('locks and shows only sealed data', () => text().includes('One entry') && !text().includes('Example mail'))
type('Master password', PASSWORD)
button('Unlock').click()
;(await until('unlocks', () => button('Example mail'))).click()
;(await until('item opens', () => button('Show'))).click()
await until('password reads back', () => text().includes('S3cret!value'))
assert.equal(started, 2, 'locking should end the first worker and unlocking start a second')
console.log('ok   locking replaced the worker')
process.exit(0)
