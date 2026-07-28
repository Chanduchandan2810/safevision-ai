import type { NextConfig } from "next";

// Extract the hostname from the API URL so we can whitelist it dynamically
const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
let apiHost = '';
let wsHost = '';

try {
    const urlObj = new URL(apiUrl);
    apiHost = `${urlObj.protocol}//${urlObj.host}`;
    wsHost = urlObj.protocol === 'https:' ? `wss://${urlObj.host}` : `ws://${urlObj.host}`;
} catch (e) {
    // Fallback if URL parsing fails
    apiHost = apiUrl;
}

const cspHeader = `
    default-src 'self';
    script-src 'self' 'unsafe-eval' 'unsafe-inline' https://*.firebaseapp.com https://*.googleapis.com https://www.gstatic.com;
    style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
    img-src 'self' blob: data: https://*.supabase.co https://*.supabase.in https://res.cloudinary.com http://localhost:* http://127.0.0.1:* ${apiHost};
    font-src 'self' data: https://fonts.gstatic.com;
    connect-src 'self' http://localhost:* ws://localhost:* http://127.0.0.1:* ws://127.0.0.1:* https://*.supabase.co wss://*.supabase.co https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com ${apiHost} ${wsHost};
    media-src 'self' blob: http://localhost:* http://127.0.0.1:* ${apiHost};
    object-src 'none';
    base-uri 'self';
    form-action 'self';
    frame-ancestors 'none';
`;


const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: cspHeader.replace(/\n/g, ''),
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(self), microphone=(self), geolocation=(), browsing-topics=()',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains',
          },
        ],
      },
    ]
  },
};

export default nextConfig;
