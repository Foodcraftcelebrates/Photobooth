/* Photo Booth media: animated GIF encoder and QR code generator, no outside libraries.
   Works in browsers and in Node (for testing). */
(function (root) {
'use strict';
const M = {};

/* ================= GIF ================= */
// Median-cut palette from sampled pixels of every frame.
function buildPalette(frames, size) {
  const total = frames.reduce((n, f) => n + f.length / 4, 0);
  const step = Math.max(1, Math.floor(total / 60000));
  const rs = [], gs = [], bs = [];
  let c = 0;
  for (const f of frames) for (let i = 0; i < f.length; i += 4) { if (c++ % step === 0) { rs.push(f[i]); gs.push(f[i + 1]); bs.push(f[i + 2]); } }
  const n = rs.length, R = Uint8Array.from(rs), G = Uint8Array.from(gs), B = Uint8Array.from(bs);
  const chans = [R, G, B];
  const mk = idx => {
    let lo = [255, 255, 255], hi = [0, 0, 0];
    for (const i of idx) for (let k = 0; k < 3; k++) { const v = chans[k][i]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
    const rng = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]];
    const ch = rng[0] >= rng[1] && rng[0] >= rng[2] ? 0 : rng[1] >= rng[2] ? 1 : 2;
    return { idx, ch, range: rng[ch] };
  };
  const all = new Uint32Array(n); for (let i = 0; i < n; i++) all[i] = i;
  const boxes = [mk(all)];
  while (boxes.length < size) {
    let best = -1, score = 0;
    boxes.forEach((b, i) => { const s = b.range * Math.sqrt(b.idx.length); if (b.idx.length > 1 && s > score) { score = s; best = i; } });
    if (best < 0) break;
    const b = boxes[best], arr = Array.from(b.idx), ch = chans[b.ch];
    arr.sort((x, y) => ch[x] - ch[y]);
    const mid = arr.length >> 1;
    boxes.splice(best, 1, mk(Uint32Array.from(arr.slice(0, mid))), mk(Uint32Array.from(arr.slice(mid))));
  }
  const pal = new Uint8Array(256 * 3);
  boxes.forEach((b, j) => {
    let r = 0, g = 0, bl = 0; for (const i of b.idx) { r += R[i]; g += G[i]; bl += B[i]; }
    const k = b.idx.length || 1; pal[j * 3] = Math.round(r / k); pal[j * 3 + 1] = Math.round(g / k); pal[j * 3 + 2] = Math.round(bl / k);
  });
  return { pal, count: boxes.length };
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v / 16 - .5) * 10);
function mapFrame(px, w, pal, count, cache) {
  const out = new Uint8Array(px.length / 4);
  for (let p = 0, i = 0; i < px.length; i += 4, p++) {
    const d = BAYER[((Math.floor(p / w) & 3) << 2) | (p % w & 3)];
    const r = Math.max(0, Math.min(255, px[i] + d)), g = Math.max(0, Math.min(255, px[i + 1] + d)), b = Math.max(0, Math.min(255, px[i + 2] + d));
    const key = (r >> 3) << 10 | (g >> 3) << 5 | (b >> 3);
    let v = cache[key];
    if (v === 255 && cache.seen[key] === 0) {
      let bestD = 1e9; const rr = (r >> 3) * 8 + 4, gg = (g >> 3) * 8 + 4, bb = (b >> 3) * 8 + 4;
      for (let j = 0; j < count; j++) {
        const dr = pal[j * 3] - rr, dg = pal[j * 3 + 1] - gg, db = pal[j * 3 + 2] - bb, dist = dr * dr * 2 + dg * dg * 4 + db * db * 3;
        if (dist < bestD) { bestD = dist; v = j; }
      }
      cache[key] = v; cache.seen[key] = 1;
    }
    out[p] = v;
  }
  return out;
}
function lzw(indices, minCode) {
  const clear = 1 << minCode, eoi = clear + 1, out = [];
  let size = minCode + 1, next = eoi + 1, dict = new Map(), cur = 0, nbits = 0;
  const emit = c => { cur |= c << nbits; nbits += size; while (nbits >= 8) { out.push(cur & 255); cur >>>= 8; nbits -= 8; } };
  emit(clear);
  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i], key = prefix << 8 | k, hit = dict.get(key);
    if (hit !== undefined) { prefix = hit; continue; }
    emit(prefix);
    if (next === 4096) { emit(clear); next = eoi + 1; size = minCode + 1; dict = new Map(); }
    else { if (next >= (1 << size)) size++; dict.set(key, next++); }
    prefix = k;
  }
  emit(prefix); emit(eoi);
  if (nbits > 0) out.push(cur & 255);
  return out;
}
/* frames: array of RGBA Uint8ClampedArray (all w*h); delay in hundredths of a second */
M.encodeGif = (frames, w, h, delay) => {
  const { pal, count } = buildPalette(frames, 255);
  const bytes = [];
  const u16 = v => { bytes.push(v & 255, v >> 8 & 255); };
  'GIF89a'.split('').forEach(ch => bytes.push(ch.charCodeAt(0)));
  u16(w); u16(h); bytes.push(0xF7, 0, 0);
  for (let i = 0; i < 768; i++) bytes.push(pal[i]);
  bytes.push(0x21, 0xFF, 0x0B); 'NETSCAPE2.0'.split('').forEach(ch => bytes.push(ch.charCodeAt(0))); bytes.push(3, 1, 0, 0, 0);
  const cache = new Uint8Array(32768).fill(255); cache.seen = new Uint8Array(32768);
  for (const f of frames) {
    bytes.push(0x21, 0xF9, 4, 0x04); u16(delay || 50); bytes.push(0, 0);
    bytes.push(0x2C); u16(0); u16(0); u16(w); u16(h); bytes.push(0);
    const data = lzw(mapFrame(f, w, pal, count, cache), 8);
    bytes.push(8);
    for (let i = 0; i < data.length; i += 255) { const n = Math.min(255, data.length - i); bytes.push(n); for (let j = 0; j < n; j++) bytes.push(data[i + j]); }
    bytes.push(0);
  }
  bytes.push(0x3B);
  return new Uint8Array(bytes);
};

