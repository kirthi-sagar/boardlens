import type { NextConfig } from 'next'
export default {
  output: 'export', images: { unoptimized: true }, reactStrictMode: true,
  poweredByHeader: false
} satisfies NextConfig
