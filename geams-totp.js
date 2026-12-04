/* GEAMS · time-based one-time codes (RFC 6238, SHA-1, 6 digits, 30 s) for authenticator apps. Nothing is sent anywhere; the phone and the server share a secret. */
'use strict';
const crypto = require('crypto');
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const b32 = (buf) => { let bits = 0, v = 0, out = ''; for (const b of buf) { v = (v << 8) | b; bits += 8; while (bits >= 5) { out += A[(v >>> (bits - 5)) & 31]; bits -= 5; } } if (bits) out += A[(v << (5 - bits)) & 31]; return out; };
const unb32 = (s) => { let bits = 0, v = 0; const out = []; for (const c of String(s).toUpperCase().replace(/[^A-Z2-7]/g, '')) { v = (v << 5) | A.indexOf(c); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } } return Buffer.from(out); };
const code = (secret, step) => { const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(step)); const h = crypto.createHmac('sha1', unb32(secret)).update(c).digest(), o = h[19] & 15; return String(((h[o] & 127) << 24 | h[o + 1] << 16 | h[o + 2] << 8 | h[o + 3]) % 1000000).padStart(6, '0'); };
const newSecret = () => b32(crypto.randomBytes(20));
/* returns the matched time step (so the same code cannot be used twice) or 0 */
function verify(secret, token, lastStep, now) {
  token = String(token || '').replace(/\s/g, ''); if (!/^\d{6}$/.test(token)) return 0;
  const cur = Math.floor((now || Date.now()) / 30000);
  for (const d of [0, -1, 1]) { const st = cur + d; if (st > (lastStep || 0) && crypto.timingSafeEqual(Buffer.from(code(secret, st)), Buffer.from(token))) return st; }
  return 0;
}
const uri = (secret, label, issuer) => 'otpauth://totp/' + encodeURIComponent(issuer + ':' + label) + '?secret=' + secret + '&issuer=' + encodeURIComponent(issuer) + '&algorithm=SHA1&digits=6&period=30';
module.exports = { newSecret, verify, code, uri };
