import type { ItemCode } from '@alffy-pass/core'

export function CodeChip({ code, onCopy }: { code: ItemCode | undefined; onCopy: (code: string) => void }) {
  if (!code) return null
  const half = Math.ceil(code.code.length / 2)
  return (
    <button className="code" onClick={() => onCopy(code.code)} aria-label={`Copy code ${code.code}`}>
      <span className="digits">{code.code.slice(0, half)} {code.code.slice(half)}</span>
      <progress max={code.period} value={code.secondsLeft} aria-hidden="true" />
      <span className="left">{code.secondsLeft}s</span>
    </button>
  )
}
