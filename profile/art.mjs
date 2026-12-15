import { readFile } from 'node:fs/promises';
import * as icons from 'simple-icons';
import subset from 'subset-font';

const font = await readFile(new URL(
  '../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-600-normal.woff',
  import.meta.url
));
const fonts = new Map();
const themes = {
  dark: {
    card: '#140A0B', border: '#2E1A1C', text: '#FBF3EC', sub: '#C49892', dim: '#A98F8B',
    red: '#FF5A5E', cells: ['#24100F','#5A0D12','#9A1218','#E1141A','#FF5A5E'],
    layers: ['#24100F','#3E1113','#5A0D12','#9A1218','#E1141A','#FF5A5E','#FFABA6'],
    lang: ['#FF5A5E','#F79B68','#F8D88D','#B399F8','#7ED3CC','#99817F']
  },
  light: {
    card: '#FBF3EC', border: '#EAD3CC', text: '#1E0B0C', sub: '#785652', dim: '#7A5E5A',
    red: '#B21319', cells: ['#F1E2DD','#F7C6BF','#F08A80','#E1141A','#9A0B10'],
    layers: ['#F1E2DD','#F7D7D1','#F7C6BF','#F08A80','#E1141A','#B21319','#80090D'],
    lang: ['#D91B27','#C75D26','#AB7908','#7555BD','#167F7A','#87706F']
  }
};

const glyphs = {
  A: '01110 10001 10001 11111 10001 10001 10001',
  B: '11110 10001 10001 11110 10001 10001 11110',
  C: '01111 10000 10000 10000 10000 10000 01111',
  D: '11110 10001 10001 10001 10001 10001 11110',
  E: '11111 10000 10000 11110 10000 10000 11111',
  F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01111 10000 10000 10111 10001 10001 01111',
  H: '10001 10001 10001 11111 10001 10001 10001',
  I: '11111 00100 00100 00100 00100 00100 11111',
  J: '00111 00010 00010 00010 00010 10010 01100',
  K: '10001 10010 10100 11000 10100 10010 10001',
  L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001',
  N: '10001 11001 11001 10101 10011 10011 10001',
  O: '01110 10001 10001 10001 10001 10001 01110',
  P: '11110 10001 10001 11110 10000 10000 10000',
  Q: '01110 10001 10001 10001 10101 10010 01101',
  R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110',
  T: '11111 00100 00100 00100 00100 00100 00100',
  U: '10001 10001 10001 10001 10001 10001 01110',
  V: '10001 10001 10001 10001 10001 01010 00100',
  W: '10001 10001 10001 10101 10101 11011 10001',
  X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100',
  Z: '11111 00001 00010 00100 01000 10000 11111'
};
export function pixel(name, x, y) {
  if (x < 0 || y < 0 || y > 6 || x % 6 === 5) return false;
  const letter = name.toUpperCase()[Math.floor(x / 6)];
  return glyphs[letter]?.[6 * y + x % 6] === '1';
}

export const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export function drawing(mode) {
  const c = themes[mode];
  const animation = (name, delay) => name
    ? ` class="${name}" style="animation-delay:${Math.round(delay)}ms"` : '';
  const text = (x, y, size, value, color = c.text, anchor = 'start') =>
    `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" fill="${color}">${esc(value)}</text>`;
  const box = (x, y, w, h, color, r = 5, effect = '', delay = 0) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}"${animation(effect, delay)}/>`;
  const dot = (x, y, size, color, effect, delay) =>
    box(x, y, size, size, color, Math.min(4, size / 5), effect, delay);
  const group = (body, style, delay) => `<g${animation(style, delay)}>${body}</g>`;
  const logo = (key, x, y, size, fill = c.text) => {
    const fallback = {
      Linkedin: 'M4 9v11M4 4v.4M10 20V9m0 4c2-6 10-6 10 0v7',
      Webrtc: 'M2 6h13v12H2zM15 10l7-4v12l-7-4'
    };
    const icon = icons['si' + key];
    const path = icon ? `fill="${fill}" d="${icon.path}"` :
      `fill="none" stroke="${fill}" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round" d="${fallback[key] || 'M8 6l-6 6 6 6M16 6l6 6-6 6'}"`;
    return `<path transform="translate(${x} ${y}) scale(${size/24})" ${path}/>`;
  };
  function title(label, right = '', width = 1280) {
    return [0, 1, 2, 3].map(i => dot(38 + i % 2 * 15, 34 + Math.floor(i / 2) * 15,
      12, c.cells[[4, 2, 3, 4][i]], 'pop', i * 75)).join('') +
      text(82, 58, 30, label) + text(width - 39, 56, 21, right, c.sub, 'end');
  }

  async function frame(width, height, label, body) {
    const letters = Array.from(new Set([...body.matchAll(/<text [^>]*>(.*?)<\/text>/g)]
      .map(m => m[1].replace(/<[^>]+>/g, '')).join('').replaceAll('&amp;', '&').replaceAll('&gt;', '>').replaceAll('&lt;', '<')))
      .sort().join('');
    if (!fonts.has(letters)) fonts.set(letters, await subset(font, letters, { targetFormat: 'woff' }));
    const b64 = fonts.get(letters).toString('base64');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">
<title>${esc(label)}</title>
<style>
@font-face{font-family:JB;src:url(data:font/woff;base64,${b64}) format('woff');font-weight:600}
text{font-family:JB,'JetBrains Mono','DejaVu Sans Mono',monospace;font-weight:600}
@media (prefers-reduced-motion:no-preference){
.pop,.flip,.fall,.type,.beam,.light,.branch{transform-box:fill-box;transform-origin:center;animation:pop 12s ease-out infinite both}
.flip{animation-name:flip}.fall{animation-name:fall}.type{animation-name:type}
.branch{animation-name:branch;transform-origin:top}.beam{animation-name:beam}.light{animation-name:light}
@keyframes pop{0%,90%,100%{opacity:0;transform:scale(.15)}3%{opacity:1;transform:scale(1.08)}5%,86%{opacity:1;transform:scale(1)}}
@keyframes flip{0%,90%,100%{opacity:0;transform:scaleX(0)}5%,86%{opacity:1;transform:scaleX(1)}}
@keyframes fall{0%,90%,100%{opacity:0;transform:translateY(-18px)}4%,86%{opacity:1;transform:translateY(0)}}
@keyframes type{0%,90%,100%{opacity:0;transform:translateX(-9px)}4%,86%{opacity:1;transform:translateX(0)}}
@keyframes branch{0%,91%,100%{transform:scaleY(0)}12%,85%{transform:scaleY(1)}}
@keyframes beam{0%,9%,89%,100%{opacity:0}14%,85%{opacity:1}18%{fill:${c.text}}23%{fill:${c.cells[4]}}}
@keyframes light{0%,90%,100%{opacity:0}5%,85%{opacity:1}8%{fill:${c.text}}}
}
</style>
<rect x="1" y="1" width="${width-2}" height="${height-2}" rx="26" fill="${c.card}" stroke="${c.border}" stroke-width="2"/>
${body}
</svg>\n`;
  }
  return { c, text, dot, box, group, logo, title, frame };
}
