// Los fondos de la bolera. Todo se dibuja aquí con formas propias: ni fotos, ni logotipos, ni dibujos de otros juegos.
// partida.js solo usa la lista de nombres; el resto se ejecuta al enseñar cada fondo.
export const FONDOS = ['verbena', 'tailandia', 'auckland', 'desierto', 'dunas', 'zapateria', 'maquinas', 'bloques'];
const az = (a, b) => a + Math.random() * (b - a), uno = l => l[Math.random() * l.length | 0], TAU = Math.PI * 2;

// ---------- Ayudas para pintar ----------
function cieloDe(g, w, h, tonos) { const q = g.createLinearGradient(0, 0, 0, h); for (const [k, c] of tonos) q.addColorStop(k, c); g.fillStyle = q; g.fillRect(0, 0, w, h); }
const caja = (g, c, x, y, a, b) => { g.fillStyle = c; g.fillRect(x, y, a, b); };
const disco = (g, c, x, y, r) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const poli = (g, c, ps) => { g.fillStyle = c; g.beginPath(); ps.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
const nube = (g, c, x, y, s) => { for (const [a, b, r] of [[-1.5, .1, .6], [-.7, -.25, .85], [.3, -.4, 1], [1.2, 0, .7], [0, .2, .8]]) disco(g, c, x + a * s, y + b * s, r * s); };
const letra = (g, t, c, x, y, tam, tipo = '"Lilita One","Arial Black",sans-serif') => { g.font = `${tam}px ${tipo}`; g.textAlign = 'center'; g.fillStyle = c; g.fillText(t, x, y); };
const granos = (g, w, h, n, cs, a = 2) => { for (let i = 0; i < n; i++) caja(g, uno(cs), Math.random() * w, Math.random() * h, a, a); };
// Un zapato de perfil mirando a la derecha; s = largo
function zapato(g, x, y, s, c, suela = '#fff') {
  g.fillStyle = c; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - s * .42); g.quadraticCurveTo(x + s * .06, y - s * .5, x + s * .16, y - s * .44); g.lineTo(x + s * .36, y - s * .42); g.quadraticCurveTo(x + s * .5, y - s * .24, x + s * .82, y - s * .2); g.quadraticCurveTo(x + s, y - s * .16, x + s, y); g.fill();
  caja(g, suela, x - s * .02, y - s * .02, s * 1.04, s * .1); g.strokeStyle = suela; g.lineWidth = s * .035; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x + s * (.4 + i * .1), y - s * (.38 - i * .06)); g.lineTo(x + s * (.36 + i * .1), y - s * (.24 - i * .04)); g.stroke(); }
}
function engranaje(g, x, y, r, n, c) { g.strokeStyle = c; g.beginPath(); for (let i = 0; i < n * 4; i++) { const a = i / (n * 4) * TAU, k = i % 4 < 2 ? r : r * .82; g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } g.closePath(); g.stroke(); g.beginPath(); g.arc(x, y, r * .3, 0, TAU); g.stroke(); }

// ---------- Ayudas para construir ----------
// k: { T, g (grupo), pon, mate, tela, luces, L }
const CAJA = T => new T.BoxGeometry(1, 1, 1);
// Muchas copias de una misma forma en un solo dibujo. l: [x, y, z, ancho, alto, fondo, color, giroY, giroX, giroZ]
function muchas(k, geo, mat, l) {
  const { T } = k, m = new T.InstancedMesh(geo, mat, l.length), o = new T.Object3D(), c = new T.Color(); o.rotation.order = 'YXZ';
  l.forEach(([x, y, z, a, b, d, col = '#fff', ry = 0, rx = 0, rz = 0], i) => { o.position.set(x, y, z); o.scale.set(a, b, d); o.rotation.set(rx, ry, rz); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(col)); });
  m.frustumCulled = false; k.g.add(m); return m;
}
const cajas = (k, l, mat) => muchas(k, CAJA(k.T), mat || k.mate('#fff'), l);
// Hoja larga y curvada de palmera o helecho
function hoja(T) {
  const p = [], n = []; const f = (t, s) => [s * .13 * Math.sin(Math.PI * Math.min(1, t * .9 + .1)), .28 * Math.sin(t * 2) - t * t * .75 - Math.abs(s) * .04, t];
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const a = f(i / 7, 0), b = f(i / 7, s), c = f((i + 1) / 7, 0), d = f((i + 1) / 7, s); p.push(...a, ...b, ...c, ...b, ...d, ...c); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(p.length / 3 * 2, 2)); g.computeVertexNormals(); return g;
}
function palmeras(k, l, verde = ['#3f8f4a', '#57a84f', '#2f7a46'], tronco = '#8a6444', hojas = 10) {
  const t = [], hs = []; for (const [x, z, h, inc = 0, tam = 1.3] of l) {
    for (let i = 0; i < 8; i++) { const u = i / 8; t.push([x + inc * u * u, h * (u + .0625), z, .17 - u * .06, h / 7.6, .17 - u * .06, i % 2 ? tronco : '#a07a55', i, 0, -inc * u * .5]); }
    for (let i = 0; i < hojas; i++) hs.push([x + inc, h, z, tam, tam, tam * az(.85, 1.1), uno(verde), i / hojas * TAU + az(-.2, .2), i % 2 ? -.25 : .12]);
  }
  muchas(k, new k.T.CylinderGeometry(.5, .62, 1, 8), k.mate('#fff'), t); muchas(k, hoja(k.T), k.mate('#fff', { side: k.T.DoubleSide }), hs);
}
function guirnalda(k, colores, geo, y0 = 1.95, x = 1.5) {
  const { T } = k; for (const s of [-1, 1]) { const hilo = []; for (let i = 0; i <= 32; i++) { const z = 1 - i * .4, u = i % 8 / 8, y = y0 - Math.sin(u * Math.PI) * .32; hilo.push(new T.Vector3(s * x, y, z)); if (i % 8 === 0) k.pon(new T.CylinderGeometry(.022, .03, y0, 8), k.mate('#4b3226'), s * x, y0 / 2, z, k.g); else if (i % 2) k.luces.push(k.pon(geo, new T.MeshBasicMaterial({ color: colores[i % colores.length], fog: false }), s * x, y - .11, z, k.g)); } k.g.add(new T.Line(new T.BufferGeometry().setFromPoints(hilo), new T.LineBasicMaterial({ color: '#4b3226' }))); }
}
function plano(k, a, b, x, y, z, tex, ry = 0, rx = 0, luz) { const { T } = k, m = k.pon(new T.PlaneGeometry(a, b), luz ? new T.MeshBasicMaterial({ map: tex, fog: false }) : k.mate('#fff', { map: tex }), x, y, z, k.g); m.rotation.set(rx, ry, 0, 'YXZ'); return m; }
// Nave o tienda cerrada: paredes a los lados y techo con luces. FP = dónde está la pared del fondo
const FP = -15.5, AN = 3.2, AL = 5.2;
function interior(k, pared, rep, techo, lampara) {
  const { T } = k, largo = 21, zc = FP + largo / 2; for (const s of [-1, 1]) { const t = k.tela(512, 512, pared); t.wrapS = T.RepeatWrapping; t.repeat.set(rep, 1); plano(k, largo, AL, s * AN, AL / 2, zc, t, -s * Math.PI / 2); }
  const c = k.pon(new T.PlaneGeometry(AN * 2, largo), new T.MeshBasicMaterial({ color: techo, fog: false }), 0, AL, zc, k.g); c.rotation.x = Math.PI / 2;
  const luz = new T.MeshBasicMaterial({ color: lampara, fog: false }); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) k.pon(CAJA(T), luz, s * 1.5, AL - .04, 3.6 - i * 2.9, k.g).scale.set(.34, .05, 1.7);
}

