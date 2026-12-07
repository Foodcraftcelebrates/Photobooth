/* Photo Booth core: themes, strip drawing, Google Drive backend client and offline upload queue.
   Shared by index.html (booth), studio.html and print.html. */
(function () {
'use strict';
const PB = window.PB = {};

/* ---------- Fonts ---------- */
PB.FONTS = [
  ['Pinyon Script', 'script'], ['Great Vibes', 'script'], ['Parisienne', 'script'], ['Allura', 'script'], ['Dancing Script', 'script'],
  ['Cormorant Garamond', 'serif'], ['Playfair Display', 'serif'], ['Bodoni Moda', 'serif'], ['Cinzel', 'serif'],
  ['Montserrat', 'sans'], ['Josefin Sans', 'sans']
];
PB.isScript = f => (PB.FONTS.find(x => x[0] === f) || [])[1] === 'script';
(function () {
  const fam = ['Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500', 'Pinyon+Script', 'Great+Vibes', 'Parisienne', 'Allura', 'Dancing+Script:wght@500',
    'Playfair+Display:wght@500;600', 'Bodoni+Moda:wght@500;600', 'Cinzel:wght@500;600', 'Montserrat:wght@500;600', 'Josefin+Sans:wght@500;600'];
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?' + fam.map(f => 'family=' + f).join('&') + '&display=swap';
  document.head.append(l);
})();
PB.fontsReady = () => document.fonts
  ? Promise.all(PB.FONTS.map(([f]) => document.fonts.load('600 40px "' + f + '"').catch(() => {}))
      .concat(document.fonts.load('italic 500 40px "Cormorant Garamond"').catch(() => {}))).then(() => {}, () => {})
  : Promise.resolve();

/* ---------- Looks ---------- */
PB.BACKDROPS = {
  velvet:    { label: 'Bordeaux velvet', c: ['#4a0810', '#7a131d', '#ad2736', '#8a1823', '#590b14'], ink: '#f7ecd9', muted: '#e2c9a6' },
  midnight:  { label: 'Midnight velvet', c: ['#0b1230', '#17224f', '#2f3f80', '#1b2a5e', '#0e163a'], ink: '#eef0f8', muted: '#c2c8e0' },
  emerald:   { label: 'Emerald velvet', c: ['#062218', '#0d3b2a', '#1d6246', '#104430', '#082a1e'], ink: '#eef5ec', muted: '#bfd5c5' },
  blush:     { label: 'Blush satin', c: ['#c48a8a', '#ddaca8', '#f3d4ce', '#e3b8b2', '#cb9692'], ink: '#3d1f22', muted: '#5e383b' },
  champagne: { label: 'Champagne silk', c: ['#b3945f', '#d3ba8d', '#efe1c2', '#d9c398', '#bd9f6c'], ink: '#33240f', muted: '#5a4527' },
  noir:      { label: 'Noir', c: ['#050505', '#141414', '#262626', '#181818', '#080808'], ink: '#f2ede4', muted: '#bdb5a8' }
};
PB.PLATES = {
  gold:   { label: 'Gold', frame: 'linear-gradient(135deg,#f3d9a4,#a8743a 28%,#f6e2b4 50%,#8d5a28 75%,#e7c48a)', face: 'radial-gradient(ellipse at 50% 50%,#fffaf0,#f8e8c6 55%,#e3c58c)', ink: '#a27b3c', edge: '#c9a46a', glow: '#e6c27f', ring: ['#dcb67a', '#7d5326'] },
  silver: { label: 'Silver', frame: 'linear-gradient(135deg,#f6f6f6,#8e9399 28%,#ffffff 50%,#737980 75%,#d9dde1)', face: 'radial-gradient(ellipse at 50% 50%,#ffffff,#eef0f2 55%,#cdd2d8)', ink: '#5d6570', edge: '#a9b0b8', glow: '#d2d8de', ring: ['#d5d9de', '#6a7077'] },
  rose:   { label: 'Rose gold', frame: 'linear-gradient(135deg,#f6d1c1,#b06f5f 28%,#fbe3da 50%,#955546 75%,#e9b7a6)', face: 'radial-gradient(ellipse at 50% 50%,#fff8f5,#f9e3da 55%,#e8bfb0)', ink: '#9a5d50', edge: '#d39c8c', glow: '#ecc0b2', ring: ['#e6b3a3', '#8a4c40'] }
};
PB.BUTTONS = {
  enamel: { label: 'Enamel blue', bg: 'radial-gradient(circle at 40% 32%,#f1f8fc,#c6dae7 45%,#91b0c5 85%)', ink: '#56748a' },
  ivory:  { label: 'Ivory', bg: 'radial-gradient(circle at 40% 32%,#fffdf8,#f2e8d8 45%,#d6c3a3 85%)', ink: '#74603e' },
  blush:  { label: 'Blush', bg: 'radial-gradient(circle at 40% 32%,#fff4f2,#f2cfc9 45%,#d8a098 85%)', ink: '#874a44' },
  sage:   { label: 'Sage', bg: 'radial-gradient(circle at 40% 32%,#f4f8f1,#cfdcc8 45%,#9db193 85%)', ink: '#4f6247' },
  ruby:   { label: 'Ruby', bg: 'radial-gradient(circle at 40% 32%,#ffd9dc,#d6606b 45%,#9a2632 85%)', ink: '#fff4f4' }
};
PB.LAYOUTS = {
  grid:     { label: '2×2', long: '2 × 2 grid (4 × 6 in)', W: 1200, H: 1800, cols: 2, rows: 2, pad: 60, gap: 24, cw: 528, ch: 660 },
  vertical: { label: 'Vertical', long: 'Vertical strip (2 × 6 in)', W: 600, H: 1800, cols: 1, rows: 4, pad: 30, gap: 16, cw: 540, ch: 380 }
};
PB.cell = (L, i) => [L.pad + (i % L.cols) * (L.cw + L.gap), L.pad + Math.floor(i / L.cols) * (L.ch + L.gap)];

/* ---------- Helpers ---------- */
PB.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
PB.today = () => new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
PB.slug = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'photo-booth';
PB.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
PB.clone = o => JSON.parse(JSON.stringify(o));
PB.sleep = ms => new Promise(r => setTimeout(r, ms));
PB.stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()); };
PB.mix = (a, b, t) => {
  const h = x => { x = String(x || '#000').replace('#', ''); if (x.length === 3) x = x.replace(/./g, '$&$&'); const n = parseInt(x, 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const A = h(a), B = h(b);
  return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',') + ')';
};
PB.blobToDataURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
PB.loadImage = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

/* ---------- Themes ---------- */
PB.defaultFrames = () => [
  { id: 'ivory', label: 'Ivory', kind: 'design', bg: '#fbf8f2', ink: '#3b2a20', accent: '#d6c8b4', font: 'Pinyon Script' },
  { id: 'lilac', label: 'Lilac', kind: 'design', bg: '#ece5f3', ink: '#4a3a5c', accent: '#c3b4d6', font: 'Cormorant Garamond' },
  { id: 'bordeaux', label: 'Bordeaux', kind: 'design', bg: '#6b1420', ink: '#f1dcb4', accent: '#c9a25a', font: 'Pinyon Script' },
  { id: 'noir', label: 'Noir', kind: 'design', bg: '#151112', ink: '#e6cf9e', accent: '#b8955a', font: 'Pinyon Script' }
];
/* Booth styles: the whole look of the booth screen. Each has a matching starting look and strip frames. */
PB.SKINS = {
  curtain: { label: 'Curtain booth', press: 'Press', blurb: 'Velvet curtains, a brass nameplate and a gilt frame. The classic.',
    look: { backdrop: 'velvet', plate: 'gold', button: 'enamel', titleFont: 'Pinyon Script' },
    frames: () => [{ id: 'velvet', label: 'Velvet curtain', kind: 'design', decor: 'curtain', bg: '#7a131d', ink: '#7a5a26', accent: '#d9b26f', font: 'Pinyon Script' }].concat(PB.defaultFrames()) },
  airplane: { label: 'Airplane window', press: 'Ready for take-off', blurb: 'Guests pose in a cabin window and leave with a boarding-pass strip.',
    look: { plate: 'silver', button: 'enamel', titleFont: 'Montserrat' },
    frames: () => [
      { id: 'windowseat', label: 'Window seat', kind: 'design', decor: 'window', bg: '#dfe3e7', ink: '#1d3557', accent: '#e63946', font: 'Montserrat', from: 'SIN', to: 'LOVE' },
      { id: 'boarding', label: 'Boarding pass', kind: 'design', decor: 'boarding', bg: '#ffffff', ink: '#1d3557', accent: '#e63946', font: 'Montserrat', from: 'SIN', to: 'LOVE' },
      { id: 'sky', label: 'Sky', kind: 'design', bg: '#dcebf7', ink: '#1d3557', accent: '#9cc3e4', font: 'Great Vibes' }] },
  payphone: { label: 'Payphone', press: 'Insert a smile', blurb: 'A chrome street payphone with a keypad and a bright phone sign.',
    look: { plate: 'silver', button: 'ivory', titleFont: 'Josefin Sans' },
    frames: () => [
      { id: 'payphonebox', label: 'Payphone', kind: 'design', decor: 'payphone', bg: '#c9ced3', ink: '#ffffff', accent: '#1f5fa8', font: 'Josefin Sans' },
      { id: 'phonecard', label: 'Phone card', kind: 'design', bg: '#1d4e89', ink: '#ffffff', accent: '#f2c14e', font: 'Josefin Sans' },
      { id: 'chrome', label: 'Chrome', kind: 'design', bg: '#eceff2', ink: '#1d2a38', accent: '#9aa3ad', font: 'Josefin Sans' }] },
  telephone: { label: 'Retro telephone', press: 'Dial to start', blurb: 'A glossy red rotary phone. Guests turn the dial to start.',
    look: { plate: 'gold', button: 'ruby', titleFont: 'Great Vibes' },
    frames: () => [
      { id: 'rotary', label: 'Rotary red', kind: 'design', decor: 'rotary', bg: '#b3121f', ink: '#fff3e6', accent: '#f4c6c9', font: 'Great Vibes' },
      { id: 'rotarycream', label: 'Rotary cream', kind: 'design', decor: 'rotary', bg: '#f3e6da', ink: '#b3121f', accent: '#e7b7b0', font: 'Great Vibes' },
      { id: 'cherry', label: 'Cherry', kind: 'design', bg: '#b3121f', ink: '#fff3e6', accent: '#f4c6c9', font: 'Great Vibes' }] },
  tv: { label: 'Vintage TV', press: 'Tune in', blurb: 'A wooden seventies TV set with rabbit-ear antennas and a film-strip print.',
    look: { plate: 'gold', button: 'ivory', titleFont: 'Playfair Display' },
    frames: () => [
      { id: 'tvscreens', label: 'TV screens', kind: 'design', decor: 'tv', bg: '#6b3a1c', ink: '#fff1dc', accent: '#a7a197', font: 'Playfair Display' },
      { id: 'film', label: 'Film strip', kind: 'design', decor: 'film', bg: '#161313', ink: '#f5e9d6', accent: '#e9a23b', font: 'Playfair Display' },
      { id: 'seventies', label: 'Seventies', kind: 'design', bg: '#e9a23b', ink: '#4a2511', accent: '#8c3b12', font: 'Playfair Display' }] },
  mirror: { label: 'Vanity mirror', press: 'Strike a pose', blurb: 'A dressing-room mirror ringed with glowing bulbs, on blush marble.',
    look: { plate: 'rose', button: 'blush', titleFont: 'Great Vibes' },
    frames: () => [
      { id: 'marquee', label: 'Marquee bulbs', kind: 'design', decor: 'bulbs', bg: '#f6dcd8', ink: '#7a3e48', accent: '#d39c8c', font: 'Great Vibes' },
      { id: 'blushpink', label: 'Blush', kind: 'design', bg: '#f6dcd8', ink: '#7a3e48', accent: '#d8a7a0', font: 'Great Vibes' },
      { id: 'champagne', label: 'Champagne', kind: 'design', bg: '#efe1c2', ink: '#5a4527', accent: '#c9a86a', font: 'Great Vibes' }] }
};
/* Give a theme the starting look and frames of a booth style (keeps the names, date and any other frames). */
PB.applySkinLook = (t, skin) => {
  const S = PB.SKINS[skin] || PB.SKINS.curtain;
  Object.assign(t, S.look, { skin });
  const stock = new Set(PB.defaultFrames().concat(...Object.values(PB.SKINS).map(k => k.frames())).map(f => f.id));
  t.frames = S.frames().concat((t.frames || []).filter(f => !stock.has(f.id)));
  return t;
};
PB.defaultTheme = () => ({
  id: 'default', name: 'Ana & Leo wedding', title: 'Ana & Leo', date: PB.today(), line: '', skin: 'curtain',
  backdrop: 'velvet', plate: 'gold', button: 'enamel', titleFont: 'Pinyon Script',
  layouts: ['grid', 'vertical'], layout: 'grid', colour: true, countdown: 3,
  frames: PB.SKINS.curtain.frames()
});
PB.normalize = t => {
  const d = PB.defaultTheme(), o = Object.assign({}, d, t || {});
  if (!PB.SKINS[o.skin]) o.skin = 'curtain';
  if (!PB.BACKDROPS[o.backdrop]) o.backdrop = d.backdrop;
  if (!PB.PLATES[o.plate]) o.plate = d.plate;
  if (!PB.BUTTONS[o.button]) o.button = d.button;
  if (!PB.FONTS.some(f => f[0] === o.titleFont)) o.titleFont = d.titleFont;
  o.layouts = (Array.isArray(o.layouts) ? o.layouts : d.layouts).filter(l => PB.LAYOUTS[l]);
  if (!o.layouts.length) o.layouts = ['grid'];
  if (!o.layouts.includes(o.layout)) o.layout = o.layouts[0];
  if (![3, 5, 10].includes(+o.countdown)) o.countdown = 3; else o.countdown = +o.countdown;
  o.frames = (Array.isArray(o.frames) && o.frames.length ? o.frames : d.frames).map(f => {
    const g = Object.assign({ id: PB.uid(), label: 'Frame', kind: 'design', bg: '#ffffff', ink: '#222222', accent: '#cccccc', font: 'Cormorant Garamond' }, f);
    if (g.kind === 'art') g.art = Object.assign({ grid: null, vertical: null }, g.art || {});
    if (!PB.DECORS[g.decor]) g.decor = 'classic';
    g.from = String(g.from == null ? 'SIN' : g.from).slice(0, 6); g.to = String(g.to == null ? 'LOVE' : g.to).slice(0, 6);
    return g;
  });
  ['name', 'title', 'date', 'line'].forEach(k => { o[k] = String(o[k] == null ? '' : o[k]); });
  if (!o.id) o.id = PB.uid();
  return o;
};

/* ---------- Strip drawing ---------- */
PB.TONES = {
  colour: [['saturate', 1.08], ['contrast', 1.04], ['sepia', .06]],
  bw: [['grayscale', 1], ['contrast', 1.12], ['brightness', 1.04]]
};
PB.css = ops => ops.map(([k, v]) => k + '(' + v + ')').join(' ') || 'none';
function opm(k, v) {
  if (k === 'grayscale') { const s = 1 - v; return [[.2126 + .7874 * s, .7152 - .7152 * s, .0722 - .0722 * s, 0], [.2126 - .2126 * s, .7152 + .2848 * s, .0722 - .0722 * s, 0], [.2126 - .2126 * s, .7152 - .7152 * s, .0722 + .9278 * s, 0]]; }
  if (k === 'sepia') { const s = 1 - v; return [[.393 + .607 * s, .769 - .769 * s, .189 - .189 * s, 0], [.349 - .349 * s, .686 + .314 * s, .168 - .168 * s, 0], [.272 - .272 * s, .534 - .534 * s, .131 + .869 * s, 0]]; }
  if (k === 'saturate') { const s = v; return [[.213 + .787 * s, .715 - .715 * s, .072 - .072 * s, 0], [.213 - .213 * s, .715 + .285 * s, .072 - .072 * s, 0], [.213 - .213 * s, .715 - .715 * s, .072 + .928 * s, 0]]; }
  const o = k === 'contrast' ? (.5 - .5 * v) * 255 : 0;
  return [[v, 0, 0, o], [0, v, 0, o], [0, 0, v, o]];
}
PB.develop = (x, fx, fy, w, h, ops) => {
  let M = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0]];
  for (const [k, v] of ops) { const O = opm(k, v); M = O.map(r => [0, 1, 2, 3].map(j => r[0] * M[0][j] + r[1] * M[1][j] + r[2] * M[2][j] + (j === 3 ? r[3] : 0))); }
  const m = M.flat(), d = x.getImageData(fx, fy, w, h), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], g = p[i + 1], b = p[i + 2];
    p[i] = m[0] * r + m[1] * g + m[2] * b + m[3]; p[i + 1] = m[4] * r + m[5] * g + m[6] * b + m[7]; p[i + 2] = m[8] * r + m[9] * g + m[10] * b + m[11];
  }
  x.putImageData(d, fx, fy);
};
PB.drawCover = (x, src, fx, fy, w, h) => {
  const sw0 = src.naturalWidth || src.videoWidth || src.width, sh0 = src.naturalHeight || src.videoHeight || src.height;
  const sa = sw0 / sh0, ta = w / h; let sx = 0, sy = 0, sw = sw0, sh = sh0;
  if (sa > ta) { sw = sh * ta; sx = (sw0 - sw) / 2; } else { sh = sw / ta; sy = (sh0 - sh) / 2; }
  x.drawImage(src, sx, sy, sw, sh, fx, fy, w, h);
};
const SAMPLE_BG = [['#efd2bf', '#c99a82'], ['#d5dfeb', '#93a7bf'], ['#ecdcc8', '#bb9f80'], ['#e0d7ec', '#a495bd']];
PB.drawSample = (x, fx, fy, w, h, i) => {
  const g = x.createLinearGradient(fx, fy, fx, fy + h), c = SAMPLE_BG[i % 4];
  g.addColorStop(0, c[0]); g.addColorStop(1, c[1]);
  x.fillStyle = g; x.fillRect(fx, fy, w, h);
  x.save(); x.beginPath(); x.rect(fx, fy, w, h); x.clip();
  x.fillStyle = 'rgba(70,45,38,.42)';
  const cx = fx + w * (i % 2 ? .58 : .44), r = Math.min(w, h) * .15;
  x.beginPath(); x.arc(cx, fy + h * .43, r, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.ellipse(cx, fy + h * 1.02, w * .3, h * .36, 0, 0, Math.PI * 2); x.fill();
  x.restore();
};
/* Four sample "photos" for previews and demos */
PB.sampleShots = () => [0, 1, 2, 3].map(i => { const c = document.createElement('canvas'); c.width = 960; c.height = 1200; PB.drawSample(c.getContext('2d'), 0, 0, 960, 1200, i); return c; });
function rrect(x, rx, ry, w, h, r) { x.beginPath(); if (x.roundRect) x.roundRect(rx, ry, w, h, r); else x.rect(rx, ry, w, h); }
/* Rounded rectangle with elliptical corners (airplane windows, TV screens) */
function erect(x, rx, ry, w, h, ax, ay) {
  ax = Math.min(ax, w / 2); ay = Math.min(ay, h / 2);
  x.beginPath(); x.moveTo(rx + ax, ry); x.lineTo(rx + w - ax, ry);
  x.ellipse(rx + w - ax, ry + ay, ax, ay, 0, -Math.PI / 2, 0); x.lineTo(rx + w, ry + h - ay);
  x.ellipse(rx + w - ax, ry + h - ay, ax, ay, 0, 0, Math.PI / 2); x.lineTo(rx + ax, ry + h);
  x.ellipse(rx + ax, ry + h - ay, ax, ay, 0, Math.PI / 2, Math.PI); x.lineTo(rx, ry + ay);
  x.ellipse(rx + ax, ry + ay, ax, ay, 0, Math.PI, Math.PI * 1.5); x.closePath();
}
function plane(x, cx, cy, size) {
  x.save(); x.translate(cx, cy); x.scale(size / 24, size / 24); x.beginPath();
  [[-10, -1.3], [3, -1.3], [-2, -9.5], [1.2, -9.5], [8, -1.3], [10.5, -1.3]].forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b));
  x.quadraticCurveTo(13, 0, 10.5, 1.3);
  [[8, 1.3], [1.2, 9.5], [-2, 9.5], [3, 1.3], [-7, 1.3], [-9, 4.5], [-11.2, 4.5], [-10, 0], [-11.2, -4.5], [-9, -4.5]].forEach(([a, b]) => x.lineTo(a, b));
  x.closePath(); x.fill(); x.restore();
}
const foot = L => { const y = L.pad + L.rows * L.ch + (L.rows - 1) * L.gap; return [y, L.H - y]; };
/* Names in the frame's font, shrunk to fit */
function names(x, T, F, cx, cy, maxW, size, color, weight) {
  const script = PB.isScript(F.font), name = script ? T.title : T.title.toUpperCase(), ls = 'letterSpacing' in x;
  if (!name.trim()) return;
  let fs = script ? size : size * .5;
  const font = () => { x.font = script ? fs + 'px "' + F.font + '", cursive' : (weight || 600) + ' ' + fs + 'px "' + F.font + '", Georgia, serif'; if (ls) x.letterSpacing = script ? '0px' : Math.round(fs * .12) + 'px'; };
  font(); while (x.measureText(name).width > maxW && fs > 8) { fs -= 2; font(); }
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = color; x.fillText(name, cx, cy);
  if (ls) x.letterSpacing = '0px';
}
function dateLine(x, T, cx, cy, size, color, maxW) {
  const t = [T.date.trim(), T.line.trim()].filter(Boolean).join('   ·   ');
  if (!t) return;
  x.font = 'italic 500 ' + size + 'px "Cormorant Garamond", Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = color; x.globalAlpha = .85; x.fillText(t, cx, cy, maxW); x.globalAlpha = 1;
}
function drawText(x, L, F, T) {
  const [fy0, fh] = foot(L), cx = L.W / 2, maxW = L.W - L.pad * 2;
  const script = PB.isScript(F.font), name = script ? T.title : T.title.toUpperCase(), has = !!T.line.trim();
  const yT = fy0 + fh * (has ? .32 : .42), yD = fy0 + fh * (has ? .62 : .76), yL = fy0 + fh * .84;
  const ls = 'letterSpacing' in x;
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = F.ink;
  let fs = script ? fh * (has ? .31 : .36) : fh * (has ? .14 : .17);
  const font = () => { x.font = script ? fs + 'px "' + F.font + '", cursive' : '600 ' + fs + 'px "' + F.font + '", Georgia, serif'; if (ls) x.letterSpacing = script ? '0px' : Math.round(fs * .14) + 'px'; };
  font();
  while (x.measureText(name).width > maxW && fs > 10) { fs -= 2; font(); }
  if (name.trim()) x.fillText(name, cx, yT);
  if (ls) x.letterSpacing = '0px';
  const ds = fh * (has ? .1 : .12);
  if (T.date.trim()) {
    x.font = 'italic 500 ' + ds + 'px "Cormorant Garamond", Georgia, serif'; x.globalAlpha = .75;
    x.fillText(T.date, cx, yD, maxW * .7); x.globalAlpha = 1;
    const dw = Math.min(x.measureText(T.date).width, maxW * .7), ln = fh * .14, gp = ds * .6;
    x.strokeStyle = F.accent; x.lineWidth = Math.max(1.5, ds * .06);
    x.beginPath(); x.moveTo(cx - dw / 2 - gp - ln, yD); x.lineTo(cx - dw / 2 - gp, yD); x.moveTo(cx + dw / 2 + gp, yD); x.lineTo(cx + dw / 2 + gp + ln, yD); x.stroke();
  }
  if (has) { x.font = '600 ' + ds * .9 + 'px "Cormorant Garamond", Georgia, serif'; x.globalAlpha = .75; x.fillText(T.line, cx, yL, maxW); x.globalAlpha = 1; }
}
function boardingFooter(x, L, F, T, paper) {
  const [fy0, fh] = foot(L), cx = L.W / 2, u = fh / 200, py = fy0 + fh * .12;
  x.save(); x.setLineDash([8 * u, 7 * u]); x.strokeStyle = PB.mix(paper, F.ink, .35); x.lineWidth = Math.max(1.5, 2 * u);
  x.beginPath(); x.moveTo(L.pad * .5, py); x.lineTo(L.W - L.pad * .5, py); x.stroke(); x.restore();
  x.fillStyle = PB.mix(paper, F.ink, .12);
  x.beginPath(); x.arc(0, py, 12 * u, 0, Math.PI * 2); x.fill(); x.beginPath(); x.arc(L.W, py, 12 * u, 0, Math.PI * 2); x.fill();
  const side = L.W * .22, small = '600 ' + 11 * u + 'px Montserrat, Arial, sans-serif', soft = PB.mix(paper, F.ink, .55);
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = soft; x.font = small; x.fillText('FROM', cx - side, fy0 + fh * .25); x.fillText('TO', cx + side, fy0 + fh * .25);
  x.fillStyle = F.ink; x.font = '700 ' + 34 * u + 'px Montserrat, Arial, sans-serif';
  x.fillText(F.from || '', cx - side, fy0 + fh * .39, side * 1.3); x.fillText(F.to || '', cx + side, fy0 + fh * .39, side * 1.3);
  x.fillStyle = F.accent; plane(x, cx, fy0 + fh * .37, 30 * u);
  x.fillStyle = soft; x.font = small; x.fillText('PASSENGER', cx, fy0 + fh * .55);
  names(x, T, F, cx, fy0 + fh * .68, L.W - L.pad * 2, 40 * u, F.ink, 700);
  x.fillStyle = soft; x.font = small; x.textAlign = 'center';
  x.fillText([T.date.trim(), T.line.trim() || 'SEAT 2A'].filter(Boolean).join('   ·   ').toUpperCase(), cx, fy0 + fh * .86, L.W - L.pad * 2);
}
function bulb(x, cx, cy, r) {
  const g = x.createRadialGradient(cx, cy, 0, cx, cy, r * 2.2);
  g.addColorStop(0, '#fffdf4'); g.addColorStop(.38, '#fff1c8'); g.addColorStop(.46, 'rgba(255,210,122,.7)'); g.addColorStop(1, 'rgba(255,210,122,0)');
  x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r * 2.2, 0, Math.PI * 2); x.fill();
}
function knob(x, cx, cy, r) {
  const g = x.createRadialGradient(cx - r * .3, cy - r * .3, r * .1, cx, cy, r);
  g.addColorStop(0, '#f4efe6'); g.addColorStop(1, '#9b938a');
  x.fillStyle = '#1d130c'; x.beginPath(); x.arc(cx, cy, r * 1.15, 0, Math.PI * 2); x.fill();
  x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
  x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = r * .08;
  for (let a = 0; a < 16; a++) { const t = a / 16 * Math.PI * 2; x.beginPath(); x.moveTo(cx + Math.cos(t) * r * .62, cy + Math.sin(t) * r * .62); x.lineTo(cx + Math.cos(t) * r * .95, cy + Math.sin(t) * r * .95); x.stroke(); }
}
function dial(x, cx, cy, R, plate, hole) {
  x.fillStyle = 'rgba(0,0,0,.18)'; x.beginPath(); x.arc(cx, cy + R * .06, R * 1.02, 0, Math.PI * 2); x.fill();
  x.fillStyle = plate; x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.fill();
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 ' + R * .2 + 'px "Cormorant Garamond", Georgia, serif';
  [60, 30, 0, -30, -60, -90, -120, -150, -180, -210].forEach((a, i) => {
    const t = a * Math.PI / 180, hx = cx + R * .66 * Math.sin(t), hy = cy - R * .66 * Math.cos(t);
    x.strokeStyle = hole; x.lineWidth = R * .045; x.beginPath(); x.arc(hx, hy, R * .16, 0, Math.PI * 2); x.stroke();
    x.fillStyle = hole; x.fillText('1234567890'[i], hx, hy + R * .01);
  });
  x.fillStyle = hole; x.beginPath(); x.arc(cx, cy, R * .3, 0, Math.PI * 2); x.fill();
  x.fillStyle = plate; x.beginPath(); x.arc(cx, cy, R * .22, 0, Math.PI * 2); x.fill();
  x.save(); x.translate(cx, cy); x.rotate(108 * Math.PI / 180); x.fillStyle = '#d7dbe0'; rrect(x, -R * .05, -R * 1.08, R * .1, R * .3, R * .05); x.fill(); x.restore();
}
/* Strip designs. bg draws the paper, under/clip/over wrap each photo, fg draws the footer. */
const DECOR = {
  classic: {
    bg(x, L, F) { x.fillStyle = F.bg; x.fillRect(0, 0, L.W, L.H); const ri = L.pad * .45; x.strokeStyle = F.accent; x.lineWidth = 2; x.strokeRect(ri, ri, L.W - ri * 2, L.H - ri * 2); },
    fg: drawText
  },
  film: {
    bg(x, L, F) {
      x.fillStyle = F.bg; x.fillRect(0, 0, L.W, L.H);
      const hw = L.pad * .42, hh = L.pad * .6, step = L.pad * 1.12, inset = L.pad * .29;
      x.fillStyle = '#efe7da';
      for (let y = L.pad * .5; y < L.H - hh - L.pad * .2; y += step) { rrect(x, inset, y, hw, hh, hw * .25); x.fill(); rrect(x, L.W - inset - hw, y, hw, hh, hw * .25); x.fill(); }
      x.fillStyle = F.accent; x.textAlign = 'left'; x.textBaseline = 'middle'; x.font = '600 ' + L.pad * .3 + 'px Montserrat, Arial, sans-serif';
      for (let i = 0; i < 4; i++) { const [fx, fy] = PB.cell(L, i); x.fillText((i + 1) + 'A', fx + 4, fy + L.ch + Math.min(L.gap, L.pad) * .5); }
    },
    fg: drawText
  },
  boarding: {
    bg(x, L, F) { x.fillStyle = F.bg; x.fillRect(0, 0, L.W, L.H); x.fillStyle = F.accent; x.fillRect(0, 0, L.W, L.pad * .34); },
    fg(x, L, F, T) { boardingFooter(x, L, F, T, F.bg); }
  },
  curtain: {
    bg(x, L, F) {
      const u = L.pad / 30, g = x.createLinearGradient(0, 0, L.W, 0), n = Math.max(6, Math.round(L.W / (34 * u)));
      for (let k = 0; k <= n; k++) g.addColorStop(k / n, k % 2 ? PB.mix(F.bg, '#000000', .3) : PB.mix(F.bg, '#ffffff', .14));
      x.fillStyle = g; x.fillRect(0, 0, L.W, L.H);
      const v = x.createLinearGradient(0, 0, 0, L.H); v.addColorStop(0, 'rgba(0,0,0,.3)'); v.addColorStop(.2, 'rgba(0,0,0,0)'); v.addColorStop(.8, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.35)');
      x.fillStyle = v; x.fillRect(0, 0, L.W, L.H);
      const r = L.pad * .5; x.fillStyle = PB.mix(F.bg, '#000000', .4);
      for (let c = r; c < L.W + r; c += r * 2) { x.beginPath(); x.arc(c, 0, r, 0, Math.PI); x.fill(); }
      x.strokeStyle = F.accent; x.lineWidth = 2 * u; const ri = L.pad * .3; x.strokeRect(ri, ri + r * .5, L.W - ri * 2, L.H - ri * 2 - r * .5);
    },
    empty: '#e9dcc8',
    under(x, fx, fy, w, h, L, F) { const u = L.pad / 30, m = 3 * u; x.fillStyle = '#f6efe4'; x.fillRect(fx - m, fy - m, w + m * 2, h + m * 2); x.strokeStyle = F.accent; x.lineWidth = 1.5 * u; x.strokeRect(fx - m - 1.5 * u, fy - m - 1.5 * u, w + m * 2 + 3 * u, h + m * 2 + 3 * u); },
    fg(x, L, F, T) {
      const [fy0, fh] = foot(L), cx = L.W / 2, ph = fh * .44, cy = fy0 + fh * .4, pw = Math.min(L.W - L.pad * 2, L.W * .82);
      const g = x.createLinearGradient(cx - pw / 2, cy - ph / 2, cx + pw / 2, cy + ph / 2);
      [[0, .45, '#ffffff'], [.28, .3, '#000000'], [.52, .5, '#ffffff'], [.78, .32, '#000000'], [1, .3, '#ffffff']].forEach(([o, t, c]) => g.addColorStop(o, PB.mix(F.accent, c, t)));
      x.fillStyle = 'rgba(0,0,0,.35)'; rrect(x, cx - pw / 2, cy - ph / 2 + ph * .08, pw, ph, ph * .08); x.fill();
      x.fillStyle = g; rrect(x, cx - pw / 2, cy - ph / 2, pw, ph, ph * .08); x.fill();
      const b = ph * .11, f = x.createRadialGradient(cx, cy, 0, cx, cy, pw / 2); f.addColorStop(0, '#fffaf0'); f.addColorStop(.6, '#f8e8c6'); f.addColorStop(1, '#e3c58c');
      x.fillStyle = f; rrect(x, cx - pw / 2 + b, cy - ph / 2 + b, pw - b * 2, ph - b * 2, ph * .05); x.fill();
      names(x, T, F, cx, cy + ph * .02, pw - b * 4, ph * .62, F.ink);
      dateLine(x, T, cx, fy0 + fh * .8, fh * .11, F.accent, L.W - L.pad * 2);
    }
  },
  window: {
    bg(x, L, F) {
      const g = x.createLinearGradient(0, 0, 0, L.H); g.addColorStop(0, PB.mix(F.bg, '#ffffff', .5)); g.addColorStop(1, F.bg);
      x.fillStyle = g; x.fillRect(0, 0, L.W, L.H);
      x.fillStyle = PB.mix(F.bg, '#000000', .08); for (let c = 1; c < L.cols + 1; c++) x.fillRect(L.W * c / (L.cols + 1) - 1, 0, 2, L.H * .02);
    },
    clip(x, fx, fy, w, h) { const r = Math.min(w, h) * .38; erect(x, fx, fy, w, h, r, r); },
    under(x, fx, fy, w, h, L) { const u = L.pad / 30, b = 7 * u, r = Math.min(w, h) * .38;
      x.fillStyle = 'rgba(0,0,0,.12)'; erect(x, fx - b, fy - b + 3 * u, w + b * 2, h + b * 2, r + b, r + b); x.fill();
      x.fillStyle = '#f7f7f5'; erect(x, fx - b, fy - b, w + b * 2, h + b * 2, r + b, r + b); x.fill();
      x.strokeStyle = '#c4c8cc'; x.lineWidth = 1.5 * u; x.stroke(); },
    over(x, fx, fy, w, h, L) { const u = L.pad / 30, r = Math.min(w, h) * .38;
      x.save(); erect(x, fx, fy, w, h, r, r); x.clip(); x.strokeStyle = 'rgba(0,0,0,.28)'; x.lineWidth = 10 * u; erect(x, fx, fy, w, h, r, r); x.stroke(); x.restore();
      x.strokeStyle = '#d9dbde'; x.lineWidth = 2.5 * u; erect(x, fx, fy, w, h, r, r); x.stroke(); },
    fg(x, L, F, T) { boardingFooter(x, L, F, T, F.bg); }
  },
  payphone: {
    bg(x, L, F) {
      const u = L.pad / 30, g = x.createLinearGradient(0, 0, L.W, L.H);
      g.addColorStop(0, PB.mix(F.bg, '#ffffff', .6)); g.addColorStop(.4, F.bg); g.addColorStop(.6, PB.mix(F.bg, '#ffffff', .45)); g.addColorStop(1, PB.mix(F.bg, '#000000', .18));
      x.fillStyle = g; x.fillRect(0, 0, L.W, L.H);
      x.fillStyle = 'rgba(255,255,255,.1)'; for (let y = 0; y < L.H; y += 3 * u) x.fillRect(0, y, L.W, u);
      const c = L.pad * .42;
      [[c, c], [L.W - c, c], [c, L.H - c], [L.W - c, L.H - c]].forEach(([a, b]) => {
        const r = x.createRadialGradient(a - 2 * u, b - 2 * u, 0, a, b, 6 * u); r.addColorStop(0, '#ffffff'); r.addColorStop(1, '#7f878f');
        x.fillStyle = r; x.beginPath(); x.arc(a, b, 6 * u, 0, Math.PI * 2); x.fill(); });
    },
    clip(x, fx, fy, w, h, L) { rrect(x, fx, fy, w, h, 4 * L.pad / 30); },
    under(x, fx, fy, w, h, L) { const u = L.pad / 30, b = 7 * u; x.fillStyle = '#1b2027'; rrect(x, fx - b, fy - b, w + b * 2, h + b * 2, 8 * u); x.fill(); },
    fg(x, L, F, T) {
      const [fy0, fh] = foot(L), u = fh / 200, cx = L.W / 2, sw = L.W - L.pad * 2.2, sh = fh * .6, sy = fy0 + fh * .1;
      x.fillStyle = '#d3d8dd'; rrect(x, cx - sw / 2 - 4 * u, sy - 4 * u, sw + 8 * u, sh + 8 * u, 10 * u); x.fill();
      const g = x.createLinearGradient(0, sy, 0, sy + sh); g.addColorStop(0, PB.mix(F.accent, '#ffffff', .15)); g.addColorStop(1, PB.mix(F.accent, '#000000', .2));
      x.fillStyle = g; rrect(x, cx - sw / 2, sy, sw, sh, 8 * u); x.fill();
      x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 2 * u; rrect(x, cx - sw / 2 + 6 * u, sy + 6 * u, sw - 12 * u, sh - 12 * u, 5 * u); x.stroke();
      x.fillStyle = PB.mix(F.accent, '#ffffff', .7); x.font = '700 ' + 11 * u + 'px Montserrat, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      if ('letterSpacing' in x) x.letterSpacing = Math.round(5 * u) + 'px';
      x.fillText('TELEPHONE', cx, sy + sh * .24); if ('letterSpacing' in x) x.letterSpacing = '0px';
      names(x, T, F, cx, sy + sh * .62, sw - 30 * u, 46 * u, F.ink, 700);
      dateLine(x, T, cx, fy0 + fh * .85, 15 * u, '#2b333c', L.W - L.pad * 2);
    }
  },
  rotary: {
    bg(x, L, F) {
      const g = x.createRadialGradient(L.W * .3, L.H * .05, 0, L.W * .5, L.H * .4, L.H * .9);
      g.addColorStop(0, PB.mix(F.bg, '#ffffff', .28)); g.addColorStop(.45, F.bg); g.addColorStop(1, PB.mix(F.bg, '#000000', .35));
      x.fillStyle = g; x.fillRect(0, 0, L.W, L.H);
    },
    clip(x, fx, fy, w, h, L) { rrect(x, fx, fy, w, h, 12 * L.pad / 30); },
    under(x, fx, fy, w, h, L, F) { const u = L.pad / 30, b = 6 * u; x.fillStyle = 'rgba(0,0,0,.2)'; rrect(x, fx - b, fy - b + 3 * u, w + b * 2, h + b * 2, 16 * u); x.fill(); x.fillStyle = F.ink; rrect(x, fx - b, fy - b, w + b * 2, h + b * 2, 16 * u); x.fill(); },
    fg(x, L, F, T) {
      const [fy0, fh] = foot(L), R = Math.min(fh * .36, L.W * .15), dx = L.pad + R * 1.05, cy = fy0 + fh * .5;
      dial(x, dx, cy, R, F.ink, F.bg);
      const left = dx + R * 1.25, right = L.W - L.pad, tx = (left + right) / 2, tw = right - left;
      names(x, T, F, tx, cy - fh * .1, tw, fh * .34, F.ink);
      dateLine(x, T, tx, cy + fh * .2, fh * .1, F.ink, tw);
    }
  },
  tv: {
    bg(x, L, F) {
      const u = L.pad / 30; x.fillStyle = F.bg; x.fillRect(0, 0, L.W, L.H);
      for (let p = 0, k = 0; p < L.W; p += 5 * u, k++) { x.fillStyle = k % 3 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.06)'; x.fillRect(p, 0, 2.5 * u + (k % 2) * u, L.H); }
      x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 3 * u; rrect(x, L.pad * .25, L.pad * .25, L.W - L.pad * .5, L.H - L.pad * .5, 10 * u); x.stroke();
    },
    empty: '#2d2a26',
    clip(x, fx, fy, w, h) { erect(x, fx, fy, w, h, w * .12, h * .16); },
    under(x, fx, fy, w, h, L, F) { const u = L.pad / 30, b1 = 8 * u, b2 = 5 * u;
      x.fillStyle = F.accent; erect(x, fx - b1, fy - b1, w + b1 * 2, h + b1 * 2, w * .12 + b1, h * .16 + b1); x.fill();
      x.fillStyle = '#15100c'; erect(x, fx - b2, fy - b2, w + b2 * 2, h + b2 * 2, w * .12 + b2, h * .16 + b2); x.fill(); },
    over(x, fx, fy, w, h, L) { const u = L.pad / 30;
      x.save(); erect(x, fx, fy, w, h, w * .12, h * .16); x.clip();
      const g = x.createRadialGradient(fx + w / 2, fy + h / 2, Math.min(w, h) * .35, fx + w / 2, fy + h / 2, Math.max(w, h) * .72);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.5)'); x.fillStyle = g; x.fillRect(fx, fy, w, h);
      x.fillStyle = 'rgba(0,0,0,.07)'; for (let y = fy; y < fy + h; y += 3 * u) x.fillRect(fx, y, w, u);
      x.restore(); },
    fg(x, L, F, T) {
      const [fy0, fh] = foot(L), cx = L.W / 2, kr = fh * .1;
      names(x, T, F, cx, fy0 + fh * .4, L.W - L.pad * 2 - kr * 6, fh * .3, F.ink);
      dateLine(x, T, cx, fy0 + fh * .72, fh * .1, F.ink, L.W - L.pad * 2 - kr * 6);
      knob(x, L.pad + kr * 1.6, fy0 + fh * .5, kr); knob(x, L.W - L.pad - kr * 1.6, fy0 + fh * .5, kr);
    }
  },
  bulbs: {
    bg(x, L, F) {
      const u = L.pad / 30; x.fillStyle = F.bg; x.fillRect(0, 0, L.W, L.H);
      x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = 5 * u;
      [[.1, .2, .5, .05, .9, .35], [0, .7, .4, .55, 1, .8]].forEach(([a, b, c, d, e, f]) => { x.beginPath(); x.moveTo(L.W * a, L.H * b); x.quadraticCurveTo(L.W * c, L.H * d, L.W * e, L.H * f); x.stroke(); });
      const g = x.createLinearGradient(0, 0, L.W, L.H); g.addColorStop(0, PB.mix(F.accent, '#ffffff', .4)); g.addColorStop(.5, F.accent); g.addColorStop(1, PB.mix(F.accent, '#000000', .15));
      const bw = L.pad * .6, inset = L.pad * .2;
      x.strokeStyle = g; x.lineWidth = bw; rrect(x, inset + bw / 2, inset + bw / 2, L.W - inset * 2 - bw, L.H - inset * 2 - bw, 8 * u); x.stroke();
      const c = inset + bw / 2, r = L.pad * .13, step = L.pad * 1.25;
      const nx = Math.max(2, Math.round((L.W - c * 2) / step)), ny = Math.max(2, Math.round((L.H - c * 2) / step));
      for (let i = 0; i <= nx; i++) { const px = c + (L.W - c * 2) * i / nx; bulb(x, px, c, r); bulb(x, px, L.H - c, r); }
      for (let i = 1; i < ny; i++) { const py = c + (L.H - c * 2) * i / ny; bulb(x, c, py, r); bulb(x, L.W - c, py, r); }
    },
    under(x, fx, fy, w, h, L, F) { const u = L.pad / 30, m = 3 * u; x.strokeStyle = F.accent; x.lineWidth = 2 * u; x.strokeRect(fx - m, fy - m, w + m * 2, h + m * 2); },
    fg: drawText
  }
};
PB.DECORS = { classic: 'Classic', curtain: 'Velvet curtain', boarding: 'Boarding pass', window: 'Airplane windows', payphone: 'Payphone', rotary: 'Rotary phone', tv: 'TV screens', film: 'Film strip', bulbs: 'Mirror bulbs' };
PB.DECOR_COLOURS = { classic: ['Paper', 'Names', 'Lines'], curtain: ['Velvet', 'Names', 'Gold'], boarding: ['Paper', 'Text', 'Accent'], window: ['Cabin', 'Text', 'Accent'],
  payphone: ['Metal', 'Names', 'Sign'], rotary: ['Phone', 'Dial and names', 'Lines'], tv: ['Wood', 'Names', 'Chrome'], film: ['Film', 'Names', 'Edge marks'], bulbs: ['Marble', 'Names', 'Frame'] };
