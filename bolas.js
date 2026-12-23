// Los dibujos que se pueden elegir para la bola: seis fotos (solo con el enlace privado) y seis dibujos
export const CARAS = ['cara1', 'cara2', 'cara3', 'cara4', 'cara5', 'cara6'], DIBUJOS = ['ola', 'rayo', 'estrella', 'calavera', 'ojo', 'llama'], BOLAS = [...CARAS, ...DIBUJOS];
export const NOMBRES = { ola: 'Olas', rayo: 'Rayo', estrella: 'Estrella', calavera: 'Calavera', ojo: 'Ojo', llama: 'Llama', ...Object.fromEntries(CARAS.map((c, i) => [c, 'Foto ' + (i + 1)])) };
const fotos = {};
export const hayCaras = () => Object.keys(fotos).length > 0;
// Descifra las fotos con la clave del enlace
export async function abreCaras(clave) {
  const de = t => Uint8Array.from(atob(t), c => c.charCodeAt(0)), k = await crypto.subtle.importKey('raw', de(clave.replace(/-/g, '+').replace(/_/g, '/') + '='), 'AES-GCM', false, ['decrypt']), b = de((await import('./caras.js')).default);
  const o = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, k, b.slice(12))));
  for (const c of CARAS) if (o[c]) fotos[c] = await createImageBitmap(new Blob([de(o[c])], { type: 'image/jpeg' }));
}
const TAM = 320, disco = (g, c, x, y, r, r2 = r) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, r2, 0, 0, 7); g.fill(); }, poli = (g, c, ps) => { g.fillStyle = c; g.beginPath(); ps.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.fill(); };
const PINTA = {
  ola(g) { g.lineWidth = 26; g.strokeStyle = '#fff3de'; for (const y of [90, 160, 230]) { g.beginPath(); for (let x = -10; x <= 330; x += 6) g.lineTo(x, y + Math.sin(x / 26) * 20); g.stroke(); } },
  rayo(g) { const p = [[190, 22], [84, 178], [150, 178], [116, 300], [240, 126], [170, 126]]; poli(g, '#33203a', p.map(([x, y]) => [x + 9, y + 9])); poli(g, '#ffe14a', p); },
  estrella(g) { const p = k => Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5, q = (i % 2 ? 56 : 132) * k; return [160 + Math.sin(a) * q, 166 - Math.cos(a) * q]; }); poli(g, '#33203a', p(1.12)); poli(g, '#fff3de', p(1)); poli(g, '#ffc23d', p(.62)); },
  calavera(g) { disco(g, '#fff8ea', 160, 142, 108, 100); g.fillStyle = '#fff8ea'; g.fillRect(104, 210, 112, 66); disco(g, '#33203a', 118, 150, 31, 34); disco(g, '#33203a', 202, 150, 31, 34); poli(g, '#33203a', [[160, 182], [144, 212], [176, 212]]); g.fillStyle = '#33203a'; for (const x of [128, 156, 184]) g.fillRect(x, 238, 8, 40); disco(g, '#ff6b57', 118, 150, 9); disco(g, '#ff6b57', 202, 150, 9); },
  ojo(g) { disco(g, '#ffffff', 160, 160, 138); g.strokeStyle = '#e2574c'; g.lineWidth = 4; for (let i = 0; i < 12; i++) { const a = i * .5236; g.beginPath(); g.moveTo(160 + Math.cos(a) * 134, 160 + Math.sin(a) * 134); g.lineTo(160 + Math.cos(a + .12) * 96, 160 + Math.sin(a + .12) * 96); g.stroke(); } disco(g, '#1fa79a', 160, 160, 78); disco(g, '#0d6b62', 160, 160, 60); disco(g, '#16101c', 160, 160, 40); disco(g, '#ffffff', 136, 134, 16); },
  llama(g) { const l = (c, k, y) => { g.fillStyle = c; g.beginPath(); g.moveTo(160, 292 + y); g.bezierCurveTo(160 - 150 * k, 292 + y, 160 - 120 * k, 292 - 150 * k + y, 160 - 50 * k, 292 - 190 * k + y); g.bezierCurveTo(160 - 50 * k, 292 - 140 * k + y, 160 - 10 * k, 292 - 150 * k + y, 160 + 6 * k, 292 - 272 * k + y); g.bezierCurveTo(160 + 60 * k, 292 - 220 * k + y, 160 + 160 * k, 292 + y, 160, 292 + y); g.fill(); }; l('#33203a', 1.05, 6); l('#ff7a2a', .95, -4); l('#ffc531', .64, -10); l('#fff3c4', .34, -14); }
};
const valido = d => fotos[d] || PINTA[d] ? d : 'ola';
const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function cara(d) { const c = lienzo(TAM, TAM), g = c.getContext('2d'); d = valido(d); if (fotos[d]) g.drawImage(fotos[d], 0, 0, TAM, TAM); else PINTA[d](g); return c; }
// Envuelve la bola: el dibujo va delante y detrás, sin deformarse, y el resto es del color del jugador
export function piel(d, color) {
  const W = 1024, H = 512, c = lienzo(W, H), g = c.getContext('2d'), foto = !!fotos[valido(d)], o = cara(d).getContext('2d').getImageData(0, 0, TAM, TAM).data; g.fillStyle = color; g.fillRect(0, 0, W, H); const im = g.getImageData(0, 0, W, H), p = im.data, max = foto ? 1.2 : 1.05;
  for (let y = 0; y < H; y++) { const la = (.5 - (y + .5) / H) * Math.PI, sy = Math.sin(la), cy = Math.cos(la); for (let x = 0; x < W; x++) {
    const lo = (((x + .5) / W * 2) % 1 - .5) * Math.PI, dx = cy * Math.sin(lo), dz = cy * Math.cos(lo), a = Math.acos(Math.min(1, dz)), r = a / max, i = (y * W + x) * 4; if (r > 1.09) continue;
    if (r > 1) { if (foto) { p[i] = 255; p[i + 1] = 243; p[i + 2] = 222; } continue; } const l = Math.hypot(dx, sy) || 1, u = Math.min(TAM - 1, (.5 + dx / l * r * .5) * TAM | 0), v = Math.min(TAM - 1, (.5 - sy / l * r * .5) * TAM | 0), j = (v * TAM + u) * 4, k = o[j + 3] / 255; for (let q = 0; q < 3; q++) p[i + q] = p[i + q] * (1 - k) + o[j + q] * k;
  } } g.putImageData(im, 0, 0); return c;
}
// La bola en pequeño, para los botones y la lista
export function mini(d, color, t = 112) {
  const c = lienzo(t, t), g = c.getContext('2d'), r = t / 2; g.beginPath(); g.arc(r, r, r - 1, 0, 7); g.clip(); g.fillStyle = color; g.fillRect(0, 0, t, t); g.drawImage(cara(d), t * .06, t * .06, t * .88, t * .88); g.lineWidth = t * .13; g.strokeStyle = color; g.beginPath(); g.arc(r, r, r - 1, 0, 7); g.stroke(); return c;
}
