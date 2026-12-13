/**
 * F1: Shared <=200-char edge cache tag builders matching backend
 * `app/services/storefront_revalidation.py` (`build_store_tag`, `build_product_tag`).
 *
 * Pure JS/TS (zero `node:crypto` imports) so it is safe in browser client bundles,
 * Cloudflare Workers, and Node tests alike.
 *
 * Shared rule:
 * - Store tag: `store:<slug>` if <=200 chars, else `store:h:<sha1[:16]>`.
 * - Product tag: `product:<store>:<product>` if <=200 chars, else
 *   `product:<store_part>:h:<sha1(product)[:16]>` where `<store_part>` is `<store>`
 *   when <=80 chars, else `h:<sha1(store)[:16]>`.
 */

export const MAX_EDGE_TAG_LENGTH = 200;

function sha1Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x67452301;
  let h1 = 0xefcdab89;
  let h2 = 0x98badcfe;
  let h3 = 0x10325476;
  let h4 = 0xc3d2e1f0;
  const w = new Uint32Array(80);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 80; i += 1) {
      const v = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16];
      w[i] = ((v << 1) | (v >>> 31)) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;

    for (let i = 0; i < 80; i += 1) {
      let f = 0;
      let k = 0;
      if (i < 20) {
        f = (b & c) | (~b & d);
        k = 0x5a827999;
      } else if (i < 40) {
        f = b ^ c ^ d;
        k = 0x6ed9eba1;
      } else if (i < 60) {
        f = (b & c) | (b & d) | (c & d);
        k = 0x8f1bbcdc;
      } else {
        f = b ^ c ^ d;
        k = 0xca62c1d6;
      }
      const temp = ((((a << 5) | (a >>> 27)) >>> 0) + f + e + k + w[i]) >>> 0;
      e = d;
      d = c;
      c = ((b << 30) | (b >>> 2)) >>> 0;
      b = a;
      a = temp;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
  }

  return [h0, h1, h2, h3, h4].map((n) => n.toString(16).padStart(8, "0")).join("");
}

function shortSha1(value: string): string {
  return sha1Hex(value).slice(0, 16);
}

function codePointLength(value: string): number {
  return [...value].length;
}

/**
 * Build a <=200-code-point store edge tag matching backend `build_store_tag` (F1/G4).
 * Slugs are expected to be ASCII/BMP (no emoji); length is measured in Unicode code points
 * (`[...str].length` == Python `len(str)`) so non-BMP chars produce identical outputs.
 */
export function buildStoreEdgeTag(storeSlug: string): string {
  const clean = storeSlug.trim().toLowerCase();
  if (!clean) return "";
  const raw = `store:${clean}`;
  if (codePointLength(raw) <= MAX_EDGE_TAG_LENGTH) return raw;
  return `store:h:${shortSha1(clean)}`;
}

/**
 * Build a <=200-code-point product edge tag matching backend `build_product_tag` (F1/G4).
 */
export function buildProductEdgeTag(storeSlug: string, productSlug: string): string {
  const cleanStore = storeSlug.trim().toLowerCase();
  const cleanProduct = productSlug.trim();
  if (!cleanStore || !cleanProduct) return "";
  const raw = `product:${cleanStore}:${cleanProduct}`;
  if (codePointLength(raw) <= MAX_EDGE_TAG_LENGTH) return raw;
  const storePart =
    codePointLength(cleanStore) <= 80 ? cleanStore : `h:${shortSha1(cleanStore)}`;
  return `product:${storePart}:h:${shortSha1(cleanProduct)}`;
}
