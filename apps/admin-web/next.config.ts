import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@codearena/shared-types', '@codearena/api-client'],
};

export default nextConfig;
