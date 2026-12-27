import type { NextConfig } from 'next'
import { API, workerPolicy } from './src/policy.ts'

export default {
  transpilePackages: ['@alffy-pass/core', '@alffy-pass/sync', '@alffy-pass/ui'],
  poweredByHeader: false,
  // `npm run typecheck` covers the whole repo. Next cannot drive the native TypeScript compiler.
  typescript: { ignoreBuildErrors: true },
  env: { NEXT_PUBLIC_API: API },
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
        { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
        { key: 'X-Robots-Tag', value: 'noindex' },
      ],
    },
    // A worker follows the policy of its own file, not the page's.
    { source: '/_next/static/:path*', headers: [{ key: 'Content-Security-Policy', value: workerPolicy }] },
  ],
} satisfies NextConfig
