const encoder = new TextEncoder();
const hex = (data) => [...new Uint8Array(data)].map(x => x.toString(16).padStart(2, '0')).join('');
export async function hash(value) { return hex(await crypto.subtle.digest('SHA-256', encoder.encode(value))); }
async function mac(value, secret) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(value)));
}
function equal(a, b) { if (a.length !== b.length) return false; let diff = 0; for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i); return diff === 0; }
export async function passwordHash(password, salt) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations: 120000 }, key, 256));
}
export async function loginCookie(password, auth, origin) {
  if (!auth?.passwordHash || !equal(await passwordHash(password, auth.salt), auth.passwordHash)) return null;
  const value = `${Date.now() + 8 * 3600000}.${crypto.randomUUID()}`;
  return `hta_admin=${value}.${await mac(value + origin, auth.secret)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800`;
}
export async function adminIdentity(request, ctx) {
  if (ctx.authMode === 'hosted') {
    const email = ctx.user?.email?.toLowerCase();
    const allowed = String(ctx.env.HTA_ADMIN_EMAIL || '').toLowerCase().split(',').map(x => x.trim()).filter(Boolean);
    return email && ctx.user?.userId && allowed.includes(email) ? { name: email, hosted: true } : null;
  }
  const cookie = request.headers.get('cookie')?.match(/(?:^|;\s*)hta_admin=([^;]+)/)?.[1] || '';
  const [expiry, nonce, signature] = cookie.split('.');
  if (!ctx.localAuth?.secret || Number(expiry) < Date.now() || !nonce || !signature) return null;
  const expected = await mac(`${expiry}.${nonce}${new URL(request.url).origin}`, ctx.localAuth.secret);
  return equal(signature, expected) ? { name: 'Chủ shop', hosted: false } : null;
}
export function mutationAllowed(request) {
  return request.headers.get('origin') === new URL(request.url).origin && request.headers.get('x-hta-admin') === '1';
}
