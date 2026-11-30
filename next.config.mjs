
import { execFileSync } from 'node:child_process';
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from 'next/constants.js';

function releaseSha(phase) {
  if (phase !== PHASE_PRODUCTION_BUILD) return '';
  try {
    const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 3000 }).trim();
    if (/^[0-9a-f]{40}$/.test(sha)) return sha;
  } catch {
    // Some Hostinger build environments copy the source without its Git metadata.
  }
  const configured = process.env.EDITGOO_RELEASE_SHA ?? '';
  return /^[0-9a-f]{40}$/.test(configured) ? configured : '';
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  poweredByHeader: false,

  // Run the host redirect before the existing trailing-slash normalization.
  skipTrailingSlashRedirect: true,
  async redirects() {
    return [
      {
        source: '/:path(.*)',
        has: [{ type: 'host', value: 'editgoo\\.com' }],
        destination: 'https://www.editgoo.com/:path',
        permanent: true,
      },
      {
        source: '/:path+/',
        destination: '/:path+',
        permanent: true,
      },
    ];
  },

  async headers() {
    return [
      {
        source: '/',
        headers: [{ key: 'Link', value: '</llms.txt>; rel="describedby"; type="text/plain"' }],
      },
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Content-Security-Policy',
            value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
          },
          // HTTPS-only in production (browsers ignore it on plain-HTTP localhost). No includeSubDomains/preload.
          ...(process.env.NODE_ENV === 'production'
            ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000' }]
            : []),
        ],
      },
      // The QR Code Scanner reads the camera (same origin only). A later rule with the same key overrides the one above
      // for this path alone; every other page keeps camera=().
      {
        source: '/qr-code-scanner',
        headers: [{ key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' }],
      },
    ];
  },
};

// Keep development and production build outputs separate.
export default (phase) => ({
  ...nextConfig,
  env: { EDITGOO_BUILD_SHA: releaseSha(phase) },
  distDir:
    phase === PHASE_DEVELOPMENT_SERVER
      ? '.next-development'
      : '.next-production',
});
