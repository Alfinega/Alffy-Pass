// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://login.mail.example/start" }
import { beforeEach, expect, it, vi } from 'vitest'
import { fillPage, type FillRequest } from '../src/fill.ts'
import { sameSite } from '../src/site.ts'

// Chrome sends only the function's text to the page, so that is what is tested.
const inPage = new Function(`return (${fillPage.toString()})`)() as typeof fillPage
const login: FillRequest = { host: 'login.mail.example', username: 'sample.user', password: 'S3cret!value', code: '123456' }
const value = (id: string) => (document.getElementById(id) as HTMLInputElement).value

beforeEach(() => {
  // jsdom draws nothing, so an element counts as visible here unless it says hidden.
  vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (this: Element) {
    return (this.closest('[hidden]') ? [] : [{}]) as unknown as DOMRectList
  })
})

it('fills a plain sign-in form, tells the page, and does not submit', () => {
  document.body.innerHTML = `
    <form><input id="search"></form>
    <form id="f"><input id="trap" hidden><input id="u" type="email"><input id="p" type="password"><button>Go</button></form>`
  const heard: string[] = []
  document.body.addEventListener('input', (e) => heard.push((e.target as Element).id))
  document.body.addEventListener('submit', () => heard.push('submit'))
  expect(inPage(login)).toEqual({ username: true, password: true, code: false })
  expect([value('search'), value('trap'), value('u'), value('p')]).toEqual(['', '', 'sample.user', 'S3cret!value'])
  expect(heard).toEqual(['u', 'p'])
})

it('fills sign-in pages that ask one thing at a time', () => {
  document.body.innerHTML = '<input id="u" name="identifier" autocomplete="username webauthn">'
  expect(inPage(login)).toEqual({ username: true, password: false, code: false })
  document.body.innerHTML = '<input id="c" autocomplete="one-time-code">'
  expect(inPage(login)).toEqual({ username: false, password: false, code: true })
  expect(value('c')).toBe('123456')
})

it('leaves sign-up and change-password pages alone, unless the old password is marked', () => {
  document.body.innerHTML = '<input id="u"><input id="a" type="password"><input id="b" type="password">'
  expect(inPage(login)).toBe('sign-up')
  document.body.innerHTML = '<input id="u"><input id="a" type="password" autocomplete="new-password">'
  expect(inPage(login)).toBe('sign-up')
  expect(value('u') + value('a')).toBe('')
  document.body.innerHTML = '<input id="a" type="password" autocomplete="current-password"><input id="b" type="password" autocomplete="new-password">'
  expect(inPage(login)).toMatchObject({ password: true })
  expect(value('b')).toBe('')
})

it('fills nothing when the page is no longer the one that was chosen', () => {
  document.body.innerHTML = '<input id="p" type="password">'
  expect(inPage({ ...login, host: 'mail.example' })).toBe('wrong-page')
  expect(value('p')).toBe('')
})

it('matches logins by registered domain, not by lookalikes', () => {
  for (const saved of ['mail.example.com', 'https://www.example.com/login', 'example.com:8443/x'])
    expect(sameSite(saved, 'login.example.com')).toBe(true)
  for (const saved of ['', 'example.org', 'example.com.evil.net', 'notexample.com', 'javascript:alert(1)', 'https://evil.net/?example.com', 'https://example.com@evil.net'])
    expect(sameSite(saved, 'login.example.com')).toBe(false)
  expect(sameSite('alice.github.io', 'mallory.github.io')).toBe(false)
  expect(sameSite('10.0.0.1', '10.0.0.2')).toBe(false)
})