/* One photo, cropped to its cell and toned, on its own small canvas */
function photo(src, i, w, h, s, tone) {
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
  const x = c.getContext('2d', { willReadFrequently: !!tone });
  if (src) PB.drawCover(x, src, 0, 0, c.width, c.height); else PB.drawSample(x, 0, 0, c.width, c.height, i);
  if (tone) PB.develop(x, 0, 0, c.width, c.height, PB.TONES[tone]);
  return c;
}
/* o: {theme, frame, layout, shots[4], art (Image), tone ('colour'|'bw'|null), sample (bool), scale} */
PB.drawStrip = (x, o) => {
  const L = PB.LAYOUTS[o.layout], F = o.frame, s = o.scale || 1, shots = o.shots || [], art = F.kind === 'art';
  const D = art ? null : DECOR[F.decor] || DECOR.classic;
  x.save(); x.scale(s, s);
  if (art) {
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, L.W, L.H);
    if (o.art) x.drawImage(o.art, 0, 0, L.W, L.H);
    else { x.fillStyle = '#9a9a9a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 ' + L.W / 16 + 'px Georgia, serif'; x.fillText('Artwork missing', L.W / 2, L.H - foot(L)[1] / 2); }
  } else D.bg(x, L, F, o.theme);
  for (let i = 0; i < 4; i++) {
    const [fx, fy] = PB.cell(L, i), w = L.cw, h = L.ch;
    if (D && D.under) D.under(x, fx, fy, w, h, L, F);
    x.save();
    if (D && D.clip) { D.clip(x, fx, fy, w, h, L); x.clip(); }
    if (shots[i] || o.sample) x.drawImage(photo(shots[i], i, w, h, s, o.tone), fx, fy, w, h);
    else { x.fillStyle = art ? 'rgba(110,110,110,.38)' : D.empty || PB.mix(F.bg, F.ink, .1); x.fillRect(fx, fy, w, h); }
    x.restore();
    if (D && D.over) D.over(x, fx, fy, w, h, L, F);
  }
  if (D) D.fg(x, L, F, o.theme);
  x.restore();
};
PB.renderCanvas = o => {
  const L = PB.LAYOUTS[o.layout], s = o.scale || 1, c = document.createElement('canvas');
  c.width = Math.round(L.W * s); c.height = Math.round(L.H * s);
  PB.drawStrip(c.getContext('2d', { willReadFrequently: !!o.tone }), o);
  return c;
};
PB.templateCanvas = layout => {
  const L = PB.LAYOUTS[layout], c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = L.W; c.height = L.H;
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, L.W, L.H);
  x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let i = 0; i < 4; i++) {
    const [fx, fy] = PB.cell(L, i);
    x.fillStyle = '#d4d4d4'; x.fillRect(fx, fy, L.cw, L.ch);
    x.fillStyle = '#6b6b6b'; x.font = '600 ' + L.cw / 9 + 'px Arial, sans-serif'; x.fillText('Photo ' + (i + 1), fx + L.cw / 2, fy + L.ch / 2 - L.cw / 14);
    x.font = L.cw / 16 + 'px Arial, sans-serif'; x.fillText(L.cw + ' × ' + L.ch + ' px, ' + fx + ' px from left, ' + fy + ' px from top', fx + L.cw / 2, fy + L.ch / 2 + L.cw / 12, L.cw - 20);
  }
  const fy0 = L.pad + L.rows * L.ch + (L.rows - 1) * L.gap, fh = L.H - fy0;
  x.setLineDash([12, 10]); x.strokeStyle = '#b0b0b0'; x.lineWidth = 3; x.strokeRect(L.pad, fy0 + 14, L.W - L.pad * 2, fh - 28 - L.pad * .3);
  x.setLineDash([]); x.fillStyle = '#8a8a8a'; x.font = '600 ' + L.W / 26 + 'px Arial, sans-serif';
  x.fillText('Your names, date and decoration go here', L.W / 2, fy0 + fh * .42, L.W - L.pad * 2.5);
  x.font = L.W / 34 + 'px Arial, sans-serif';
  x.fillText('Canvas ' + L.W + ' × ' + L.H + ' px. Photos cover the grey boxes.', L.W / 2, fy0 + fh * .66, L.W - L.pad * 2.5);
  return c;
};

