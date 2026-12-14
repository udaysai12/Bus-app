/** @type {import('next').NextConfig} */
const isStaticExport =
  process.env.NEXT_OUTPUT_EXPORT === 'true' || process.env.NETLIFY === 'true';

const nextConfig = {
  reactStrictMode: true,
  ...(isStaticExport
    ? {
        output: 'export',
        images: { unoptimized: true },
      }
    : {}),
  env: {
    NEXT_PUBLIC_API_BASE_URL:
      process.env.NEXT_PUBLIC_API_BASE_URL ||
      process.env.VITE_API_BASE_URL ||
      'http://localhost:4000/api/v1',
  },
};

export default nextConfig;

