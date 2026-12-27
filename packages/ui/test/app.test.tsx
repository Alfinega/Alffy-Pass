// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import '@vitest/web-worker'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from '../src/App.tsx'
import { webLink } from '../src/labels.ts'
import { vault } from '../src/vault-client.ts'

// jsdom's TextEncoder answers with Node's Uint8Array, not jsdom's, and libsodium checks. A browser has only one.
vi.hoisted(() => {
  globalThis.Uint8Array = new TextEncoder().encode('').constructor as Uint8ArrayConstructor
})

const PASSWORD = 'plum anchor violet tractor'
const TOTP = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'
const wait = { timeout: 3_000 }

async function wipeDb() {
  await new Promise<void>((resolve) => {
    const open = indexedDB.open('alffy-pass', 1)
    open.onupgradeneeded = () => {
      open.result.createObjectStore('header')
      open.result.createObjectStore('items', { keyPath: 'id' })
    }
    open.onsuccess = () => {
      const t = open.result.transaction(['header', 'items'], 'readwrite')
      t.objectStore('header').clear()
      t.objectStore('items').clear()
      t.oncomplete = () => (open.result.close(), resolve())
    }
  })
}

beforeEach(wipeDb)
afterEach(() => {
  vault.lock()
  cleanup()
  vi.restoreAllMocks()
})

const user = userEvent.setup()
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const click = (name: string | RegExp) => user.click(button(name))

async function createVault() {
  render(<App />)
  await user.type(await screen.findByLabelText('Master password'), PASSWORD)
  await user.type(screen.getByLabelText('Type it again'), PASSWORD)
  await click('Create vault')
  await screen.findByRole('button', { name: 'Lock' }, wait)
}
async function addLogin(over: Record<string, string> = {}) {
  await click('Create item')
  const values = { Title: 'Example mail', 'Username or email': 'sample.user', Password: 'S3cret!value', Website: 'mail.example', 'One-time code key': TOTP, ...over }
  for (const [label, value] of Object.entries(values)) await user.type(screen.getByLabelText(label), value)
  await click('Save')
  await screen.findByRole('heading', { name: values.Title })
}
async function unlock(password: string) {
  await user.type(await screen.findByLabelText('Master password'), password)
  await click('Unlock')
}

it('create a vault, add a login, lock, fail with a wrong password, unlock, and read it back', async () => {
  await createVault()
  await addLogin()
  await click('Lock')

  await screen.findByText(/Your vault is locked/)
  const page = document.body.textContent!
  expect(page).toContain('One entry')
  for (const secret of ['Example mail', 'sample.user', 'S3cret', 'mail.example', TOTP]) expect(page).not.toContain(secret)

  await unlock('plum anchor violet tractors')
  expect(await screen.findByRole('alert', {}, wait)).toHaveProperty('textContent', 'That master password does not open this vault.')
  await user.clear(screen.getByLabelText('Master password'))
  await unlock(PASSWORD)

  await user.click(await screen.findByRole('button', { name: /Example mail/ }, wait))
  await screen.findByRole('heading', { name: 'Example mail' })
  expect(document.body.textContent).not.toContain('S3cret!value') // hidden until asked for
  await click('Show password')
  expect(screen.getByText('S3cret!value')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'mail.example' }).getAttribute('href')).toBe('https://mail.example/')
})

it('shows the rolling code on the item and on the codes page, and never the key', async () => {
  await createVault()
  await addLogin()
  expect((await screen.findByRole('button', { name: /^Copy code \d{6}$/ }, wait)).textContent).toMatch(/^\d{3} \d{3}\d+s$/)
  await click(/One-time codes/)
  const list = screen.getByRole('region', { name: 'Items' })
  expect(within(list).getByRole('button', { name: /^Copy code \d{6}$/ })).toBeTruthy()
  expect(document.body.textContent).not.toContain(TOTP)
})

it('explains a bad code key and keeps what was typed', async () => {
  await createVault()
  await click('Create item')
  await user.type(screen.getByLabelText('Title'), 'Site')
  await user.type(screen.getByLabelText('One-time code key'), '0189')
  await click('Save')
  expect((await screen.findByRole('alert')).textContent).toContain('A to Z')
  expect(screen.getByLabelText('Title')).toHaveProperty('value', 'Site')
})

it('generates a password into the form', async () => {
  await createVault()
  await click('Create item')
  await click('Generate password')
  await waitFor(() => expect((screen.getByLabelText('Password') as HTMLInputElement).value).toHaveLength(20))
})

it('searches, pins, trashes and deletes for good', async () => {
  await createVault()
  await addLogin()
  await addLogin({ Title: 'Bank', 'Username or email': 'b' })
  const list = screen.getByRole('region', { name: 'Items' })
  const titles = () => within(list).queryAllByRole('listitem').map((li) => li.querySelector('strong')!.textContent)
  expect(titles()).toEqual(['Bank', 'Example mail'])
  await user.type(screen.getByLabelText('Search'), 'sample')
  expect(titles()).toEqual(['Example mail'])
  await user.clear(screen.getByLabelText('Search'))

  await user.click(within(list).getByRole('button', { name: /Example mail/ }))
  await user.click(await screen.findByRole('button', { name: 'Pin' }))
  await waitFor(() => expect(titles()).toEqual(['Example mail', 'Bank']))
  await click('Move to trash')
  await waitFor(() => expect(titles()).toEqual(['Bank']))
  await click(/^Trash/)
  await user.click(within(list).getByRole('button', { name: /Example mail/ }))
  await user.click(await screen.findByRole('button', { name: 'Delete for good' }))
  await click('Yes, delete for good')
  await waitFor(() => expect(titles()).toEqual([]))
})

it('locks by itself after five idle minutes, even across a sleep', async () => {
  await createVault()
  const later = Date.now() + 5 * 60_000 + 1000
  vi.spyOn(Date, 'now').mockReturnValue(later)
  document.dispatchEvent(new Event('visibilitychange'))
  await screen.findByText(/Your vault is locked/)
})

it('refuses mismatched master passwords', async () => {
  render(<App />)
  await user.type(await screen.findByLabelText('Master password'), PASSWORD)
  await user.type(screen.getByLabelText('Type it again'), PASSWORD + 'x')
  await click('Create vault')
  expect((await screen.findByRole('alert')).textContent).toContain('not the same')
})

it('only web addresses become links', () => {
  expect(webLink('example.com/a')).toBe('https://example.com/a')
  expect(webLink('http://example.com')).toBe('http://example.com/')
  for (const bad of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,x', 'file:///etc/passwd']) expect(webLink(bad)).toBeUndefined()
})
