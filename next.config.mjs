import withPWA from 'next-pwa';

const pwaConfig = {
  dest: 'public',
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === 'development',
  scope: '/cookbook',
  sw: 'cookbook-sw.js',
};

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  turbopack: {},
  api: {
    bodyParser: {
      sizeLimit: '10mb',
    },
  },
};

export default withPWA(pwaConfig)(nextConfig);