// ---------- Los fondos ----------
// lado: suelo a los lados de la pista. pared: true si es un sitio cerrado
export const DATOS = {
  verbena: {
    nombre: 'Verbena', bruma: '#b0506a', luz: ['#ffe9d6', '#7a4a6a', 2.1], sol: ['#fff0d0', 2.2], canal: '#46264b', borde: '#1fa79a', mampara: '#ff7d63', foso: '#2b1430', lona: ['#ff6b57', '#fff3de'], lado: '#7d3c5a',
    cielo(g, w, h) {
      cieloDe(g, w, h, [[0, '#4a2a66'], [.36, '#c4527a'], [.64, '#ff9a6b'], [.8, '#ffd08a']]);
      g.fillStyle = '#fff3deb0'; for (let i = 0; i < 70; i++) g.fillRect(Math.random() * w, Math.random() * h * .32, 2.5, 2.5);
      disco(g, '#fff0cf', w * .63, h * .44, 46);
      g.fillStyle = '#a04870'; g.beginPath(); g.moveTo(0, h * .72); g.bezierCurveTo(w * .25, h * .5, w * .4, h * .74, w * .6, h * .63); g.bezierCurveTo(w * .8, h * .54, w * .9, h * .7, w, h * .6); g.lineTo(w, h); g.lineTo(0, h); g.fill();
      let x = 0; while (x < w) { const a = 34 + Math.random() * 40, y = h * (.66 + Math.random() * .06); caja(g, '#5a2a55', x, y, a, h); poli(g, '#5a2a55', [[x - 5, y], [x + a / 2, y - 24], [x + a + 5, y]]); for (let j = 0; j < 3; j++) if (Math.random() < .6) caja(g, '#ffd98a', x + 8 + (j % 2) * 16, y + 12 + j * 16, 7, 9); x += a; }
      caja(g, '#5a2a55', w * .4, h * .53, 46, h * .3); poli(g, '#5a2a55', [[w * .4 - 6, h * .53], [w * .4 + 23, h * .46], [w * .4 + 52, h * .53]]); disco(g, '#ffd98a', w * .4 + 23, h * .57, 11);
    },
    monta(k) { const bom = new k.T.SphereGeometry(.055, 10, 8); guirnalda(k, ['#ffe7a3', '#ff9b80', '#8fe8d4'], bom, 1.65); }
  },

  tailandia: {
    nombre: 'Tailandia', bruma: '#f3c48e', luz: ['#fff1dc', '#5d8f86', 2.2], sol: ['#ffe2b0', 2.4], canal: '#7a2f2a', borde: '#e8b23c', mampara: '#c9382f', foso: '#3d2320', lona: ['#d8352c', '#f6c445'],
    lado: { rep: [3, 8], pinta(g, w, h) { caja(g, '#e8cf9c', 0, 0, w, h); granos(g, w, h, 900, ['#d9bb82', '#f4e2b8', '#cfae76'], 3); } },
    cielo(g, w, h) {
      cieloDe(g, w, h, [[0, '#2b6fa8'], [.3, '#6fbdd0'], [.52, '#ffe3ae'], [.66, '#ffb36f'], [1, '#ffb36f']]);
      disco(g, '#fff3cf55', w * .42, h * .55, 90); disco(g, '#fff6d8', w * .42, h * .55, 46); for (const [x, y, s] of [[.2, .3, 26], [.6, .24, 34], [.8, .36, 24]]) nube(g, '#ffffffb8', w * x, h * y, s);
      caja(g, '#2f9ea3', 0, h * .655, w, h); for (let i = 0; i < 240; i++) { const y = h * az(.657, .74); caja(g, uno(['#7fd3cd', '#ffe0a0', '#54b7b6']), Math.random() * w, y, az(8, 46), 2.5); }
      // Peñones que salen del mar
      for (const [x, a, al, c, l] of [[.12, 120, .16, '#5d9d93', '#77b3a4'], [.31, 74, .2, '#4b8d80', '#69a992'], [.57, 92, .27, '#33795f', '#55986f'], [.7, 64, .17, '#3f8570', '#5f9f7e'], [.9, 130, .22, '#4b8d80', '#69a992']]) {
        const X = w * x, B = h * .662, H = h * al; const f = (c, d, e) => { g.fillStyle = c; g.beginPath(); g.moveTo(X - a * .46 + d, B); g.bezierCurveTo(X - a * .62 + d, B - H * .5, X - a * .5 + d, B - H * .95, X - a * .1 + d, B - H); g.bezierCurveTo(X + a * .3 - e, B - H * 1.04, X + a * .5 - e, B - H * .75, X + a * .44 - e, B - H * .45); g.bezierCurveTo(X + a * .6 - e, B - H * .3, X + a * .5 - e, B, X + a * .46 - e, B); g.fill(); };
        f(c, 0, 0); f(l, a * .06, a * .42); for (let i = 0; i < 9; i++) { g.strokeStyle = '#e9e2c855'; g.lineWidth = 4; const u = X + az(-.3, .35) * a, v = B - H * az(.15, .7); g.beginPath(); g.moveTo(u, v); g.lineTo(u + 3, v + H * .16); g.stroke(); } for (let i = 0; i < 12; i++) disco(g, uno(['#2c6b48', '#4c9358', '#3b7f50']), X + az(-.38, .3) * a, B - H * az(.72, .98), az(6, 13)); caja(g, '#1f6f74aa', X - a * .5, B, a, 7);
      }
      // Barca de cola larga
      const X = w * .4, Y = h * .69; g.fillStyle = '#5c3420'; g.beginPath(); g.moveTo(X - 70, Y - 12); g.quadraticCurveTo(X, Y + 26, X + 62, Y - 8); g.quadraticCurveTo(X + 82, Y - 26, X + 90, Y - 56); g.quadraticCurveTo(X + 72, Y - 24, X + 46, Y - 12); g.closePath(); g.fill(); caja(g, '#d8a24a', X - 44, Y - 42, 74, 6); for (const d of [-40, 24]) caja(g, '#5c3420', X + d, Y - 40, 4, 30); ['#e0342c', '#ffd23f', '#2f8fe0'].forEach((c, i) => caja(g, c, X + 80 - i * 3, Y - 44 + i * 7, 11, 7));
    },
    monta(k) {
      const { T } = k; palmeras(k, [[-2.1, -2.4, 2.9, .5], [2.3, -6.2, 3.3, -.6], [-2.9, -7, 3.8, .7], [3.1, -10.4, 4, -.5], [-1.9, -11.6, 3, .3]]);
      const farol = new T.LatheGeometry([[0, -.1], [.05, -.1], [.1, -.04], [.105, .03], [.05, .1], [0, .1]].map(p => new T.Vector2(...p)), 10); guirnalda(k, ['#ff5340', '#ffc93f', '#ff7a35'], farol, 1.85);
      // Templo dorado
      const oro = new T.MeshPhongMaterial({ color: '#f0b429', specular: '#fff0b0', shininess: 60, emissive: '#6b3f00' }), aguja = new T.LatheGeometry([[1, 0], [1, .18], [.86, .2], [.86, .42], [.74, .44], [.74, .62], [.66, .66], [.7, .8], [.62, 1.15], [.4, 1.5], [.24, 1.66], [.27, 1.74], [.2, 1.8], [.22, 1.9], [.15, 1.97], [.16, 2.07], [.1, 2.16], [.1, 2.26], [.05, 2.5], [.015, 3.1], [0, 3.15]].map(p => new T.Vector2(...p)), 20);
      for (const [x, z, s] of [[-2.5, -9.6, 1], [2.45, -12.6, 1.3], [1.95, -8.6, .5], [-1.75, -8.4, .42]]) { const m = k.pon(aguja, oro, x, .02, z, k.g); m.scale.setScalar(s); }
      cajas(k, [[-2.5, .06, -9.6, 2.3, .12, 2.3, '#fff3df'], [2.45, .08, -12.6, 2.9, .16, 2.9, '#fff3df']]);
      // Tuk-tuk
      const v = new T.Group(); v.position.set(2.05, 0, -3.7); v.rotation.y = -.75; k.g.add(v); const k2 = { ...k, g: v };
      cajas(k2, [[0, .34, .1, .72, .3, 1, '#2467c9'], [0, .3, .8, .42, .34, .46, '#2467c9'], [0, .5, .1, .74, .05, 1.02, '#ffcf3d'], [0, .62, -.25, .62, .3, .1, '#c9382f'], [0, .5, -.05, .62, .1, .36, '#c9382f'], [0, 1.19, .2, .86, .07, 1.42, '#ffcf3d'], [0, 1.24, .2, .7, .06, 1.2, '#d8352c'], [-.34, .84, -.36, .04, .7, .04, '#e9eef2'], [.34, .84, -.36, .04, .7, .04, '#e9eef2'], [-.3, .84, .74, .04, .7, .04, '#e9eef2'], [.3, .84, .74, .04, .7, .04, '#e9eef2'], [0, .8, .84, .56, .34, .02, '#bfe6ee']]);
      const r = new T.CylinderGeometry(.17, .17, .1, 14); muchas(k2, r, k.mate('#fff'), [[-.34, .17, -.24, 1, 1, 1, '#22252b', 0, 0, Math.PI / 2], [.34, .17, -.24, 1, 1, 1, '#22252b', 0, 0, Math.PI / 2], [0, .17, .92, 1, 1, 1, '#22252b', 0, 0, Math.PI / 2]]); k.pon(new T.SphereGeometry(.07, 10, 8), new T.MeshBasicMaterial({ color: '#fff3c4' }), 0, .4, 1.04, v);
      // Farolillos de papel que suben al cielo
      const papel = [], geo = new T.CylinderGeometry(.16, .11, .34, 10); for (let i = 0; i < 16; i++) { const m = k.pon(geo, new T.MeshBasicMaterial({ color: uno(['#ffb347', '#ff9a3c', '#ffd27a']), fog: false }), az(-5, 5), az(2, 8), az(-19, -8), k.g); papel.push([m, az(.12, .3), az(0, 6)]); }
      return t => papel.forEach(([m, v, f]) => { m.position.y = 1.6 + (t * v + f * 1.3) % 8; m.rotation.z = Math.sin(t + f) * .12; });
    }
  },

  auckland: {
    nombre: 'Auckland', bruma: '#bfe0ee', luz: ['#eaf6ff', '#6d9a5a', 2.3], sol: ['#fffbe8', 2.3], canal: '#24506b', borde: '#f4f7f8', mampara: '#0f6f8c', foso: '#173244', lona: ['#0f6f8c', '#f7fbfc'],
    lado: { rep: [3, 8], pinta(g, w, h) { caja(g, '#6fae4c', 0, 0, w, h); granos(g, w, h, 1300, ['#5f9e41', '#83c05c', '#578f3b', '#98cf6e'], 4); granos(g, w, h, 26, ['#ffffff', '#ffe36b'], 6); } },
    cielo(g, w, h) {
      cieloDe(g, w, h, [[0, '#2f86cf'], [.45, '#8fd0f0'], [.66, '#e2f4fa'], [1, '#e2f4fa']]); for (const [x, y, s] of [[.16, .2, 36], [.44, .13, 26], [.72, .3, 34], [.93, .16, 38], [.32, .4, 20]]) nube(g, '#ffffffe6', w * x, h * y, s);
      // Isla volcánica al fondo: ladera suave y simétrica
      g.fillStyle = '#6f9fb0'; g.beginPath(); g.moveTo(w * .42, h * .66); g.bezierCurveTo(w * .56, h * .645, w * .63, h * .6, w * .675, h * .585); g.lineTo(w * .69, h * .59); g.lineTo(w * .705, h * .582); g.lineTo(w * .72, h * .589); g.lineTo(w * .735, h * .584); g.bezierCurveTo(w * .78, h * .6, w * .85, h * .645, w, h * .66); g.fill();
      caja(g, '#2a86a8', 0, h * .655, w, h); for (let i = 0; i < 260; i++) caja(g, uno(['#5fb3cc', '#8fd3e2', '#3d9cbb']), Math.random() * w, h * az(.657, .74), az(8, 40), 2.5);
      // Ciudad con su torre
      const base = h * .672; let x = w * .1; while (x < w * .57) { const a = az(20, 40), al = az(.03, .1) + .07 * Math.max(0, 1 - Math.abs(x / w - .4) * 5), y = base - h * al, c = uno(['#7fa6b8', '#5f8ba1', '#9dbccb', '#4a7890', '#c3d6de']); caja(g, c, x, y, a, h * al); caja(g, '#ffffff40', x, y, a * .28, h * al); for (let j = y + 7; j < base - 5; j += 9) for (let i = 5; i < a - 5; i += 8) caja(g, Math.random() < .3 ? '#fff2b8' : '#24485c80', x + i, j, 4, 5); x += a + az(0, 5); }
      const X = w * .4, cima = h * .33; poli(g, '#dfe7ea', [[X - 9, base], [X - 5, h * .45], [X + 5, h * .45], [X + 9, base]]); poli(g, '#a9bcc5', [[X + 2, base], [X + 2, h * .45], [X + 5, h * .45], [X + 9, base]]); poli(g, '#c9d5da', [[X - 9, h * .455], [X - 21, h * .437], [X - 21, h * .427], [X + 21, h * .427], [X + 21, h * .437], [X + 9, h * .455]]); caja(g, '#2c5468', X - 21, h * .428, 42, 7); caja(g, '#eef3f5', X - 15, h * .415, 30, h * .013); caja(g, '#2c5468', X - 11, h * .408, 22, 6); poli(g, '#e9eff1', [[X - 5, h * .41], [X - 1.5, cima], [X + 1.5, cima], [X + 5, h * .41]]); disco(g, '#ff4d4d', X, cima, 4);
      for (const [x, y, s] of [[.52, .69, 1.5], [.63, .683, 1], [.7, .7, 1.8], [.25, .693, 1.4], [.83, .69, 1.3]]) { const u = w * x, v = h * y; poli(g, '#ffffff', [[u, v - 40 * s], [u, v - 3], [u + 20 * s, v - 3]]); poli(g, '#e8564a', [[u - 2, v - 34 * s], [u - 2, v - 3], [u - 13 * s, v - 3]]); poli(g, '#24485c', [[u - 16 * s, v - 2], [u + 22 * s, v - 2], [u + 14 * s, v + 5 * s], [u - 11 * s, v + 5 * s]]); }
    },
    monta(k) {
      const { T } = k, bola = new T.IcosahedronGeometry(1, 1), copa = [], tronco = [];
      // Árboles de flor roja, como los pohutukawa de la costa
      for (const [x, z, s] of [[-2.3, -5, 1], [2.6, -8.4, 1.2], [-2.9, -11.4, 1.3], [2.2, -13, 1]]) { for (const d of [-.25, 0, .28]) tronco.push([x + d * .7 * s, .55 * s, z, .1 * s, 1.2 * s, .1 * s, '#6b4a38', 0, 0, -d * 1.2]); for (let i = 0; i < 24; i++) { const a = az(0, TAU), r = Math.sqrt(Math.random()) * 1.05 * s, y = 1.25 * s + (1 - r / (1.05 * s)) * .6 * s + az(-.12, .12); copa.push([x + Math.cos(a) * r, y, z + Math.sin(a) * r, az(.24, .4) * s, az(.2, .3) * s, az(.24, .4) * s, uno(['#2f6b3c', '#3b7d45', '#d1232f', '#e23a3a', '#b81d2c']), a]); } }
      muchas(k, new T.CylinderGeometry(.6, 1, 1, 7), k.mate('#fff'), tronco); muchas(k, bola, k.mate('#fff', { flatShading: true }), copa);
      palmeras(k, [[2.05, -4.2, 1.5, .1, 1], [-1.9, -8.6, 1.9, -.1, 1.15], [3.2, -11, 2.1, 0, 1.2]], ['#4a9a4d', '#7dbb74', '#c4dccb'], '#4c3a30', 14);
      // Ovejas
      const lana = [], resto = [], ovejas = [[1.75, -2.6, .5], [-1.8, -3, -2.2], [2.9, -5.9, -.7], [-2.8, -8, 2.7], [1.7, -10.2, 1.9]];
      for (const [x, z, r] of ovejas) { const c = Math.cos(r), s = Math.sin(r), en = (a, y, b, ...m) => [x + a * c + b * s, y, z - a * s + b * c, ...m, r]; for (const [a, y, b, t] of [[0, .36, -.14, .2], [0, .37, .1, .21], [-.09, .35, 0, .17], [.09, .35, 0, .17], [0, .45, 0, .17], [0, .52, .24, .08]]) lana.push(en(a, y, b, t, t * .92, t, '#fbf7ea')); resto.push(en(0, .44, .36, .13, .16, .2, '#3a3233'), en(-.1, .47, .32, .1, .04, .06, '#3a3233'), en(.1, .47, .32, .1, .04, .06, '#3a3233')); for (const a of [-.09, .09]) for (const b of [-.17, .15]) resto.push(en(a, .11, b, .05, .24, .05, '#3a3233')); }
      muchas(k, bola, k.mate('#fff'), lana); cajas(k, resto);
      const v = []; for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) v.push([s * 1.32, .24, .6 - i * 1.5, .06, .5, .06, '#f7f4ea']); for (const y of [.2, .38]) v.push([s * 1.32, y, -5.4, .03, .06, 12.1, '#f7f4ea']); } cajas(k, v);
      const gav = [], ala = new T.BufferGeometry(); ala.setAttribute('position', new T.Float32BufferAttribute([0, 0, -.06, .42, .1, 0, 0, 0, .07, 0, 0, -.06, 0, 0, .07, -.42, .1, 0], 3)); ala.setAttribute('uv', new T.Float32BufferAttribute(12, 2)); ala.computeVertexNormals(); for (let i = 0; i < 6; i++) gav.push([k.pon(ala, new T.MeshBasicMaterial({ color: '#ffffff', side: T.DoubleSide, fog: false }), 0, 3, -9, k.g), az(2, 5), az(0, 6), az(2.8, 5)]);
      return t => gav.forEach(([m, r, f, y]) => { const a = t * .35 + f; m.position.set(Math.cos(a) * r, y + Math.sin(t * .8 + f) * .3, -11 + Math.sin(a) * r); m.rotation.y = -a; m.scale.y = 1 + Math.sin(t * 7 + f) * 1.4; });
    }
  },

  desierto: {
    nombre: 'Asalto en el desierto', bruma: '#e6cfa0', luz: ['#fff3d8', '#a8814f', 2.2], sol: ['#fff0c8', 2.6], canal: '#6b5638', borde: '#8f7447', mampara: '#4f6b57', foso: '#3a2c1c', lona: ['#4f6b57', '#e9d6a8'],
    lado: { rep: [3, 8], pinta(g, w, h) { caja(g, '#d9b97f', 0, 0, w, h); granos(g, w, h, 1000, ['#cba96d', '#e6cb96', '#bf9c60'], 3); g.strokeStyle = '#b8935655'; g.lineWidth = 3; for (let i = 0; i <= 2; i++) { g.strokeRect(i * w / 2, 0, w / 2, h / 2); g.strokeRect(i * w / 2 - w / 4, h / 2, w / 2, h / 2); } } },
    cielo(g, w, h) {
      cieloDe(g, w, h, [[0, '#4f9fd6'], [.4, '#a9d6ea'], [.66, '#f7e6bd'], [1, '#f7e6bd']]); for (const [x, y, s] of [[.25, .27, 20], [.66, .18, 24]]) nube(g, '#ffffff99', w * x, h * y, s);
      g.fillStyle = '#dcb882'; g.beginPath(); g.moveTo(0, h * .6); g.bezierCurveTo(w * .3, h * .54, w * .5, h * .64, w * .7, h * .58); g.bezierCurveTo(w * .85, h * .54, w * .95, h * .6, w, h * .58); g.lineTo(w, h); g.lineTo(0, h); g.fill();
      for (const [x, a, al, c] of [[.0, .16, .17, '#c99f63'], [.14, .12, .13, '#d8b27a'], [.26, .13, .2, '#cfa86d'], [.37, .1, .12, '#dcb984'], [.56, .11, .14, '#d3ad74'], [.66, .13, .21, '#c99f63'], [.78, .1, .13, '#dcb984'], [.87, .14, .18, '#cfa86d']]) { const X = w * x, Y = h * (.71 - al), A = w * a; caja(g, c, X, Y, A, h * al + 60); caja(g, '#00000018', X + A * .78, Y, A * .22, h * al + 60); caja(g, '#f0d9a8', X - 3, Y - 7, A + 6, 9); for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const u = X + A * (.2 + i * .34), v = Y + 24 + j * 46; if (v > h * .67) continue; caja(g, '#5c4327', u, v, 17, 25); disco(g, '#5c4327', u + 8.5, v, 8.5); } }
      for (const [x, y, r] of [[.325, .512, 40], [.725, .502, 44]]) { g.fillStyle = '#5a8f8a'; g.beginPath(); g.arc(w * x, h * y, r, Math.PI, 0); g.fill(); g.fillStyle = '#ffffff30'; g.beginPath(); g.arc(w * x - 8, h * y, r * .6, Math.PI, 0); g.fill(); caja(g, '#e9c46a', w * x - 2, h * y - r - 18, 4, 20); }
      caja(g, '#e2c08a', w * .455, h * .4, 34, h * .32); caja(g, '#c79d62', w * .455 + 24, h * .4, 10, h * .32); caja(g, '#f0d9a8', w * .455 - 7, h * .47, 48, 8); caja(g, '#f0d9a8', w * .455 - 7, h * .4, 48, 8); poli(g, '#5a8f8a', [[w * .455 - 2, h * .4], [w * .455 + 17, h * .345], [w * .455 + 36, h * .4]]); caja(g, '#5c4327', w * .455 + 9, h * .425, 14, 24);
    },
    monta(k) {
      const { T } = k, muro = (g, w, h) => { caja(g, '#d2ab70', 0, 0, w, h); for (let j = 0; j < 10; j++) for (let i = -1; i < 7; i++) { caja(g, uno(['#d8b27a', '#cca467', '#dfbc87', '#c99f62']), i * w / 6 + (j % 2) * w / 12 + 2, j * h / 10 + 2, w / 6 - 4, h / 10 - 4); } granos(g, w, h, 500, ['#b88f5566', '#efd8a866'], 4); caja(g, '#f0d9a8', 0, 0, w, 22); caja(g, '#8f6d3f55', 0, h - 40, w, 40); };
      // Muros con ventanas, portón y la letra de la zona
      const t1 = k.tela(512, 512, muro); for (const [s, x, z, a, al] of [[-1, 2.7, -4.5, 7, 2.7], [1, 2.9, -4, 6, 2.3], [-1, 3.2, -12, 7, 3.6], [1, 2.8, -11.5, 7.6, 3.1]]) { const t = t1.clone(); t.needsUpdate = true; t.wrapS = T.RepeatWrapping; t.repeat.set(Math.round(a / al), 1); plano(k, a, al, s * x, al / 2, z, t, -s * Math.PI / 2); cajas(k, [[s * (x + .15), al + .05, z, .5, .12, a + .1, '#f0d9a8']]); const f = plano(k, 1.2, al, s * (x + .6), al / 2, z + a / 2, t1); f.position.x = s * (x + .6); }
      const pinta = c => k.tela(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = c; g.lineWidth = 16; g.beginPath(); g.arc(128, 128, 104, 0, TAU); g.stroke(); letra(g, 'A', c, 128, 186, 170, '"Arial Black",Arial,sans-serif'); }); for (const [s, x, z, y, c] of [[-1, 2.68, -3.9, 1.35, '#c8392b'], [1, 2.78, -9.2, 1.6, '#c8392b']]) { const m = plano(k, 1.15, 1.15, s * x, y, z, pinta(c), -s * Math.PI / 2); m.material.transparent = true; }
      const porton = k.tela(256, 256, (g, w, h) => { caja(g, '#43604f', 0, 0, w, h); for (let i = 0; i < 6; i++) caja(g, i % 2 ? '#4f6f5c' : '#496755', i * w / 6 + 2, 0, w / 6 - 4, h); caja(g, '#2f4539', w / 2 - 4, 0, 8, h); for (const y of [40, 200]) caja(g, '#2f4539', 0, y, w, 14); granos(g, w, h, 120, ['#7a5a3a88'], 5); }); plano(k, 1.7, 1.75, 2.87, .88, -4.4, porton, -Math.PI / 2); plano(k, 1.7, 1.75, -3.17, .88, -11, porton, Math.PI / 2);
      // Cajones de madera
      const cajon = k.tela(256, 256, (g, w, h) => { caja(g, '#a9773f', 0, 0, w, h); for (let i = 0; i < 6; i++) caja(g, uno(['#b98649', '#a87840', '#c29052']), 0, i * h / 6 + 2, w, h / 6 - 4); g.strokeStyle = '#7c5327'; g.lineWidth = 30; g.beginPath(); g.moveTo(20, 20); g.lineTo(236, 236); g.stroke(); g.strokeStyle = '#8b6031'; g.lineWidth = 32; g.strokeRect(16, 16, w - 32, h - 32); for (const x of [16, 240]) for (const y of [16, 240]) disco(g, '#4c3216', x, y, 5); });
      const cs = []; for (const [x, z, s, n] of [[-1.75, -3, .62, 2], [-2.25, -2.3, .5, 1], [1.85, -5.6, .8, 1], [2.3, -6.5, .7, 2], [-1.9, -8, .85, 2], [-2.6, -7.4, .6, 1], [1.7, -9.4, .6, 1], [2.1, -10.1, .8, 2], [1.7, -2.2, .45, 1]]) for (let i = 0; i < n; i++) cs.push([x + (i ? .06 : 0), s * (i + .5), z, s, s, s, uno(['#fff', '#f0e2cc', '#e2d0b4']), az(-.25, .25)]); cajas(k, cs, k.mate('#fff', { map: cajon }));
      const b = []; for (const [x, z, c] of [[2.35, -3, '#4f6b57'], [2, -3.4, '#b5452f'], [-2.3, -5.4, '#b5452f'], [-2.05, -9.8, '#4f6b57'], [-2.45, -10.1, '#31566b']]) b.push([x, .33, z, .5, .66, .5, c], [x, .5, z, .53, .03, .53, '#2f3a34'], [x, .18, z, .53, .03, .53, '#2f3a34']); muchas(k, new T.CylinderGeometry(.5, .5, 1, 14), k.mate('#fff'), b);
      const sacos = []; for (let j = 0; j < 3; j++) for (let i = 0; i < 5 - j; i++) for (const [x, z] of [[-1.75, -5.9], [1.75, -12]]) sacos.push([x, .1 + j * .17, z + (i - (4 - j) / 2) * .36, .15, .1, .2, uno(['#c9b07c', '#bba26c', '#d4bd8b'])]); muchas(k, new T.SphereGeometry(1, 10, 7), k.mate('#fff'), sacos);
      palmeras(k, [[-3.6, -7.8, 4.4, .5, 1.6], [3.7, -8, 4, -.4, 1.5]], ['#5f8f45', '#7ba653', '#4d7a3c']);
      // Maletín con lucecita que parpadea
      cajas(k, [[1.28, .13, -10.8, .34, .2, .24, '#3b4238'], [1.28, .24, -10.8, .24, .02, .15, '#9fb0a0'], [1.28, .29, -10.92, .12, .05, .02, '#3b4238']]); const p = k.pon(new T.SphereGeometry(.035, 10, 8), new T.MeshBasicMaterial({ color: '#ff2d20', fog: false }), 1.38, .27, -10.72, k.g); k.luces.push(p);
      const polvo = []; const tx = k.tela(64, 64, g => { const q = g.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, '#fff3d826'); q.addColorStop(1, '#fff3d800'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }); for (let i = 0; i < 6; i++) { const m = plano(k, 2.6, 1.3, 0, .5, -4 - i * 2, tx, 0, 0, true); m.material.transparent = true; m.material.depthWrite = false; polvo.push([m, az(0, 12), az(.2, .45)]); }
      return t => { p.visible = t % 1 < .5; polvo.forEach(([m, f, v]) => { m.position.x = (t * v + f) % 9 - 4.5; }); };
    }
  },

  dunas: {
    nombre: 'Dunas 2', bruma: '#ead3a4', luz: ['#f4f4ee', '#a08a6c', 2], sol: ['#fff2d8', 2.1], canal: '#6d5a40', borde: '#a78a5c', mampara: '#3f7f86', foso: '#352818', lona: ['#3f7f86', '#f0e0b8'],
    lado: { rep: [3, 8], pinta(g, w, h) { caja(g, '#dcc08c', 0, 0, w, h); granos(g, w, h, 1100, ['#cfb17a', '#e9d2a2', '#c2a36c'], 3); for (let i = 0; i < 9; i++) { g.strokeStyle = '#b2925c44'; g.lineWidth = 3; g.beginPath(); const y = Math.random() * h; g.moveTo(0, y); g.bezierCurveTo(w * .3, y - 18, w * .6, y + 18, w, y); g.stroke(); } } },
    cielo(g, w, h) {
      cieloDe(g, w, h, [[0, '#5aa7d8'], [.38, '#b5dcec'], [.64, '#fbecc6'], [1, '#fbecc6']]); for (const [x, y, s] of [[.3, .2, 22], [.7, .3, 18]]) nube(g, '#ffffff88', w * x, h * y, s);
      // Casas altas de la plaza, a dos alturas
      for (const [x, a, al, c] of [[.02, .15, .2, '#d9b981'], [.15, .11, .26, '#e6cb96'], [.27, .12, .17, '#cfae74'], [.4, .1, .24, '#dfc28b'], [.51, .13, .19, '#e9d0a0'], [.63, .1, .28, '#d3b278'], [.72, .13, .18, '#e6cb96'], [.85, .16, .24, '#cfae74']]) { const X = w * x, Y = h * (.71 - al), A = w * a; caja(g, c, X, Y, A, h * al + 60); caja(g, '#6b4a2020', X + A * .8, Y, A * .2, h * al + 60); caja(g, '#f5e4bc', X - 4, Y - 8, A + 8, 10); for (let i = 0; i < 3; i++) caja(g, '#b8945c', X + A * (.12 + i * .3), Y - 20, A * .14, 12); for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) { const u = X + A * (.2 + i * .36), v = Y + 26 + j * 50; if (v > h * .66) continue; caja(g, '#f5e4bc', u - 4, v - 4, 26, 38); caja(g, '#4f6a6c', u, v, 18, 30); caja(g, '#3c5456', u + 8, v, 2, 30); } }
      g.strokeStyle = '#4a3a28'; g.lineWidth = 3; for (const [a, b, y] of [[.2, .62, .47], [.34, .8, .5]]) { g.beginPath(); g.moveTo(w * a, h * y); g.quadraticCurveTo(w * (a + b) / 2, h * (y + .05), w * b, h * y); g.stroke(); } g.beginPath(); g.moveTo(w * .69, h * .43); g.lineTo(w * .69, h * .36); g.moveTo(w * .675, h * .38); g.lineTo(w * .705, h * .38); g.stroke();
    },
    monta(k) {
      const { T } = k, enluc = (a, b) => (g, w, h) => { caja(g, a, 0, 0, w, h); granos(g, w, h, 700, ['#ffffff14', '#8a643012', '#6b482016'], 9); for (let i = 0; i < 5; i++) { const x = Math.random() * w * .8, y = Math.random() * h * .8; caja(g, b, x, y, az(40, 90), az(26, 54)); for (let j = 0; j < 3; j++) caja(g, '#a9824c', x + 4, y + 8 + j * 14, az(30, 70), 2.5); } }, t = k.tela(512, 512, enluc('#e2c48c', '#c9a468')); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(.36, .36);
      const pared = k.mate('#fff', { map: t }), bloque = (a, al, f, x, y, z, ry = 0) => { const q = new T.Shape([[0, 0], [a, 0], [a, al], [0, al]].map(p => new T.Vector2(...p))), m = k.pon(new T.ExtrudeGeometry(q, { depth: f, bevelEnabled: false }), pared, x, y, z, k.g); m.rotation.y = ry; return m; };
      // Calle larga: muros a los lados con zócalo oscuro y remates
      const rem = []; for (const [s, x, z0, z1, al] of [[-1, 2.55, 1.5, -5.6, 2.9], [1, 2.7, 1.5, -5.6, 2.5], [-1, 3.5, -6.4, -15.8, 3.4], [1, 3.4, -6.4, -15.8, 2.9]]) { const l = z0 - z1; bloque(l, al, .4, s > 0 ? s * x : s * x - .4, 0, s > 0 ? z0 : z0, Math.PI / 2); rem.push([s * (x + .2), al + .06, (z0 + z1) / 2, .56, .14, l + .1, '#f5e4bc'], [s * (x - .02), .2, (z0 + z1) / 2, .06, .4, l, '#b08e58']); }
      // Gran arco sobre la pista, con el paso al sitio
      const arco = new T.Shape([[-4.4, 0], [-1.75, 0], [-1.75, 1.75]].map(p => new T.Vector2(...p))); arco.absarc(0, 1.75, 1.75, Math.PI, 0, true); arco.lineTo(1.75, 0); arco.lineTo(4.4, 0); arco.lineTo(4.4, 4.5); arco.lineTo(-4.4, 4.5); const ma = k.pon(new T.ExtrudeGeometry(arco, { depth: .75, bevelEnabled: false, curveSegments: 16 }), pared, 0, 0, -6.35, k.g); ma.scale.set(1, 1, 1);
      rem.push([0, 4.56, -5.98, 8.9, .16, .95, '#f5e4bc']); for (let i = 0; i < 9; i++) rem.push([-3.6 + i * .9, 4.8, -5.98, .45, .36, .6, '#e2c48c']); for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI; rem.push([Math.cos(a) * 1.9, 1.75 + Math.sin(a) * 1.9, -5.58, .2, .4, .08, i % 2 ? '#f0dcae' : '#d2b27a', 0, 0, a - Math.PI / 2]); } cajas(k, rem);
      // Puertas dobles verdeazuladas, entreabiertas
      const hoja = k.tela(256, 512, (g, w, h) => { caja(g, '#3f7f86', 0, 0, w, h); for (let i = 0; i < 6; i++) caja(g, uno(['#478b92', '#3a767d', '#43858c']), i * w / 6 + 2, 0, w / 6 - 4, h); for (const y of [30, 240, 450]) { caja(g, '#2d5d63', 0, y, w, 32); for (let i = 0; i < 6; i++) disco(g, '#1d3f43', i * w / 6 + 21, y + 16, 5); } granos(g, w, h, 160, ['#8a6a4088', '#5d9aa088'], 6); caja(g, '#22343a', w - 44, 258, 14, 60); }), mh = k.mate('#fff', { map: hoja, side: T.DoubleSide });
      const puertas = (x, z, ry, a, al) => { const p = new T.Group(); p.position.set(x, 0, z); p.rotation.y = ry; k.g.add(p); k.pon(new T.PlaneGeometry(a * 2 + .1, al), new T.MeshBasicMaterial({ color: '#2a2018' }), 0, al / 2, .01, p); for (const s of [-1, 1]) { const e = new T.Group(); e.position.set(s * a, 0, .03); e.rotation.y = s * .5; p.add(e); const m = k.pon(new T.PlaneGeometry(a, al), mh, -s * a / 2, al / 2, 0, p === e ? p : e); m.scale.x = s; } cajas({ ...k, g: p }, [[0, al + .1, .06, a * 2 + .5, .22, .2, '#f5e4bc'], [-a - .12, al / 2, .06, .2, al, .2, '#f5e4bc'], [a + .12, al / 2, .06, .2, al, .2, '#f5e4bc']]); };
      puertas(-2.52, -3.1, Math.PI / 2, .75, 1.95); puertas(2.2, -15.6, 0, .85, 2.1); puertas(3.37, -9.6, -Math.PI / 2, .8, 2);
      // Pared del final con túnel y señales pintadas
      bloque(8, 2.7, .4, -4, 0, -16.1); cajas(k, [[0, 2.76, -15.9, 8, .14, .6, '#f5e4bc']]); const tun = k.pon(new T.CircleGeometry(.85, 20, 0, Math.PI), new T.MeshBasicMaterial({ color: '#2a2018' }), -2, 1.1, -15.68, k.g); k.pon(new T.PlaneGeometry(1.7, 1.1), tun.material, -2, .55, -15.68, k.g);
      const pinta = (txt, c, fl) => k.tela(256, 256, g => { letra(g, txt, c, fl ? 96 : 128, 190, 180, '"Arial Black",Arial,sans-serif'); if (fl) poli(g, c, [[170, 96], [204, 96], [204, 70], [250, 122], [204, 174], [204, 148], [170, 148]]); }); for (const [tx, x, y, z, ry, a] of [['B', 2.66, 1.5, -2.3, -1, 1.1], ['A', -2.52, 2.35, -4.75, 1, .8], ['A', 0, 3.98, -5.58, 0, .62]]) { const m = plano(k, a, a, x, y, z, pinta(tx, ry ? '#b5402c' : '#3f5f63', ry !== 0), ry * Math.PI / 2); m.material.transparent = true; m.material.depthWrite = false; }
      // Cajones grandes, barriles y el coche viejo
      const cj = k.tela(256, 256, (g, w, h) => { caja(g, '#93683a', 0, 0, w, h); for (let i = 0; i < 5; i++) caja(g, uno(['#a57743', '#9b6f3d', '#b08350']), i * w / 5 + 2, 0, w / 5 - 4, h); g.strokeStyle = '#7a5229'; g.lineWidth = 30; g.strokeRect(14, 14, w - 28, h - 28); caja(g, '#7a5229', 0, h / 2 - 14, w, 28); for (const x of [14, 242]) for (const y of [14, 128, 242]) disco(g, '#3e2a14', x, y, 5); });
      const cs = []; for (const [x, z, s, n] of [[1.95, -2.6, .72, 1], [2.3, -3.4, .8, 2], [-1.95, -5, .7, 1], [-2.15, -8, 1, 2], [-3, -8.6, .9, 1], [-1.75, -9.2, .7, 1], [2.2, -11.6, 1.05, 2], [1.7, -12.7, .7, 1], [-2.6, -13, 1, 1]]) for (let i = 0; i < n; i++) cs.push([x, s * (i + .5), z, s, s, s, uno(['#fff', '#f2e4cc', '#e4d2b2']), i ? az(.1, .3) : az(-.08, .08)]); cajas(k, cs, k.mate('#fff', { map: cj }));
      const b = []; for (const [x, z, c] of [[-2.15, -1.6, '#3f7f86'], [-1.8, -1.95, '#a8492f'], [2.4, -7.4, '#a8492f'], [1.9, -7.2, '#7f8a5a']]) b.push([x, .34, z, .5, .68, .5, c], [x, .5, z, .53, .03, .53, '#2f3a34'], [x, .18, z, .53, .03, .53, '#2f3a34']); muchas(k, new T.CylinderGeometry(.5, .5, 1, 14), k.mate('#fff'), b);
      const co = new T.Group(); co.position.set(2.35, 0, -9.4); co.rotation.y = .3; k.g.add(co); const k2 = { ...k, g: co }; cajas(k2, [[0, .42, 0, .86, .34, 1.9, '#7da0a4'], [0, .72, -.1, .76, .32, .95, '#7da0a4'], [0, .73, .39, .68, .24, .02, '#26343a'], [0, .73, -.59, .68, .24, .02, '#26343a'], [-.385, .73, -.1, .02, .22, .8, '#26343a'], [.385, .73, -.1, .02, .22, .8, '#26343a'], [0, .32, .97, .88, .1, .06, '#d5d9d6'], [-.3, .46, .955, .14, .1, .02, '#fff3c4'], [.3, .46, .955, .14, .1, .02, '#fff3c4'], [.2, .6, .6, .3, .012, .4, '#a86a45']]); muchas(k2, new T.CylinderGeometry(.18, .18, .12, 14), k.mate('#fff'), [-.4, .4].flatMap(x => [-.6, .6].map(z => [x, .18, z, 1, 1, 1, '#23262a', 0, 0, Math.PI / 2])));
      palmeras(k, [[-4.1, -8.8, 4.6, .6, 1.7], [4.1, -12.5, 4.4, -.5, 1.6]], ['#6d9448', '#86ab57', '#557f3f']);
      // Telas que dan sombra entre los muros
      const telas = [['#b5402c', -1.3], ['#e9d9b0', -3.1], ['#3f7f86', -8.2]].map(([c, z], i) => { const g = new T.PlaneGeometry(5.6, 1, 14, 3), p = g.attributes.position; for (let j = 0; j < p.count; j++) p.setZ(j, .5 * (p.getX(j) / 2.8) ** 2 + Math.random() * .03); g.computeVertexNormals(); const m = k.pon(g, k.mate(c, { side: T.DoubleSide }), 0, 2.75 + i * .12, z, k.g); m.rotation.x = -Math.PI / 2; return m; });
      const haz = k.tela(64, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#fff0c844'); q.addColorStop(1, '#fff0c800'); g.fillStyle = q; g.fillRect(8, 0, w - 16, h); }); for (const [x, z, a] of [[-1.3, -7.2, 1], [.5, -8.6, 1.5], [1.6, -10, .8]]) { const m = plano(k, a, 4.6, x, 2.1, z, haz, 0, 0, true); m.rotation.z = -.35; m.material.transparent = true; m.material.depthWrite = false; m.material.blending = T.AdditiveBlending; }
      return t => telas.forEach((m, i) => { m.position.y = 2.75 + i * .12 + Math.sin(t * 1.4 + i * 2) * .035; m.rotation.y = Math.sin(t * .9 + i) * .03; });
    }
  },

  zapateria: {
    nombre: 'Tienda de zapatos', pared: true, bruma: '#e8cdb8', luz: ['#fff6ea', '#a87f6a', 2.5], sol: ['#fff4e0', 1.7], canal: '#5b3a4a', borde: '#e6a14c', mampara: '#d94f70', foso: '#3a2430', lona: ['#d94f70', '#fff6ea'],
    lado: { rep: [2, 5], pinta(g, w, h) { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) caja(g, (i + j) % 2 ? '#f3e6d6' : '#cfa58d', i * w / 4, j * h / 4, w / 4, h / 4); } },
    cielo(g, w, h) {
      cieloDe(g, w, h, [[0, '#f7e3d2'], [1, '#e9c3ae']]); caja(g, '#3c2737', w * .1, h * .22, w * .8, h * .17); g.strokeStyle = '#ffd36b'; g.lineWidth = 7; g.strokeRect(w * .1 + 12, h * .22 + 12, w * .8 - 24, h * .17 - 24); g.shadowColor = '#ff5f8a'; g.shadowBlur = 26; letra(g, 'ZAPATERÍA', '#ffe9f0', w / 2, h * .34, 116); g.shadowBlur = 0;
      const cs = ['#d94f70', '#2f8f8a', '#f0a63a', '#4a5fc1', '#7b4a34', '#e8e2da', '#2b2b33', '#6fae5c']; for (let j = 0; j < 4; j++) { const y = h * (.5 + j * .115); caja(g, '#0000001c', w * .06, y + 13, w * .88, 12); caja(g, '#b5794f', w * .06, y, w * .88, 14); for (let i = 0; i < 8; i++) { const c = cs[(i * 3 + j * 5) % 8]; zapato(g, w * (.085 + i * .108), y - 7, 78, c, c === '#e8e2da' ? '#d94f70' : '#fff'); } }
      caja(g, '#8a5238', w * .3, h * .915, w * .4, h * .085); caja(g, '#c98a5c', w * .28, h * .9, w * .44, 18);
    },
    monta(k) {
      const { T } = k; interior(k, (g, w, h) => { caja(g, '#f0d4c0', 0, 0, w, h); for (let i = 0; i < 8; i++) caja(g, '#e9c7b0', i * w / 8, 0, w / 16, h); caja(g, '#a86a4a', 0, h - 26, w, 26); caja(g, '#fff6ea', 0, 0, w, 20); }, 5, '#ecd2bf', '#fffdf4');
      // Estanterías con zapatos de verdad, en 3D
      const f = new T.Shape(); f.moveTo(0, 0); f.lineTo(0, .42); f.quadraticCurveTo(.07, .5, .16, .44); f.lineTo(.36, .42); f.quadraticCurveTo(.5, .24, .82, .2); f.quadraticCurveTo(1.02, .16, 1, 0); const zap = new T.ExtrudeGeometry(f, { depth: .22, bevelEnabled: true, bevelSize: .05, bevelThickness: .06, bevelSegments: 2, curveSegments: 5 }); zap.translate(-.5, 0, -.11);
      const m = [], z = [], cj = [], col = ['#d94f70', '#2f8f8a', '#f0a63a', '#4a5fc1', '#7b4a34', '#f4f1ec', '#2b2b33', '#6fae5c', '#e2574c'];
      for (const s of [-1, 1]) for (let e = 0; e < 5; e++) { const Z = -.6 - e * 2.9, X = s * 2.86; for (const d of [-1.12, 1.12]) m.push([X, 1.3, Z + d, .56, 2.6, .06, '#a86a4a']); for (let j = 0; j < 5; j++) { const y = .2 + j * .52; m.push([X, y, Z, .56, .05, 2.24, '#c98a5c']); if (j === 0) { for (let i = 0; i < 5; i++) for (let q = 0; q < 2; q++) cj.push([X, y + .1 + q * .16, Z - .84 + i * .42, .3, .15, .38, uno(['#d94f70', '#fff6ea', '#2f8f8a', '#f0a63a'])]); } else for (let i = 0; i < 4; i++) { const c = uno(col), a = s < 0 ? -.25 : Math.PI + .25; for (const d of [-.09, .1]) { const b = Z - .81 + i * .54 + d; z.push([X - s * .04, y + .09, b, .36, .32, .36, c, a]); cj.push([X - s * .04, y + .055, b, .39, .05, .14, c === '#f4f1ec' ? '#d94f70' : '#ffffff', a]); } } } }
      cajas(k, m); cajas(k, cj); muchas(k, zap, new T.MeshPhongMaterial({ color: '#fff', shininess: 40, specular: '#555' }), z);
      // Bancos para probarse y torres de cajas
      const b = []; for (const [x, zz] of [[-1.7, -4.6], [1.7, -7.8]]) { b.push([x, .4, zz, .46, .14, 1.3, '#d94f70']); for (const d of [-.52, .52]) b.push([x, .17, zz + d, .36, .34, .08, '#7b4a34']); } for (const [x, zz, n] of [[1.65, -3, 5], [-1.65, -8.4, 6], [1.7, -11.3, 7], [-1.72, -1.9, 3]]) for (let i = 0; i < n; i++) b.push([x + az(-.03, .03), .09 + i * .17, zz, .34, .16, .5, uno(['#2f8f8a', '#f0a63a', '#fff6ea', '#d94f70', '#4a5fc1']), az(-.14, .14)]); cajas(k, b);
      // Zapato gigante que gira y cartel de rebajas
      const G = k.pon(zap, new T.MeshPhongMaterial({ color: '#d94f70', shininess: 80, specular: '#ffd0dc' }), 0, 1.5, -12.2, k.g); G.scale.set(1.35, 1.25, 1.35); const su = k.pon(CAJA(T), k.mate('#ffffff'), 0, -.05, 0, G); su.scale.set(1.12, .09, .36);
      const reb = k.tela(512, 160, (g, w, h) => { caja(g, '#ffd23f', 0, 0, w, h); caja(g, '#3c2737', 8, 8, w - 16, h - 16); letra(g, '¡REBAJAS!', '#ffd23f', w / 2, 112, 88); }); const rs = [-6.4, -11.2].map((zz, i) => plano(k, 1.7, .53, i ? 2.1 : -2.1, 3.3, zz, reb, 0, 0, true));
      return t => { G.rotation.y = Math.sin(t * .6) * .9; rs.forEach((m, i) => { m.rotation.z = Math.sin(t * 1.3 + i * 2) * .05; }); };
    }
  },

  maquinas: {
    nombre: 'Central de máquinas', pared: true, bruma: '#9db4c4', luz: ['#eef6ff', '#5a6a78', 2.3], sol: ['#f4faff', 1.8], canal: '#2b3640', borde: '#f2b705', mampara: '#e8731c', foso: '#1a232b', lona: ['#22303b', '#f2b705'],
    lado: { rep: [1, 4], pinta(g, w, h) { caja(g, '#8b9aa5', 0, 0, w, h); granos(g, w, h, 500, ['#81909b', '#97a6b0'], 4); g.strokeStyle = '#75848f'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); caja(g, '#f2b705', w * .07, 0, 16, h); caja(g, '#f2b705', w * .9, 0, 16, h); } },
    cielo(g, w, h) {
      cieloDe(g, w, h, [[0, '#c3d0d9'], [1, '#93a5b1']]); caja(g, '#22303b', w * .05, h * .21, w * .9, h * .52); caja(g, '#0f4c81', w * .065, h * .225, w * .87, h * .49); g.strokeStyle = '#ffffff1f'; g.lineWidth = 2; for (let x = w * .065; x < w * .935; x += 24) { g.beginPath(); g.moveTo(x, h * .225); g.lineTo(x, h * .715); g.stroke(); } for (let y = h * .225; y < h * .715; y += 24) { g.beginPath(); g.moveTo(w * .065, y); g.lineTo(w * .935, y); g.stroke(); }
      // Plano de una célula robotizada
      g.lineWidth = 6; g.strokeStyle = '#e8f4ff'; g.strokeStyle = '#e8f4ff'; g.strokeRect(w * .54, h * .6, 110, 44); g.beginPath(); g.moveTo(w * .59, h * .6); g.lineTo(w * .57, h * .45); g.lineTo(w * .71, h * .37); g.lineTo(w * .8, h * .47); g.stroke(); for (const [x, y] of [[.57, .45], [.71, .37], [.8, .47]]) { g.beginPath(); g.arc(w * x, h * y, 19, 0, TAU); g.stroke(); } g.beginPath(); g.moveTo(w * .8 - 18, h * .53); g.lineTo(w * .8, h * .49); g.lineTo(w * .8 + 18, h * .53); g.stroke(); g.strokeRect(w * .72, h * .585, 170, 16);
      g.lineWidth = 3; g.strokeStyle = '#ffd34d'; g.beginPath(); g.moveTo(w * .13, h * .645); g.lineTo(w * .35, h * .645); g.moveTo(w * .54, h * .675); g.lineTo(w * .89, h * .675); g.stroke(); letra(g, '1250 mm', '#ffd34d', w * .24, h * .68, 30, 'Arial,sans-serif'); letra(g, 'CENTRAL DE DISEÑO', '#e8f4ff', w / 2, h * .285, 58);
      for (let i = 0; i < 5; i++) { const x = w * (.07 + i * .178); caja(g, '#5c6d79', x, h * .77, w * .15, h * .23); caja(g, '#6d7f8c', x + 8, h * .78, w * .15 - 16, h * .2); for (let j = 0; j < 4; j++) disco(g, ['#4dff88', '#ffd34d', '#ff5a4e', '#4dff88'][(i + j) % 4], x + 28 + j * 28, h * .81, 8); }
    },
    monta(k) {
      const { T } = k; interior(k, (g, w, h) => { caja(g, '#b9c7d0', 0, 0, w, h); for (let i = 0; i < 4; i++) { caja(g, '#a9b9c4', i * w / 4, 0, 5, h); } caja(g, '#dff1fb', 22, h * .17, w - 44, h * .15); for (let i = 1; i < 6; i++) caja(g, '#8fa3b0', 22 + i * (w - 44) / 6, h * .17, 5, h * .15); caja(g, '#e8731c', 0, h * .4, w, 9); caja(g, '#7f909c', 0, h - 60, w, 60); for (let i = -1; i < 16; i++) poli(g, i % 2 ? '#f2b705' : '#22303b', [[i * 32, h], [i * 32 + 32, h], [i * 32 + 52, h - 20], [i * 32 + 20, h - 20]]); }, 5, '#75868f', '#f4fbff');
      // Cinta transportadora con cajas que avanzan
      const c = [[-2.15, .62, -6, .72, .08, 13, '#2b3640'], [-2.53, .66, -6, .05, .14, 13, '#f2b705'], [-1.77, .66, -6, .05, .14, 13, '#f2b705']]; for (let i = 0; i < 8; i++) c.push([-2.45, .3, -i * 1.75 + .1, .06, .6, .06, '#5c6d79'], [-1.85, .3, -i * 1.75 + .1, .06, .6, .06, '#5c6d79']); for (let i = 0; i < 3; i++) c.push([-2.15, 1.05, -2.4 - i * 4.2, .95, .85, .7, '#dfe8ee'], [-2.15, 1.5, -2.4 - i * 4.2, .99, .06, .74, '#e8731c'], [-1.67, 1.1, -2.4 - i * 4.2, .02, .4, .5, '#0f4c81']); cajas(k, c);
      const cartas = [], ca = k.tela(128, 128, (g, w, h) => { caja(g, '#c99a5b', 0, 0, w, h); caja(g, '#e8d3a8', 54, 0, 20, h); caja(g, '#fff', 12, 76, 34, 26); }), mc = k.mate('#fff', { map: ca }), gc = CAJA(T); for (let i = 0; i < 8; i++) { const m = k.pon(gc, mc, -2.15, .82, 0, k.g); m.scale.set(.4, .32, .4); cartas.push(m); }
      // Brazos robot
      const nar = new T.MeshPhongMaterial({ color: '#f27a1a', shininess: 50, specular: '#ffd9b0' }), gris = k.mate('#3a4650'), cil = new T.CylinderGeometry(1, 1, 1, 16), brazos = [];
      for (const [z, f] of [[-3.4, 0], [-7.4, 2.1], [-11.2, 4]]) { const b = new T.Group(); b.position.set(2.05, 0, z); k.g.add(b); k.pon(cil, gris, 0, .14, 0, b).scale.set(.36, .28, .36); const giro = new T.Group(); giro.position.y = .28; b.add(giro); k.pon(cil, nar, 0, .12, 0, giro).scale.set(.25, .26, .25);
        const h1 = new T.Group(); h1.position.y = .3; giro.add(h1); const j = k.pon(cil, gris, 0, 0, 0, h1); j.scale.set(.15, .34, .15); j.rotation.x = Math.PI / 2; k.pon(gc, nar, 0, .46, 0, h1).scale.set(.2, .92, .22); const h2 = new T.Group(); h2.position.y = .92; h1.add(h2); const j2 = k.pon(cil, gris, 0, 0, 0, h2); j2.scale.set(.13, .3, .13); j2.rotation.x = Math.PI / 2; k.pon(gc, nar, 0, .38, 0, h2).scale.set(.15, .76, .16);
        const mano = new T.Group(); mano.position.y = .8; h2.add(mano); k.pon(gc, gris, 0, 0, 0, mano).scale.set(.16, .08, .16); for (const d of [-.07, .07]) k.pon(gc, gris, d, .12, 0, mano).scale.set(.03, .2, .08); brazos.push([giro, h1, h2, mano, f]); }
      // Mesas de diseño con pantallas
      const p = []; for (const z of [-1.4, -5.5, -9.4]) { p.push([2.75, .74, z, .66, .05, 1.35, '#e6edf1'], [2.75, .36, z - .6, .6, .72, .05, '#5c6d79'], [2.75, .36, z + .6, .6, .72, .05, '#5c6d79'], [2.9, .86, z, .16, .2, .12, '#22303b'], [2.9, 1.22, z, .05, .56, .96, '#22303b'], [2.6, .78, z, .18, .02, .5, '#22303b']); const s = k.tela(256, 144, (g, w, h) => { caja(g, '#10273a', 0, 0, w, h); g.lineWidth = 3; engranaje(g, 72, 76, 44, 10, uno(['#5fe0ff', '#ffb84d', '#7dff9e'])); g.strokeStyle = '#9fd8ff'; g.strokeRect(142, 34, 86, 54); g.beginPath(); g.moveTo(142, 34); g.lineTo(164, 16); g.lineTo(248, 16); g.lineTo(228, 34); g.moveTo(248, 16); g.lineTo(248, 70); g.lineTo(228, 88); g.stroke(); for (let i = 0; i < 3; i++) caja(g, '#5fe0ff88', 142, 104 + i * 11, 40 + i * 20, 5); }); plano(k, .9, .5, 2.865, 1.22, z, s, -Math.PI / 2, 0, true); } cajas(k, p);
      // Engranajes grandes colgados y luces de aviso
      const e = new T.Shape(); for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, r = i % 4 < 2 ? 1 : .82; i ? e.lineTo(Math.cos(a) * r, Math.sin(a) * r) : e.moveTo(r, 0); } const ag = new T.Path(); ag.absarc(0, 0, .32, 0, TAU, true); e.holes.push(ag); const ge = new T.ExtrudeGeometry(e, { depth: .16, bevelEnabled: false, curveSegments: 8 }), rs = [[-1.8, 3.05, -15.3, .72, '#f2b705', 1], [-.66, 3.5, -15.3, .5, '#e8731c', -1.44]].map(([x, y, z, s, col, v]) => { const m = k.pon(ge, k.mate(col), x, y, z, k.g); m.scale.setScalar(s); return [m, v]; });
      for (const z of [-2, -6, -10, -13]) for (const s of [-1, 1]) { k.pon(gc, gris, s * 1.36, .45, z, k.g).scale.set(.06, .9, .06); ['#ff4d3d', '#ffc531', '#3ddc6d'].forEach((col, i) => k.luces.push(k.pon(cil, new T.MeshBasicMaterial({ color: col, fog: false }), s * 1.36, 1.14 - i * .1, z, k.g))); } k.luces.forEach(l => { l.geometry = new T.CylinderGeometry(.045, .045, .09, 10); });
      return t => { cartas.forEach((m, i) => { m.position.z = -12.2 + (t * .55 + i * 1.6) % 12.8; }); rs.forEach(([m, v]) => { m.rotation.z = t * .6 * v; }); for (const [a, b, c, d, f] of brazos) { const u = t * .9 + f; a.rotation.y = Math.sin(u) * 1.1; b.rotation.z = .25 + Math.sin(u * 1.3) * .35; c.rotation.z = 1.5 + Math.sin(u * 1.3 + 1) * .4; d.rotation.y = u * 1.5; } };
    }
  },

  bloques: {
    nombre: 'Mundo de bloques', bruma: '#a9d3f5', luz: ['#f4faff', '#6f8a5a', 2.2], sol: ['#fffbe6', 2.3], canal: '#6d6d72', borde: '#8f8f95', mampara: '#8a5a34', foso: '#2f2a2a', lona: ['#7fb24a', '#e9e3cf'],
    lado: { rep: [10, 25], nitido: true, tam: 16, pinta(g, w, h) { for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) caja(g, uno(['#6cab46', '#78b84f', '#62a03f', '#83c25a']), i, j, 1, 1); } },
    cielo(g, w, h) {
      cieloDe(g, w, h, [[0, '#5b9df0'], [.6, '#a7d0fb'], [.7, '#cfe6fd'], [1, '#cfe6fd']]); const u = w / 64, c = (x, y, a, b, col) => caja(g, col, x * u, y * u, a * u, b * u); c(39, 17, 6, 6, '#fff7c2'); c(40, 18, 4, 4, '#fffef0');
      for (const [x, y, a] of [[6, 14, 9], [20, 9, 12], [29, 23, 8], [47, 12, 11], [52, 26, 7], [12, 25, 6]]) { c(x, y, a, 2, '#ffffffe8'); c(x + 2, y - 1, a - 5, 1, '#ffffffe8'); c(x + 1, y + 2, a - 3, 1, '#ffffffb0'); }
      const al = (x, f, a) => Math.round(Math.sin(x * f) * a + Math.sin(x * f * 2.3 + 1) * a * .5); for (let x = 0; x < 64; x++) { const y = 37 - al(x, .13, 4); c(x, y, 1, 30, '#7f9fb4'); if (y < 35) c(x, y, 1, 2, '#f4fbff'); } for (let x = 0; x < 64; x++) { const y = 42 - al(x + 20, .2, 2); c(x, y, 1, 1, '#6cab46'); c(x, y + 1, 1, 2, '#8a5f3c'); c(x, y + 3, 1, 20, '#77777d'); if (x % 9 === 4) { c(x, y - 3, 1, 3, '#6b4a2b'); c(x - 2, y - 6, 5, 3, '#3f7f33'); c(x - 1, y - 7, 3, 1, '#4b9140'); } }
    },
    monta(k) {
      const { T } = k, S = .5, tex = (cs, extra) => { const t = k.tela(16, 16, g => { for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) caja(g, uno(cs), i, j, 1, 1); extra?.(g); }); t.magFilter = T.NearestFilter; t.generateMipmaps = true; return t; }, m = t => k.mate('#fff', { map: t });
      const tierra = ['#8a5f3c', '#7d5535', '#966945', '#865b39'], ver = ['#6cab46', '#78b84f', '#62a03f', '#83c25a'], arriba = m(tex(ver)), canto = m(tex(tierra, g => { for (let i = 0; i < 16; i++) { const n = 3 + Math.random() * 3 | 0; for (let j = 0; j < n; j++) caja(g, uno(ver), i, j, 1, 1); } })), abajo = m(tex(tierra));
      const piedra = m(tex(['#7d7d83', '#88888e', '#74747a', '#909096'])), mena = m(tex(['#7d7d83', '#88888e', '#74747a'], g => { for (const [x, y] of [[3, 3], [10, 5], [5, 10], [12, 12]]) { caja(g, '#4fe0d2', x, y, 2, 2); caja(g, '#b8fff6', x, y, 1, 1); } })), tronco = m(tex(['#6b4a2b', '#5e4025', '#775533'], g => { for (let i = 1; i < 16; i += 4) caja(g, '#4f351d', i, 0, 1, 16); })), hojas = m(tex(['#3f7f33', '#4b9140', '#356e2a', '#57a049'])), agua = k.mate('#fff', { map: tex(['#3f7fe0', '#4a8cec', '#3a76d4', '#5d9cf2']), transparent: true, opacity: .8 });
      const cesped = [], roca = [], men = [], tr = [], ho = []; // el terreno sube al alejarse de la pista
      const alto = (s, i, z) => Math.max(0, Math.round((i - 1.2) * .75 + Math.sin(z * .75 + s) * 1.1 + Math.sin(z * .31 + s * 2) * .8));
      for (const s of [-1, 1]) for (let i = 0; i < 7; i++) for (let j = 0; j < 27; j++) { const z = 1 - j * S, n = alto(s, i, z), x = s * (1.55 + i * S); for (let q = Math.max(0, n - 3); q < n; q++) { const y = q * S + S / 2; if (q === n - 1) cesped.push([x, y, z, S, S, S]); else (Math.random() < .1 ? men : roca).push([x, y, z, S, S, S]); } }
      const arbol = (s, i, z) => { const x = s * (1.55 + i * S), b = alto(s, i, z) * S; for (let q = 0; q < 4; q++) tr.push([x, b + S * (q + .5), z, S, S, S]); for (let q = 3; q < 6; q++) { const r = q === 5 ? 1 : 2; for (let a = -r; a <= r; a++) for (let c = -r; c <= r; c++) if (!(Math.abs(a) === r && Math.abs(c) === r && Math.random() < .7) && !(q < 4 && !a && !c)) ho.push([x + a * S * .98, b + S * (q + .5), z + c * S * .98, S, S, S]); } }; arbol(-1, 3, -3.5); arbol(1, 4, -5.5); arbol(-1, 4, -9.5); arbol(1, 3, -11.5);
      const gc = CAJA(T); muchas(k, gc, [canto, canto, arriba, abajo, canto, canto], cesped); muchas(k, gc, piedra, roca); if (men.length) muchas(k, gc, mena, men); muchas(k, gc, tronco, tr); muchas(k, gc, hojas, ho);
      const ag = k.pon(gc, agua, 0, -.02, -18, k.g); ag.scale.set(14, .1, 8);
      // Antorchas
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z = .2 - i * 2.4; k.pon(gc, tronco, s * 1.18, .24, z, k.g).scale.set(.07, .46, .07); k.luces.push(k.pon(new T.BoxGeometry(.1, .1, .1), new T.MeshBasicMaterial({ color: '#ffd24a', fog: false }), s * 1.18, .51, z, k.g)); }
      // Animales cuadrados que pasean
      const bichos = [[-1.45, -2.2, '#f2a0a0', '#e07f86', 0], [1.5, -3.4, '#f6f2e6', '#d9c9b0', 2], [1.45, -8.2, '#f2a0a0', '#e07f86', 4], [-1.5, -6.6, '#f6f2e6', '#d9c9b0', 1]].map(([x, z, c, d, f]) => { const b = new T.Group(); b.position.set(x, 0, z); k.g.add(b); const o = cajas({ ...k, g: b }, [[0, .3, 0, .26, .24, .44, c], [0, .4, .3, .22, .22, .2, d], [-.06, .43, .405, .05, .05, .01, '#222'], [.06, .43, .405, .05, .05, .01, '#222'], [0, .35, .41, .1, .06, .03, '#c96a72'], [-.08, .1, .14, .08, .2, .08, d], [.08, .1, .14, .08, .2, .08, d], [-.08, .1, -.14, .08, .2, .08, d], [.08, .1, -.14, .08, .2, .08, d]]); return [b, z, f, o]; });
      return t => bichos.forEach(([b, z, f]) => { const u = t * .35 + f; b.position.z = z + Math.sin(u) * .9; b.rotation.y = Math.cos(u) > 0 ? 0 : Math.PI; b.position.y = Math.abs(Math.sin(t * 6 + f)) * .035; });
    }
  }
};
