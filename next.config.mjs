/** @type {import('next').NextConfig} */
const nextConfig = {
  // Works out titles before answering, so a product that is gone can answer 404.
  htmlLimitedBots: /.*/,
  // MOMM links to the shops that sell each product, so there is no cart or checkout.
  async redirects() {
    return [
      ...["/cart", "/checkout", "/checkout/:path*", "/orders", "/orders/:path*", "/returns", "/deals"].map((source) => ({
        source,
        destination: "/products",
        permanent: false,
      })),
      { source: "/categories", destination: "/products", permanent: false },
      { source: "/vendors/browse", destination: "/vendors", permanent: false },
      { source: "/vendor/orders", destination: "/vendor", permanent: false },
      { source: "/vendor/unified-orders", destination: "/vendor", permanent: false },
      { source: "/certifications", destination: "/how-we-check", permanent: false },
      { source: "/certifications/:path*", destination: "/how-we-check", permanent: false },
    ]
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
      },
    ],
    // Allow SVG images
    dangerouslyAllowSVG: true,
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
}

export default nextConfig