/* ---------- Animated GIF (needs media.js) ---------- */
PB.GIF_PAPER = { bg: '#fbf8f2', ink: '#3b2a20', accent: '#d6c8b4' };
PB.gifFrameCanvas = (o, shot) => {
  const L = PB.LAYOUTS[o.layout], pw = o.layout === 'grid' ? 480 : 540, ph = Math.round(pw * L.ch / L.cw);
  const pad = 22, foot = o.layout === 'grid' ? 118 : 96, W = pw + pad * 2, H = pad + ph + foot;
  const f0 = o.frame, F = f0.kind === 'art' ? Object.assign({ font: o.theme.titleFont }, PB.GIF_PAPER)
    : f0.decor === 'curtain' ? Object.assign({}, f0, { ink: f0.accent }) : f0.decor === 'payphone' ? Object.assign({}, f0, { bg: f0.accent }) : f0;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = F.bg; x.fillRect(0, 0, W, H);
  PB.drawCover(x, shot, pad, pad, pw, ph);
  if (o.tone) PB.develop(x, pad, pad, pw, ph, PB.TONES[o.tone]);
  const T = o.theme, script = PB.isScript(F.font), name = script ? T.title : T.title.toUpperCase(), hasDate = !!T.date.trim(), y0 = pad + ph;
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = F.ink;
  let fs = script ? foot * .42 : foot * .2;
  const font = () => { x.font = script ? fs + 'px "' + F.font + '", cursive' : '600 ' + fs + 'px "' + F.font + '", Georgia, serif'; };
  font();
  while (x.measureText(name).width > W - pad * 2 && fs > 10) { fs -= 2; font(); }
  if (name.trim()) x.fillText(name, W / 2, y0 + foot * (hasDate ? .42 : .5));
  if (hasDate) { x.font = 'italic 500 ' + foot * .16 + 'px "Cormorant Garamond", Georgia, serif'; x.globalAlpha = .75; x.fillText(T.date, W / 2, y0 + foot * .8, W - pad * 2); x.globalAlpha = 1; }
  return c;
};
/* o: {theme, frame, layout, shots, tone} -> Blob (image/gif) */
PB.makeGif = async o => {
  if (!window.PBMedia) return null;
  const cs = (o.shots || []).filter(Boolean).map(s => PB.gifFrameCanvas(o, s));
  if (!cs.length) return null;
  const W = cs[0].width, H = cs[0].height, frames = cs.map(c => c.getContext('2d').getImageData(0, 0, W, H).data);
  await PB.sleep(40);
  return new Blob([PBMedia.encodeGif(frames, W, H, 55)], { type: 'image/gif' });
};
PB.cleanPhone = v => { let d = String(v || '').replace(/\D/g, ''); if (d.length === 8 && /^[3689]/.test(d)) d = '65' + d; return d.length >= 8 && d.length <= 15 ? d : ''; };
PB.fmtPhone = d => d.length === 10 && d.startsWith('65') ? '+65 ' + d.slice(2, 6) + ' ' + d.slice(6) : '+' + d;
PB.cleanEmail = v => { v = String(v || '').trim(); return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? v : ''; };
PB.scriptId = () => { const m = String(PB.cfg().url || '').match(/\/macros\/(?:[^/]+\/)?s\/([^/?#]+)\/exec/); return m ? m[1] : ''; };
PB.guestLink = id => new URL('get.html', location.href).href + '?s=' + encodeURIComponent(PB.scriptId()) + '&g=' + encodeURIComponent(id);

/* ---------- Storage (IndexedDB with in-memory fallback) ---------- */
PB.db = (function () {
  let opening = null; const mem = { kv: new Map(), queue: new Map() };
  const open = () => opening || (opening = new Promise((res) => {
    try {
      const r = indexedDB.open('photo-booth', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('queue', { keyPath: 'id' }); };
      r.onsuccess = () => res(r.result); r.onerror = () => res(null);
    } catch (e) { res(null); }
  }));
  const tx = async (store, mode, fn, memFn) => {
    const d = await open();
    if (!d) return memFn(mem[store]);
    return new Promise((res, rej) => { const t = d.transaction(store, mode), rq = fn(t.objectStore(store)); t.oncomplete = () => res(rq && rq.result); t.onerror = () => rej(t.error); });
  };
  return {
    get: k => tx('kv', 'readonly', s => s.get(k), m => m.get(k)),
    set: (k, v) => tx('kv', 'readwrite', s => s.put(v, k), m => { m.set(k, v); }),
    qAdd: v => tx('queue', 'readwrite', s => s.put(v), m => { m.set(v.id, v); }),
    qAll: () => tx('queue', 'readonly', s => s.getAll(), m => [...m.values()]),
    qDel: id => tx('queue', 'readwrite', s => s.delete(id), m => { m.delete(id); })
  };
})();
const ls = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
PB.ls = ls;

/* ---------- Google Drive backend ---------- */
PB.cfg = () => ls.get('pb-backend', {}) || {};
PB.setCfg = c => ls.set('pb-backend', c);
PB.connected = () => !!PB.cfg().url;
PB.api = async (action, params, timeout) => {
  const c = PB.cfg();
  if (!c.url) throw new Error('not_connected');
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), timeout || 45000);
  try {
    const r = await fetch(c.url, { method: 'POST', body: JSON.stringify(Object.assign({}, params || {}, { action, key: c.key || '' })), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: ctl.signal });
    let j; try { j = await r.json(); } catch (e) { throw new Error('bad_reply'); }
    if (!j.ok) throw new Error(j.error || 'error');
    return j;
  } finally { clearTimeout(t); }
};
PB.errText = e => {
  const m = String((e && e.message) || e || '');
  if (m === 'bad_key') return "That passphrase doesn't match the KEY in your script.";
  if (m === 'not_connected') return 'Not connected to Google Drive yet.';
  if (m === 'bad_reply') return "Google sent back a page instead of data. Check the deployment is a Web app with access for Anyone.";
  if (/Failed to fetch|NetworkError|Load failed|abort|network/i.test(m)) return "Google didn't let the Studio in. In Apps Script go to Deploy \u203a Manage deployments \u203a edit (pencil), set Who has access to Anyone, Version to New version, then Deploy. Also check the internet connection.";
  return m;
};
PB.connect = async (url, key) => {
  url = String(url || '').trim();
  url = url.replace(/[?#].*$/, '').replace(/\/u\/\d+\//, '/');
  if (/googleusercontent\.com/.test(url)) throw new Error("That's the page Google opened, not the script link. In Apps Script go to Deploy \u203a Manage deployments and copy the Web app URL ending in /exec.");
  if (/\/dev$/.test(url)) throw new Error("That's a test link ending in /dev, which only works for you in the editor. Copy the Web app URL ending in /exec from Deploy \u203a Manage deployments.");
  if (!/^https:\/\/script\.google\.com\/(a\/macros\/[^/]+|macros)\/s\/[^/]+\/exec$/.test(url)) throw new Error('Paste the Web app URL from Deploy \u203a Manage deployments. It starts with https://script.google.com/macros/s/ and ends in /exec.');
  const prev = PB.cfg();
  PB.setCfg({ url, key: String(key || '').trim() });
  try { return await PB.api('ping', {}, 25000); } catch (e) { PB.setCfg(prev); throw e; }
};
PB.disconnect = () => PB.setCfg({});
PB.setupLink = page => new URL(page, location.href).href.split('#')[0] + '#setup=' + encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(PB.cfg())))));
PB.readSetupHash = () => {
  const m = location.hash.match(/^#setup=(.+)$/);
  if (!m) return false;
  try { const c = JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(m[1]))))); if (c && c.url) PB.setCfg({ url: c.url, key: c.key || '' }); } catch (e) {}
  history.replaceState(null, '', location.pathname + location.search);
  return true;
};

