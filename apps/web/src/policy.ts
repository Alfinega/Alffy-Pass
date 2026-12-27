/** Where the page may load from and talk to. Nothing but itself and the API. */
export const API = process.env.NEXT_PUBLIC_API ?? 'https://api.alfinega.com/pass'

const connect = (dev: boolean) => `connect-src 'self' ${new URL(API).origin}${dev ? ' ws:' : ''}`

export const pagePolicy = (nonce: string, dev: boolean) =>
  [
    "default-src 'none'",
    // wasm-unsafe-eval lets libsodium run. It does not allow eval of script.
    `script-src 'nonce-${nonce}' 'strict-dynamic' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' ${dev ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    "font-src 'self'",
    "img-src 'self' data:",
    "worker-src 'self'",
    connect(dev),
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; ')

export const workerPolicy = ["default-src 'none'", "script-src 'self' 'wasm-unsafe-eval'", connect(false)].join('; ')