/* ================= QR code ================= */
// Byte mode, error correction level M, versions 1-10.
const QV = [null,
  [10, [[1, 16]]], [16, [[1, 28]]], [26, [[1, 44]]], [18, [[2, 32]]], [24, [[2, 43]]],
  [16, [[4, 27]]], [18, [[4, 31]]], [22, [[2, 38], [2, 39]]], [22, [[3, 36], [2, 37]]], [26, [[4, 43], [1, 44]]]];
const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
function gfMul(x, y) { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z & 255; }
function rsDivisor(deg) {
  const r = new Array(deg).fill(0); r[deg - 1] = 1; let root = 1;
  for (let i = 0; i < deg; i++) { for (let j = 0; j < deg; j++) { r[j] = gfMul(r[j], root); if (j + 1 < deg) r[j] ^= r[j + 1]; } root = gfMul(root, 2); }
  return r;
}
function rsRemainder(data, div) {
  const r = new Array(div.length).fill(0);
  for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= gfMul(c, f); }); }
  return r;
}
M.qr = text => {
  const bytes = Array.from(new TextEncoder().encode(String(text)));
  let ver = 0;
  for (let v = 1; v <= 10; v++) { const cap = QV[v][1].reduce((s, [n, d]) => s + n * d, 0) * 8; if (4 + (v < 10 ? 8 : 16) + bytes.length * 8 <= cap) { ver = v; break; } }
  if (!ver) throw new Error('Text too long for a QR code');
  const [ecLen, groups] = QV[ver], capBytes = groups.reduce((s, [n, d]) => s + n * d, 0);
  const bits = [];
  const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push(v >>> i & 1); };
  put(4, 4); put(bytes.length, ver < 10 ? 8 : 16); bytes.forEach(b => put(b, 8));
  put(0, Math.min(4, capBytes * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let p = 0; data.length < capBytes; p ^= 1) data.push(p ? 0x11 : 0xEC);
  const div = rsDivisor(ecLen), blocks = []; let k = 0;
  for (const [n, d] of groups) for (let i = 0; i < n; i++) { const dat = data.slice(k, k + d); k += d; blocks.push({ dat, ec: rsRemainder(dat, div) }); }
  const cw = [], maxD = Math.max(...blocks.map(b => b.dat.length));
  for (let i = 0; i < maxD; i++) blocks.forEach(b => { if (i < b.dat.length) cw.push(b.dat[i]); });
  for (let i = 0; i < ecLen; i++) blocks.forEach(b => cw.push(b.ec[i]));

  const size = ver * 4 + 17, mod = [], fn = [];
  for (let y = 0; y < size; y++) { mod.push(new Array(size).fill(false)); fn.push(new Array(size).fill(false)); }
  const setF = (x, y, d) => { mod[y][x] = d; fn[y][x] = true; };
  for (let i = 0; i < size; i++) { setF(6, i, i % 2 === 0); setF(i, 6, i % 2 === 0); }
  const finder = (cx, cy) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy)); if (x >= 0 && x < size && y >= 0 && y < size) setF(x, y, d !== 2 && d !== 4); } };
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
  const al = ALIGN[ver], na = al.length;
  for (let i = 0; i < na; i++) for (let j = 0; j < na; j++) {
    if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) setF(al[i] + dx, al[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  const formatBits = mask => {
    const d = (0 << 3) | mask; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = ((d << 10) | r) ^ 0x5412, g = i => ((b >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) setF(8, i, g(i));
    setF(8, 7, g(6)); setF(8, 8, g(7)); setF(7, 8, g(8));
    for (let i = 9; i < 15; i++) setF(14 - i, 8, g(i));
    for (let i = 0; i < 8; i++) setF(size - 1 - i, 8, g(i));
    for (let i = 8; i < 15; i++) setF(8, size - 15 + i, g(i));
    setF(8, size - 8, true);
  };
  formatBits(0);
  if (ver >= 7) {
    let r = ver; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25);
    const b = (ver << 12) | r;
    for (let i = 0; i < 18; i++) { const d = ((b >>> i) & 1) === 1, a = size - 11 + i % 3, c = Math.floor(i / 3); setF(a, c, d); setF(c, a, d); }
  }
  let bi = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < size; v++) for (let j = 0; j < 2; j++) {
      const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - v : v;
      if (!fn[y][x] && bi < cw.length * 8) { mod[y][x] = ((cw[bi >>> 3] >>> (7 - (bi & 7))) & 1) === 1; bi++; }
    }
  }
  const maskFn = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x, y) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => x * y % 2 + x * y % 3 === 0,
    (x, y) => (x * y % 2 + x * y % 3) % 2 === 0, (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0];
  const applyMask = m => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fn[y][x] && maskFn[m](x, y)) mod[y][x] = !mod[y][x]; };
  const penalty = () => {
    let p = 0, dark = 0;
    const line = get => { let run = 1, s = ''; for (let i = 0; i < size; i++) { const v = get(i); s += v ? '1' : '0'; if (i > 0 && v === get(i - 1)) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; }
      for (const pat of ['10111010000', '00001011101']) { let at = s.indexOf(pat); while (at >= 0) { p += 40; at = s.indexOf(pat, at + 1); } } };
    for (let y = 0; y < size; y++) line(i => mod[y][i]);
    for (let x = 0; x < size; x++) line(i => mod[i][x]);
    for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) { const c = mod[y][x]; if (c === mod[y][x + 1] && c === mod[y + 1][x] && c === mod[y + 1][x + 1]) p += 3; }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (mod[y][x]) dark++;
    const t = size * size; p += (Math.ceil(Math.abs(dark * 20 - t * 10) / t) - 1) * 10;
    return p;
  };
  let best = 0, bestP = Infinity;
  for (let m = 0; m < 8; m++) { applyMask(m); formatBits(m); const s = penalty(); if (s < bestP) { bestP = s; best = m; } applyMask(m); }
  applyMask(best); formatBits(best);
  return { size, modules: mod, version: ver, mask: best };
};
M.qrSvg = (text, opt) => {
  const o = Object.assign({ margin: 4, dark: '#000', light: '#fff' }, opt || {}), q = M.qr(text), n = q.size + o.margin * 2;
  let d = '';
  for (let y = 0; y < q.size; y++) for (let x = 0; x < q.size; x++) if (q.modules[y][x]) d += 'M' + (x + o.margin) + ' ' + (y + o.margin) + 'h1v1h-1z';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n + ' ' + n + '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="' + o.light + '"/><path d="' + d + '" fill="' + o.dark + '"/></svg>';
};

if (typeof module !== 'undefined' && module.exports) module.exports = M;
root.PBMedia = M;
})(typeof window !== 'undefined' ? window : globalThis);
