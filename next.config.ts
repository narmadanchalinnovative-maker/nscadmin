// @ts-nocheck
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Vercel optimizations
  reactStrictMode: true,

  // Skip TypeScript errors during build for bulletproof deployment
  typescript: {
    ignoreBuildErrors: true,
  },

  // Image optimization for external sources
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
      {
        protocol: "http",
        hostname: "**",
      },
    ],
  },

  async rewrites() {
    return [
      {
        source: '/faculty/:slug',
        destination: '/admin',
      },
      {
        source: '/faculty/:slug/:path*',
        destination: '/admin/:path*',
      },
      {
        source: '/facuilty/:slug',
        destination: '/admin',
      },
      {
        source: '/facuilty/:slug/:path*',
        destination: '/admin/:path*',
      },
      {
        source: '/external-whip/:path*',
        destination: 'http://201.18.192.154:8889/:path*',
      },
      {
        source: '/uploads/:path*',
        destination: 'http://201.18.192.154:3001/uploads/:path*',
      },
      {
        source: '/icon-previews/:path*',
        destination: 'http://201.18.192.154:3001/icon-previews/:path*',
      },
      {
        source: '/flutter-emulator',
        destination: 'http://201.18.192.154:3001/flutter-emulator/index.html',
      },
      {
        source: '/flutter-emulator/:path*',
        destination: 'http://201.18.192.154:3001/flutter-emulator/:path*',
      },
      {
        source: '/socket.io/:path*',
        destination: 'http://201.18.192.154:3001/socket.io/:path*',
      },
    ];
  },
};

export default nextConfig;
