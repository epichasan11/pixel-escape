// Browser/Worker shim for the optional Node "crypto" fallback inside bcryptjs.
// Web Crypto (globalThis.crypto.getRandomValues) is available in Cloudflare Workers.
export default {
  randomBytes(len) {
    const out = new Uint8Array(len);
    crypto.getRandomValues(out);
    return out;
  },
};
