import { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'qxzusbrlfmvxbcwxesqe.supabase.co',
        port: '',
        pathname: '/storage/v1/object/public/**',
      },
        {
        protocol: 'https',
        hostname: "lh3.googleusercontent.com",
        port: '',
      },
      {
        protocol: 'https',
        hostname: 'kzzrmnjrbizzcnrjqrld.supabase.co',
        port: '',
        pathname: '/storage/v1/object/public/**',
      },
      {
        protocol: 'https',
        hostname: 'image.com',
        port: '',
        pathname: '/**',
      },
        {
        protocol: 'https',
        hostname: '**', 
      },
    ],
  },
};

const withNextIntl = createNextIntlPlugin();
export default withNextIntl(nextConfig);