/**
 * Security headers configuration (Self-Hosted & Cloud compatible)
 */

export const SECURITY_HEADERS = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://widget.cloudinary.com https://upload-widget.cloudinary.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: http: https: blob:",
    "connect-src 'self' http: https: ws: wss: https://services.arcgisonline.com https://tile.openstreetmap.org",
    "frame-src 'self' https://upload-widget.cloudinary.com https://widget.cloudinary.com",
    "object-src 'none'",
    "base-uri 'self'"
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(self), geolocation=(self), microphone=()'
};

export function applySecurityHeaders(): void {
  if (typeof document !== 'undefined') {
    const head = document.head;

    const cspMeta = document.createElement('meta');
    cspMeta.httpEquiv = 'Content-Security-Policy';
    cspMeta.content = SECURITY_HEADERS['Content-Security-Policy'];
    head.appendChild(cspMeta);

    const nosniffMeta = document.createElement('meta');
    nosniffMeta.httpEquiv = 'X-Content-Type-Options';
    nosniffMeta.content = 'nosniff';
    head.appendChild(nosniffMeta);
  }
}
