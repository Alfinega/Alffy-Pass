import { generatePassword, MemoryStore, VaultSession, type ItemInput } from '@alffy-pass/core'

const login = (title: string, vault: string, url: string, username: string, password: string, totp = ''): ItemInput => ({
  type: 'login', title, vault, note: '', fields: { url, username, password, totp },
})
const strong = () => generatePassword({ length: 20, digits: true, symbols: true })

/** A vault of invented entries, for looking around. It lives in memory, under a password nobody ever sees. */
export async function demoVault(): Promise<VaultSession> {
  const session = await VaultSession.create(new MemoryStore(), strong() + strong())
  const entries: ItemInput[] = [
    { type: 'identity', title: 'Sample Person', vault: 'Personal', note: '', fields: { name: 'Sample Person', email: 'sample.person@mail.example', phone: '+000 000 000' } },
    { type: 'note', title: 'Office door', vault: 'Work', note: 'Side entrance after six.\nAsk for the blue key.', fields: {} },
    { type: 'card', title: 'Test card', vault: 'Personal', note: 'A number card companies publish for testing.', fields: { holder: 'Sample Person', number: '4242 4242 4242 4242', expiry: '01/40', cvv: '000' } },
    login('Old forum', 'Personal', 'forum.example', 'sample.person', 'sunshine1'),
    login('Book club', 'Personal', 'books.example', 'sample.person', 'sunshine1'),
    login('Cloud console', 'Work', 'console.example', 'sample.person@work.example', strong(), 'KRUGS4ZANFZSAYJAONQW24DMMUQGWZLZ'),
    login('Example mail', 'Personal', 'https://mail.example/login', 'sample.person@mail.example', strong(), 'JBSWY3DPEBLW64TMMQQGG33EMU======'),
  ]
  for (const entry of entries) await session.add(entry)
  return session
}
