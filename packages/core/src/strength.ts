import { ZxcvbnFactory } from '@zxcvbn-ts/core'
import { adjacencyGraphs, dictionary } from '@zxcvbn-ts/language-common'

export type Strength = 'weak' | 'fair' | 'strong'

let checker: ZxcvbnFactory | undefined

/** How hard a password is to guess, not how many symbols it has. */
export function strengthOf(password: string): Strength {
  checker ??= new ZxcvbnFactory({ graphs: adjacencyGraphs, dictionary })
  const { score } = checker.check(password.slice(0, 100))
  return score <= 2 ? 'weak' : score === 3 ? 'fair' : 'strong'
}