/* Themes: {active, themes:[...]} kept in Drive, cached on the device */
PB.loadThemes = async () => {
  let data = null, source = 'device', error = '';
  if (PB.connected()) {
    try { data = (await PB.api('getThemes', {}, 25000)).data; source = 'drive'; }
    catch (e) { error = PB.errText(e); source = 'cache'; }
  }
  if (!data) data = ls.get('pb-themes', null);
  if (!data || !Array.isArray(data.themes) || !data.themes.length) data = { active: 'default', themes: [PB.defaultTheme()] };
  data.themes = data.themes.map(PB.normalize);
  if (!data.themes.some(t => t.id === data.active)) data.active = data.themes[0].id;
  ls.set('pb-themes', data);
  return { data, source, error };
};
PB.saveThemes = async data => {
  ls.set('pb-themes', data);
  if (PB.connected()) await PB.api('saveThemes', { data }, 30000);
};

/* Artwork */
const artMem = new Map();
PB.saveAsset = async (dataUrl, name) => {
  const id = PB.connected() ? (await PB.api('uploadAsset', { name, mime: 'image/jpeg', data: dataUrl }, 120000)).id : 'local-' + PB.uid();
  await PB.db.set('asset:' + id, dataUrl).catch(() => {});
  return id;
};
PB.artImage = async id => {
  if (!id) return null;
  if (artMem.has(id)) return artMem.get(id);
  let d = await PB.db.get('asset:' + id).catch(() => null);
  if (!d && PB.connected() && !String(id).startsWith('local-')) {
    d = (await PB.api('getAsset', { id }, 90000)).data;
    PB.db.set('asset:' + id, d).catch(() => {});
  }
  if (!d) return null;
  const img = await PB.loadImage(d);
  artMem.set(id, img);
  return img;
};
PB.frameArt = (frame, layout) => frame && frame.kind === 'art' && frame.art ? PB.artImage(frame.art[layout]).catch(() => null) : Promise.resolve(null);

