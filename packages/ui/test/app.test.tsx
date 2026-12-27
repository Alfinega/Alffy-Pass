// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import '@vitest/web-worker'
import { WorkerVault } from '@alffy-pass/sync'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createApp } from '../../../apps/api/src/app.ts'
import { connect } from '../../../apps/api/src/db.ts'
import { App, type AppProps } from '../src/App.tsx'
import { webLink } from '../src/labels.ts'

// jsdom's TextEncoder answers with Node's Uint8Array, not jsdom's, and libsodium checks. A browser has only one.
vi.hoisted(() => {
  globalThis.Uint8Array = new TextEncoder().encode('').constructor as Uint8ArrayConstructor
})

const PASSWORD = 'plum anchor violet tractor'
const TOTP = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'
const INVITE = 'invite-for-tests'
const wait = { timeout: 5_000 }

/** The real screens, worker and API code, joined without a network. */
let vault: WorkerVault
let server: ReturnType<typeof createApp>
let account = 0
let email: string

beforeEach(async () => {
  const db = await connect('pglite:', 'apps/api/migrations')
  server = createApp(db, { SERVER_SECRET: 'x'.repeat(40), SIGNUP_CODE: INVITE, BASE_PATH: '/pass' })
  vi.stubGlobal('fetch', async (url: string, { signal: _, ...init }: RequestInit) => server.request(url, init))
  vault = new WorkerVault(() => new Worker(new URL('../../sync/src/vault.worker.ts', import.meta.url), { type: 'module' }))
  email = `person${++account}@example.com`
  localStorage.clear()
})
afterEach(async () => {
  cleanup()
  await vault.lock()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const user = userEvent.setup()
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const click = (name: string | RegExp) => user.click(button(name))
const items = () => within(screen.getByRole('region', { name: 'Items' }))
const show = (props: Partial<AppProps> = {}) => render(<App vault={vault} server="http://api.test/pass" lockAfterMs={300_000} {...props} />)

async function createVault(props?: Partial<AppProps>) {
  show(props)
  await user.click(await screen.findByRole('button', { name: 'New here' }))
  await user.type(screen.getByLabelText('Email'), email)
  await user.type(screen.getByLabelText('Master password'), PASSWORD)
  await user.type(screen.getByLabelText('Type it again'), PASSWORD)
  await user.type(screen.getByLabelText('Invite code'), INVITE)
  await click('Create vault')
  await screen.findByRole('button', { name: 'Lock' }, wait)
}
async function addLogin(over: Record<string, string> = {}) {
  await click('Create item')
  const values = { Title: 'Example mail', 'Username or email': 'sample.user', Password: 'S3cret!value', Website: 'mail.example', 'One-time code key': TOTP, ...over }
  for (const [label, value] of Object.entries(values)) await user.type(screen.getByLabelText(label), value)
  await click('Save')
  await screen.findByRole('heading', { name: values.Title }, wait)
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
  expect(await screen.findByRole('alert', {}, wait)).toHaveProperty('textContent', 'That email and master password do not match a vault.')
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
  expect(items().getByRole('button', { name: /^Copy code \d{6}$/ })).toBeTruthy()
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
  const titles = () => items().queryAllByRole('listitem').map((li) => li.querySelector('strong')!.textContent)
  expect(titles()).toEqual(['Bank', 'Example mail'])
  await user.type(screen.getByLabelText('Search'), 'sample')
  expect(titles()).toEqual(['Example mail'])
  await user.clear(screen.getByLabelText('Search'))

  await user.click(items().getByRole('button', { name: /Example mail/ }))
  await user.click(await screen.findByRole('button', { name: 'Pin' }))
  await waitFor(() => expect(titles()).toEqual(['Example mail', 'Bank']))
  await click('Move to trash')
  await waitFor(() => expect(titles()).toEqual(['Bank']))
  await click(/^Trash/)
  await user.click(items().getByRole('button', { name: /Example mail/ }))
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
  show()
  await user.click(await screen.findByRole('button', { name: 'New here' }))
  for (const [label, text] of [['Email', email], ['Master password', PASSWORD], ['Type it again', PASSWORD + 'x'], ['Invite code', INVITE]] as const)
    await user.type(screen.getByLabelText(label), text)
  await click('Create vault')
  expect((await screen.findByRole('alert')).textContent).toContain('not the same')
})

it('files items in vaults, by type and by day', async () => {
  await createVault()
  await addLogin()
  await addLogin({ Title: 'Client site', Password: 'plenty lorry cobalt meadow' , Vault: ' Client' })
  await click(/^Personal Client/)
  expect(items().getAllByRole('listitem')).toHaveLength(1)
  await click(/^All items/)
  expect(items().getByRole('heading', { name: 'Today' })).toBeTruthy()
  await user.selectOptions(screen.getByLabelText('Type'), 'Cards')
  expect(items().queryAllByRole('listitem')).toHaveLength(0)
})

it('points out weak and reused passwords', async () => {
  await createVault()
  await addLogin({ Password: 'password1' })
  await addLogin({ Title: 'Second', Password: 'password1' })
  await click(/^Password health/)
  expect(items().getAllByRole('listitem')).toHaveLength(2)
  await user.click(items().getByRole('button', { name: /^Second/ }))
  await screen.findByRole('heading', { name: 'Second' })
  expect(document.body.textContent).toContain('easy to guess')
  expect(document.body.textContent).toContain('Another login uses the same password')
})

it('offers the logins of the page behind the extension first', async () => {
  const fill = vi.fn(async () => 'Filled.')
  await createVault({ site: { host: 'mail.example', matches: (url) => url.includes('mail.example'), fill } })
  await addLogin({ Website: '/inbox' })
  const forSite = items().getByRole('region', { name: 'For mail.example' })
  await user.click(within(forSite).getByRole('button', { name: 'Fill Example mail' }))
  expect(await screen.findByText('Filled.')).toBeTruthy()
  expect(fill).toHaveBeenCalledOnce()
})

it('goes back to the lock screen when something else locked the vault', async () => {
  await createVault()
  await vault.lock()
  dispatchEvent(new Event('focus'))
  await screen.findByText(/Your vault is locked/)
})

it('opens a made-up vault that never reaches the server or the device', async () => {
  const asked = vi.fn()
  vi.stubGlobal('fetch', asked)
  show()
  await user.click(await screen.findByRole('button', { name: /Look around/ }))
  expect(await screen.findByText(/entries are made up/, {}, wait)).toBeTruthy()
  expect(items().getAllByRole('listitem')).toHaveLength(7)
  await click('Lock')
  await screen.findByText(/Your vault is locked/)
  expect(asked).not.toHaveBeenCalled()
  expect(localStorage.length).toBe(0)
})

it('says so when the vault cannot start', async () => {
  const broken = { call: async () => Promise.reject(new Error('The vault could not start in this browser.')), lock: async () => {} }
  render(<App vault={broken as never} server="" />)
  expect((await screen.findByRole('alert')).textContent).toContain('could not start')
})

it('only web addresses become links', () => {
  expect(webLink('example.com/a')).toBe('https://example.com/a')
  expect(webLink('http://example.com')).toBe('http://example.com/')
  for (const bad of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,x', 'file:///etc/passwd']) expect(webLink(bad)).toBeUndefined()
})
