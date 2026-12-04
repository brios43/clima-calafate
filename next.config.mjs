/** Security headers for every route. */
const securityHeaders = [
  // Stops other sites from embedding the page in an iframe (clickjacking).
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  // The browser doesn't sniff content types.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // External links (WhatsApp, Windguru) only receive the origin as referrer.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The page doesn't use camera, microphone or location.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

/** @type {import("next").NextConfig} */
export default {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};