/* Upload queue: strips wait on the device until Drive confirms them */
PB.queue = { pending: 0, sent: 0, error: '' };
const qListeners = new Set();
let flushing = false, qTimer = 0;
const emit = () => qListeners.forEach(f => { try { f(PB.queue); } catch (e) {} });
PB.onQueue = fn => { qListeners.add(fn); fn(PB.queue); };
PB.refreshQueue = async () => { try { PB.queue.pending = (await PB.db.qAll()).length; } catch (e) {} emit(); };
PB.enqueue = async item => {
  item.id = item.id || PB.uid(); item.at = Date.now();
  await PB.db.qAdd(item);
  await PB.refreshQueue();
  PB.flush();
};
PB.flush = async () => {
  if (flushing || !PB.connected()) return;
  flushing = true;
  try {
    const items = (await PB.db.qAll()).sort((a, b) => a.at - b.at);
    for (const it of items) {
      try {
        const kind = it.kind || 'strip', who = { guestName: it.guestName || '', phone: it.phone || '', email: it.email || '' };
        if (kind === 'guest') await PB.api('uploadGuest', Object.assign({ event: it.event, name: it.name, gif: it.gif, strip: it.strip, title: it.title, date: it.date }, who), 120000);
        else if (kind === 'contact') await PB.api('setContact', Object.assign({ id: it.target }, who), 30000);
        else await PB.api('uploadStrip', { event: it.event, name: it.name, data: it.data, sub: it.sub || '' }, 120000);
        await PB.db.qDel(it.id);
        if (kind === 'strip' && !it.sub) PB.queue.sent++;
        PB.queue.error = '';
      } catch (e) {
        PB.queue.error = PB.errText(e);
        if (/Failed to fetch|NetworkError|Load failed|abort|network|bad_reply|bad_key|not_connected/i.test(String(e && e.message))) break;
      }
      await PB.refreshQueue();
    }
  } finally { flushing = false; PB.refreshQueue(); }
};
PB.startQueue = () => {
  if (qTimer) return;
  addEventListener('online', () => PB.flush());
  qTimer = setInterval(() => PB.flush(), 30000);
  PB.refreshQueue().then(() => PB.flush());
};

/* Saving a file for the person: share sheet on phones and tablets (Save Image / Print), download elsewhere */
PB.saveFile = async (blob, name) => {
  const file = new File([blob], name, { type: blob.type || 'image/jpeg' });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 8000);
  return 'downloaded';
};
})();
