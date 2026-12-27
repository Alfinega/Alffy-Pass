export interface FillRequest {
  host: string
  username: string
  password: string
  code: string
}
export type Filled = 'wrong-page' | 'sign-up' | { username: boolean; password: boolean; code: boolean }

/**
 * Runs inside the page, so it may not use anything from outside its own body.
 * Fills what it finds and never submits.
 */
export function fillPage({ host, username, password, code }: FillRequest): Filled {
  // Checked here, at the moment of filling, in case the page moved on after the popup opened.
  if (location.protocol !== 'https:' || location.hostname !== host) return 'wrong-page'

  const inputs = [...document.querySelectorAll('input')].filter(
    (i) => !i.disabled && !i.readOnly && i.type !== 'hidden' && i.getClientRects().length > 0,
  )
  const says = (i: HTMLInputElement, hint: string) => i.autocomplete.split(/\s+/).includes(hint)
  const named = (i: HTMLInputElement, words: RegExp) => words.test(`${i.name} ${i.id}`)
  const put = (input: HTMLInputElement | undefined, value: string) => {
    if (!input || !value) return false
    input.focus()
    input.value = value
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
    return true
  }

  const codeBox = inputs.find((i) => says(i, 'one-time-code')) ?? inputs.find((i) => named(i, /otp|2fa|mfa|one.?time.?(code|pass)/i))
  const secrets = inputs.filter((i) => i.type === 'password' && i !== codeBox)
  const secret = secrets.find((i) => says(i, 'current-password')) ?? secrets.find((i) => !says(i, 'new-password'))
  if (secrets.length && (!secret || (secrets.length > 1 && !says(secret, 'current-password')))) return 'sign-up'

  const texts = inputs.filter((i) => ['text', 'email', 'tel'].includes(i.type) && i !== codeBox)
  const user = secret
    ? texts.filter((i) => i.form === secret.form && i.compareDocumentPosition(secret) & Node.DOCUMENT_POSITION_FOLLOWING)
    : texts
  const userBox =
    user.find((i) => says(i, 'username')) ??
    (secret ? user.at(-1) : user.find((i) => i.type === 'email' || says(i, 'email') || named(i, /user|e.?mail|login/i)))

  return { username: put(userBox, username), password: put(secret, password), code: put(codeBox, code) }
}
