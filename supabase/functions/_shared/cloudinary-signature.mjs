// Cloudinary signs sorted parameters as a UTF-8 string followed by the API secret.
export async function signCloudinaryParams(params, secret) {
  if (!secret) throw new Error('Cloudinary API secret is required');
  const canonical = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
    .map(([key, value]) => `${key}=${String(value)}`)
    .join('&');
  const bytes = new TextEncoder().encode(canonical + secret);
  const digest = await crypto.subtle.digest('SHA-1', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
