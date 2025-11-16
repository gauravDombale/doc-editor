/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Provide an empty turbopack config so Next.js won't error when a webpack
  // customizer is present (Next 16+ uses Turbopack by default).
  turbopack: {},
  webpack: (config) => {
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      path: false,
      os: false,
    };
    return config;
  },
};

module.exports = nextConfig;
