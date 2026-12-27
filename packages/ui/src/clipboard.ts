const CLEAR_MS = 30_000
let timer: ReturnType<typeof setTimeout> | undefined

/** Copies, then empties the clipboard. A browser only allows the clearing while the page has focus. */
export async function copy(text: string) {
  await navigator.clipboard.writeText(text)
  clearTimeout(timer)
  timer = setTimeout(() => navigator.clipboard.writeText('').catch(() => {}), CLEAR_MS)
}
