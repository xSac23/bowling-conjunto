import * as T from './three.module.min.js';
import * as F from './fisica.js';
import { cuadros, actual, total } from './puntos.js';
import * as Juego from './partida.js';
import { FONDOS, DATOS } from './fondos.js';
import { BOLAS, CARAS, DIBUJOS, NOMBRES, abreCaras, hayCaras, piel, mini } from './bolas.js';
import { conSemilla, hornea } from './horno.js';
import { creaEfectos } from './efectos.js';
import { entraEnSala, codigoNuevo } from './sala.js';

const $ = id => document.getElementById(id), ver = (id, v) => { $(id).hidden = !v; };
const COLORES = ['#ff5a4e', '#22b8a6', '#ffc23d', '#8f6bff', '#ff86c0'], CLAVE = 'bowling-conjunto-1';
const calma = matchMedia('(prefers-reduced-motion:reduce)').matches;
const crea = (tag, txt, cls) => { const e = document.createElement(tag); if (txt !== undefined) e.textContent = txt; if (cls) e.className = cls; return e; };

// ---------- Conexión con el ordenador, que lleva la partida ----------
const guarda = (k, v) => { try { localStorage.setItem('bowling-' + k, v); } catch {} }, lee = k => { try { return localStorage.getItem('bowling-' + k); } catch { return null; } };
const id = lee('id') || Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join(''); guarda('id', id);
let elegida = ''; // dibujo de bola que he elegido y aún no he usado
let G = null, yo = -1;        // partida que se está enseñando y mi número de jugador (-1 = miro)
let cola = [], tras = null;   // tiros que aún no he enseñado, y partida que toca tras el tiro en marcha
let mudo = lee('mudo') === '1', fase = 'cargando'; // entrar, sala, apuntar, enviando, mirar, rodando, resultado, fin
// Burlas para el de siempre. La misma en todos los móviles, sin repetir la anterior
const BURLAS = {
  turno: ['Uy, que tira este', 'Apartad a los niños', 'Id pidiendo algo', 'Va el chapuzas', 'Esto acaba en el canal', 'Que alguien le explique cómo va'],
  canal: ['¡Qué malo!', 'Más chapu imposible', 'Los bolos están en el centro', 'El canal ya te conoce', 'Puntería de cine mudo', '¿Tiras con los ojos cerrados?'],
  cero: ['¡Qué malo eres!', 'Los bolos se parten de risa', 'Ni con diez bolas', 'Vaya chapuza'],
  pocos: ['Mi abuela tira más', 'Menudo chapu', '¿Eso era tirar?', 'Con más ganas, hombre', 'Qué pena de tiro', 'Dedícate al parchís'],
  medio: ['Bah, del montón', 'Se han caído por pena', 'Casi parece que sabes', 'Ni tan mal, para ser tú'],
  semi: ['A la segunda, claro', 'Ya era hora', 'Suerte de principiante'],
  pleno: ['¡De churro!', 'Esto está trucado', 'Ni él se lo cree', 'No lo repites en la vida']
};
// Humor negro para los demás
const NEGRAS = {
  canal: ['Descanse en paz, bola', 'Directa al hoyo, como todos', 'Avisad a la familia de la bola', 'Se ha tirado ella sola'],
  cero: ['El forense dice que no hay pulso', 'Hora de la muerte: ahora', 'Tu puntería ya huele', 'Flores no, gracias'],
  pocos: ['Hay heridos, pero ningún muerto', 'Los supervivientes piden terapia', 'Ni para rematar sirves', 'Se van a morir antes de viejos'],
  medio: ['Has dejado testigos', 'Masacre a medias', 'Los que quedan hacen testamento', 'Faltan cajas, sobran bolos'],
  semi: ['Rematados en el suelo', 'Ya no quedan testigos', 'Ahora sí, todos al hoyo'],
  pleno: ['Diez entierros por uno', 'La funeraria te da las gracias', 'No queda nadie para llorar', 'Esto sale en las noticias']
};
function burla(que, seq, dura, lista = BURLAS) { const l = lista[que], b = $('burla'); b.textContent = l[(seq * 5 + G.partida % 97) % l.length]; ver('burla', false); void b.offsetWidth; ver('burla', true); clearTimeout(burla.r); if (dura) burla.r = setTimeout(() => ver('burla', false), dura); }
const nombre = i => G.jug[i].nombre;
// Con el ordenador de bolera, cada uno en su móvil (CASA); si no, todo pasa en este móvil y os lo vais pasando
// CASA vale también para las salas por enlace: cada uno juega en su móvil
const EN_RED = document.documentElement.dataset.red !== undefined, trozos = location.hash.match(/^#(?:sala-([a-z2-9]{20})|amigos)(?:\.([\w-]{43}))?$/) || [], SALA = EN_RED && trozos[1];
// La clave de las fotos solo viaja en el enlace privado; se recuerda en este móvil
const CLAVEC = trozos[2] || document.documentElement.dataset.caras || lee('caras') || ''; if (trozos[2]) guarda('caras', CLAVEC);
let sala1 = null; const CASA = !!SALA || document.documentElement.dataset.casa !== undefined, esYo = i => CASA && i === yo;
let suya = null; // la partida de este móvil cuando no hay ordenador
const copia = o => JSON.parse(JSON.stringify(o));
function enLocal(que, datos) {
  const i = que === 'entrar' ? -1 : que === 'salir' ? datos.i : suya.fase === 'juego' ? suya.turno : suya.fase === 'colocar' ? suya.colocador : 0, g = Juego.accion(suya, i, { que, ...datos }); if (!g) return false;
  suya = g; guarda('partida', JSON.stringify(g)); recibe(copia(g), g.turno); return true;
}
async function accion(que, datos = {}) {
  if (!CASA) return que === 'mira' || que === 'reac' || que === 'boceto' || enLocal(que, datos);
  if (SALA) return sala1 ? sala1.pide(que, datos) : false;
  try { const r = await fetch('accion', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, que, ...datos }) }); return r.ok; } catch { return false; }
}

// ---------- Sonido ----------
let ac, sal, rodar, rodarF, maderas, golpeB, palmas;
const azar = (a, b) => a + Math.random() * (b - a);
function trozo(dur, f) { const b = ac.createBuffer(1, ac.sampleRate * dur | 0, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = f(i / ac.sampleRate); return b; }
function audio() {
  if (!ac) try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 6; lim.connect(ac.destination);
    sal = ac.createGain(); sal.connect(lim);
    const eco = ac.createConvolver(), ge = ac.createGain(); ge.gain.value = .22; eco.buffer = trozo(1.1, t => azar(-1, 1) * Math.exp(-t * 5.5) * .5); sal.connect(eco).connect(ge).connect(lim);
    // Madera hueca: varios tonos que se apagan muy deprisa más un chasquido
    maderas = [1, 1.09, .93, 1.17, .86].map(k => { const m = [[780, 1, 42], [1430, .7, 60], [2310, .5, 85], [3520, .3, 130], [410, .5, 38]].map(([f, a, q]) => [f * k * azar(.97, 1.03) * 6.283, a, q]); return trozo(.16, t => m.reduce((v, [w, a, q]) => v + Math.sin(w * t) * a * Math.exp(-t * q), 0) * .3 + azar(-1, 1) * Math.exp(-t * 420) * .5); });
    golpeB = trozo(.4, t => Math.sin(6.283 * (62 * t + 5 * (1 - Math.exp(-t * 30)) / 3)) * Math.exp(-t * 11) * .9 + azar(-1, 1) * Math.exp(-t * 160) * .5);
    { const ps = Array.from({ length: 26 }, () => [azar(0, 1), azar(.4, 1)]); palmas = trozo(1.2, t => ps.reduce((v, [p, a]) => t > p && t < p + .05 ? v + azar(-1, 1) * a * Math.exp(-(t - p) * 130) : v, 0) * .6 * Math.min(1, (1.2 - t) * 3)); }
    let l = 0; const s = ac.createBufferSource(); s.buffer = trozo(1.5, t => (l += (azar(-1, 1) - l) * .08) * 3.2 * (1 + .25 * Math.sin(t * 6.283 * 8))); s.loop = true;
    rodarF = ac.createBiquadFilter(); rodarF.type = 'lowpass'; rodar = ac.createGain(); rodar.gain.value = 0; s.connect(rodarF).connect(rodar).connect(sal); s.start();
  } catch { ac = null; }
  ac?.resume?.().catch(() => {});
}
function nota(f, dur, vol, tipo = 'triangle', t = 0, f2 = 0) {
  if (!ac || mudo) return;
  const o = ac.createOscillator(), g = ac.createGain(), a = ac.currentTime + t;
  o.type = tipo; o.frequency.value = f; if (f2) { o.frequency.setValueAtTime(f, a); o.frequency.exponentialRampToValueAtTime(f2, a + dur); } g.gain.setValueAtTime(.0001, a); g.gain.linearRampToValueAtTime(vol, a + .008); g.gain.exponentialRampToValueAtTime(.001, a + dur); o.connect(g).connect(sal); o.start(a); o.stop(a + dur);
}
function suena(b, vol, tono, x = 0) {
  if (!ac || mudo || vol < .012) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = tono; g.gain.value = Math.min(1, vol);
  if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-.7, Math.min(.7, x)); s.connect(g).connect(p).connect(sal); } else s.connect(g).connect(sal); s.start();
}
const musica = fs => fs.forEach((f, i) => { nota(f, .5, .12, 'triangle', i * .09); nota(f * 2, .3, .035, 'sine', i * .09); });
const ruido = (v, f = 300) => { if (rodar) { rodar.gain.setTargetAtTime(mudo ? 0 : v, ac.currentTime, .04); rodarF.frequency.setTargetAtTime(f, ac.currentTime, .05); } };
const vibra = p => { try { navigator.vibrate?.(p); } catch {} };

// ---------- Escena ----------
const lienzo = $('pista'); let R;
try { R = new T.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('carga').textContent = 'Este navegador no puede dibujar en 3D. Prueba con Chrome o Safari actualizados.'; throw e; }
R.setPixelRatio(Math.min(2, devicePixelRatio || 1));
const E = new T.Scene(), cam = new T.PerspectiveCamera(52, .5, .05, 80);
E.fog = new T.Fog('#b0506a', 12, 34); const nieblaN = new T.Color('#b0506a');
const hemi = new T.HemisphereLight('#ffe9d6', '#7a4a6a', 2.1); E.add(hemi);
const sol = new T.DirectionalLight('#fff0d0', 2.2); sol.position.set(-3, 6, 4); E.add(sol);
function tela(w, h, pinta) { const c = document.createElement('canvas'); c.width = w; c.height = h; pinta(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
const mate = (color, o = {}) => new T.MeshLambertMaterial({ color, ...o });
const pon = (geo, mat, x, y, z, padre = E) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); padre.add(m); return m; };
const A = F.PISTA, L = F.LARGO;

function tablas(g, w, h, filas, tonos) {
  const n = 16, a = w / n;
  for (let i = 0; i < n; i++) { let y = -Math.random() * h / filas; while (y < h) { const l = h / filas * (.7 + Math.random() * .6); g.fillStyle = tonos[Math.random() * tonos.length | 0]; g.fillRect(i * a, y, a, l); g.fillStyle = '#6b3a1c44'; g.fillRect(i * a, y, a, 1.5); y += l; } g.fillStyle = '#6b3a1c55'; g.fillRect(i * a, 0, 1, h); }
}
// La pista es algo transparente y debajo hay una copia de bolos y bola al revés: así brilla
const madera = tela(512, 2048, (g, w, h) => {
  tablas(g, w, h, 9, ['#e9b777', '#e2aa66', '#efc487', '#dba05c']);
  flechas(g, w, h);
});
function flechas(g, w, h) {
  g.fillStyle = '#167e78';
  for (let i = -3; i <= 3; i++) { const x = w / 2 + i * w / 7.6, y = h * (1 - (.29 - Math.abs(i) * .022)); g.beginPath(); const a = w / 39, b = h / 51; g.moveTo(x, y - b); g.lineTo(x + a, y); g.lineTo(x, y + b * .35); g.lineTo(x - a, y); g.fill(); }
}
const largoP = -F.FIN;
const suelo = pon(new T.PlaneGeometry(A, largoP), new T.MeshPhongMaterial({ map: madera, transparent: true, opacity: .86, shininess: 70, specular: '#5a4630' }), 0, 0, -largoP / 2); suelo.rotation.x = -Math.PI / 2;
// Sobre la pista también caen las sombras del sitio
const luzPista = { uL: { value: null }, uM: { value: new T.Matrix3() }, uK: { value: 0 } };
suelo.material.onBeforeCompile = s => { Object.assign(s.uniforms, luzPista); s.vertexShader = s.vertexShader.replace('void main() {', 'uniform mat3 uM; varying vec2 vL;\nvoid main() { vec4 enM = modelMatrix * vec4(position, 1.); vL = (uM * vec3(enM.x, enM.z, 1.)).xy;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform sampler2D uL; uniform float uK; varying vec2 vL;\nvoid main() {').replace('#include <opaque_fragment>', 'if (uK > 0.) outgoingLight *= mix(vec3(1.), texture2D(uL, vL).rgb * uK, .5);\n#include <opaque_fragment>'); };
const antes = pon(new T.PlaneGeometry(A * 2.6, 3.4), mate('#fff', { map: tela(512, 512, (g, w, h) => tablas(g, w, h, 3, ['#c98b57', '#c08050', '#d29762'])) }), 0, .002, 1.7 + .12); antes.rotation.x = -Math.PI / 2;
pon(new T.BoxGeometry(A * 2.6, .012, .035), mate('#3b1f3f'), 0, .004, .12);
// Materiales que cambian de color con el fondo elegido
const luces = [], mCanal = mate('#46264b', { side: T.DoubleSide }), mBorde = mate('#1fa79a'), mLado = mate('#7d3c5a'), mMampara = mate('#ff7d63'), mFoso = mate('#2b1430');
for (const s of [-1, 1]) {
  const c = pon(new T.CylinderGeometry(.135, .135, largoP, 12, 1, true, Math.PI / 2, Math.PI), mCanal, s * (A / 2 + .125), .03, -largoP / 2); c.rotation.x = -Math.PI / 2;
  pon(new T.BoxGeometry(.12, .1, largoP), mBorde, s * (A / 2 + .31), .02, -largoP / 2);
  pon(new T.BoxGeometry(5, .1, largoP + 1.6), mLado, s * (A / 2 + 2.87), -.03, -(largoP + 1.6) / 2);
  pon(new T.BoxGeometry(.08, .95, 1.7), mMampara, s * (A / 2 + F.CANAL + .04), .47, -L - .4); // mamparas junto a los bolos
  pon(new T.PlaneGeometry(6, 5), mLado, s * 3.9, .015, 1.9).rotation.x = -Math.PI / 2;
}
pon(new T.PlaneGeometry(14, 21 - L - 1.6), mLado, 0, .015, -(21 + L + 1.6) / 2).rotation.x = -Math.PI / 2;
pon(new T.PlaneGeometry(1.8, 1.1), new T.MeshBasicMaterial({ color: '#2b1430', fog: false }), 0, .45, -L - 1.55);
pon(new T.PlaneGeometry(40, 60), mFoso, 0, -.75, -20).rotation.x = -Math.PI / 2;
// Lo fijo que comparten todos los sitios y al que Blender también le calcula la luz
// Madera hecha en Blender; mientras llega, o si no llega, se ven las tablas dibujadas
(async () => { try {
  const im = await createImageBitmap(new Blob([Uint8Array.from(atob((await import('./madera.js')).default), c => c.charCodeAt(0))], { type: 'image/webp' })), alto = Math.min(4096, R.capabilities.maxTextureSize);
  const cambia = (m, w, h, f) => { const t = tela(w, h, f); m.map?.dispose(); m.map = t; m.needsUpdate = true; for (const o of decor?.children || []) for (const q of o.children) if (q.material?.map && q.userData.de === m) { q.material.map = t; q.material.needsUpdate = true; } };
  cambia(suelo.material, 1024, alto, (g, w, h) => { for (let i = 0; i < 4; i++) g.drawImage(im, 0, i * h / 4, w, h / 4); flechas(g, w, h); });
  cambia(antes.material, 1024, 1024, (g, w, h) => { const a = w / 2.6; for (let i = 0; i < 3; i++) g.drawImage(im, i * a, 0, a, h * .87), g.drawImage(im, i * a, h * .87, a, h * .87); });
} catch (e) { console.warn('sin madera', e.message); } })();
const base = E.children.filter(o => o.isMesh && o !== suelo && !o.material.isMeshBasicMaterial);
// Toldo de rayas con ondas
const toldo = (c1, c2) => tela(512, 200, (g, w, h) => { const n = 10, a = w / n; for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? c2 : c1; g.fillRect(i * a, 0, a + 1, h - a / 2); g.beginPath(); g.arc(i * a + a / 2, h - a / 2, a / 2, 0, 7); g.fill(); } const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#0000'); q.addColorStop(.75, '#3b1f3f00'); q.addColorStop(1, '#3b1f3f66'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = q; g.fillRect(0, 0, w, h); });
const lona = pon(new T.PlaneGeometry(2.05, .62), mate('#fff', { map: toldo('#ff6b57', '#fff3de'), transparent: true, side: T.DoubleSide }), 0, 1.02, -L + .32); lona.rotation.x = -.5;
// Lo que se ve al fondo. fondos.js trae los dibujos y los objetos de cada sitio
const fondo = pon(new T.PlaneGeometry(22, 22), new T.MeshBasicMaterial({ fog: false }), 0, 4.4, -21);
let puesto = '', decor = null, mueve = null;
function decorado(id) {
  if (!DATOS[id]) id = 'verbena'; if (id === puesto) return; puesto = id; const d = DATOS[id];
  for (const m of base) m.visible = true; luzPista.uK.value = 0;
  if (decor) { E.remove(decor); decor.traverse(o => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.lightMap?.dispose(); m.dispose(); } o.dispose?.(); }); }
  decor = new T.Group(); E.add(decor); luces.length = 0; fondo.material.map?.dispose(); fondo.material.map = tela(1024, 1024, d.cielo); fondo.material.needsUpdate = true;
  if (d.pared) { fondo.scale.setScalar(6.4 / 22); fondo.position.set(0, 3.2, -15.5); } else { fondo.scale.setScalar(1); fondo.position.set(0, 4.4, -21); }
  velo.position.z = fondo.position.z + .4;
  nieblaN.set(d.bruma); hemi.color.set(d.luz[0]); hemi.groundColor.set(d.luz[1]); hemi.intensity = d.luz[2]; sol.color.set(d.sol[0]); sol.intensity = d.sol[1];
  mCanal.color.set(d.canal); mBorde.color.set(d.borde); mMampara.color.set(d.mampara); mFoso.color.set(d.foso); lona.material.map.dispose(); lona.material.map = toldo(...d.lona);
  mLado.map?.dispose(); mLado.map = null; const l = d.lado; mLado.color.set(l.pinta ? '#fff' : l);
  if (l.pinta) { const t = tela(l.tam || 256, l.tam || 256, l.pinta); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...l.rep); if (l.nitido) t.magFilter = T.NearestFilter; mLado.map = t; } mLado.needsUpdate = true;
  mueve = conSemilla(id, () => d.monta({ T, g: decor, pon, mate, tela, luces, L })) || null; mueve?.(0); for (const l of luces) if (!l.userData.hdr) { l.userData.hdr = true; l.material.color.multiplyScalar(2.1); }
  const mio = decor; hornea(T, id, base, decor).then(h => { if (!h) return; if (decor !== mio) return h.tex.dispose(); for (const m of h.tapa) m.visible = false; mio.add(h.grupo); luzPista.uL.value = h.tex; luzPista.uM.value.set(...h.pista.k.flat()).transpose(); luzPista.uK.value = h.max / h.pista.ref; reflejos(); }).catch(() => {}); reflejos();
  aire.material.color.set(AIRE[id]); tono(); const te = $('telon'); te.style.setProperty('--c', d.bruma); if (!calma) te.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: 650, easing: 'ease-out' });
}
// Cortina de niebla delante del pueblo
const velo = pon(new T.PlaneGeometry(24, 24), new T.MeshBasicMaterial({ color: '#d9cfd8', transparent: true, opacity: 0, fog: false }), 0, 4.4, -20.5); velo.visible = false;
// Bolos y bola, con su reflejo y su sombra
// Medidas reglamentarias de un bolo: altura y diámetro en pulgadas
const perfil = [[0, 0], [0, 1.9], [.06, 2.03], [.75, 2.83], [2.25, 3.91], [3.375, 4.51], [4.5, 4.77], [5.875, 4.56], [7.25, 3.7], [8.625, 2.47], [9.375, 1.97], [10, 1.8], [10.875, 1.87], [11.75, 2.09], [12.625, 2.41], [13.5, 2.55], [14.1, 2.44], [14.55, 1.95], [14.85, 1.2], [14.97, .5], [15, 0]].map(([h, d]) => new T.Vector2(d * .0127, h * .0254));
const pielBolo = tela(512, 1024, (g, w, h) => {
  const y = v => h * (1 - v / .381); g.fillStyle = '#fdf8ec'; g.fillRect(0, 0, w, h);
  const q = g.createLinearGradient(0, y(.1), 0, h); q.addColorStop(0, '#e9dcc000'); q.addColorStop(1, '#d9c7a4aa'); g.fillStyle = q; g.fillRect(0, y(.1), w, h);
  for (const [a, b] of [[.232, .247], [.256, .271]]) { g.fillStyle = '#128a80'; g.fillRect(0, y(b), w, y(a) - y(b)); g.fillStyle = '#0b625b'; g.fillRect(0, y(a) - 3, w, 3); g.fillRect(0, y(b), w, 3); }
  for (const c of [w * .25, w * .75]) { g.fillStyle = '#ff6b57'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, k = i % 2 ? 20 : 46; g.lineTo(c + Math.sin(a) * k, y(.125) - Math.cos(a) * k * 1.05); } g.fill(); }
  for (let i = 0; i < 46; i++) { g.strokeStyle = `rgba(96,78,60,${Math.random() * .16})`; g.lineWidth = 1 + Math.random() * 2; const x = Math.random() * w, v = y(.06 + Math.random() * .1), a = Math.random() * 6; g.beginPath(); g.moveTo(x, v); g.lineTo(x + Math.cos(a) * 26, v + Math.sin(a) * 26); g.stroke(); } // marcas de uso
  g.fillStyle = '#5d5560'; g.fillRect(0, y(.007), w, h);
});
const curva = new T.SplineCurve(perfil).getPoints(72), geoB = new T.LatheGeometry(curva, 40);
{ const p = geoB.attributes.position, u = geoB.attributes.uv; for (let i = 0; i < p.count; i++) u.setY(i, p.getY(i) / .381); geoB.translate(0, -F.CG, 0); }
// Reflejos: un cielo sencillo con lámparas, para que el barniz de los bolos y la bola brille como el de verdad
let entorno = null; try {
  const e = new T.Scene(), bola = new T.Mesh(new T.SphereGeometry(10, 24, 16), new T.MeshBasicMaterial({ side: T.BackSide, map: tela(64, 128, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#8a6a9a'); q.addColorStop(.45, '#ffb08a'); q.addColorStop(.55, '#a56a52'); q.addColorStop(1, '#6d4530'); g.fillStyle = q; g.fillRect(0, 0, w, h); }) })); e.add(bola);
  for (const [x, y, z, a, b] of [[-3, 6, 3, 1.6, 4], [3, 6, 3, 1.6, 4], [0, 5, -6, 5, 1], [-7, 2, 0, .6, 3], [7, 2, 0, .6, 3]]) { const l = new T.Mesh(new T.BoxGeometry(a, .1, b), new T.MeshBasicMaterial({ color: new T.Color('#fff2d8').multiplyScalar(7) })); l.position.set(x, y, z); l.lookAt(0, 0, 0); l.rotateX(Math.PI / 2); e.add(l); }
  const pm = new T.PMREMGenerator(R); entorno = pm.fromScene(e, .02).texture; pm.dispose();
} catch (e) { console.warn('sin reflejos', e); }
const matB = new T.MeshPhysicalMaterial({ map: pielBolo, roughness: .42, envMap: entorno, envMapIntensity: .55, clearcoat: 1, clearcoatRoughness: .07 }), matB2 = new T.MeshLambertMaterial({ map: pielBolo });
const sombraT = tela(64, 64, g => { const q = g.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, '#2b1430cc'); q.addColorStop(1, '#2b143000'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
const matS = new T.MeshBasicMaterial({ map: sombraT, transparent: true, depthWrite: false });
const sombra = s => { const m = pon(new T.PlaneGeometry(s, s), matS, 0, .004, 0); m.rotation.x = -Math.PI / 2; return m; };
const espejo = new T.Group(); espejo.scale.y = -1; E.add(espejo);
const vB = F.SITIOS.map(() => ({ a: pon(geoB, matB, 0, 0, 0), b: pon(geoB, matB2, 0, 0, 0, espejo), s: sombra(.2) }));
const matBola = new T.MeshPhysicalMaterial({ roughness: .34, envMap: entorno, envMapIntensity: .3, clearcoat: 1, clearcoatRoughness: .03 }), geoBola = new T.SphereGeometry(F.RB, 48, 32);
// La bola y los bolos reflejan el sitio de verdad en el que están
let pmrem = null, reflejo = null; const focos = new T.Group(); for (const [x, y, z, a, b] of [[-2.4, 5, 2, 1.2, 4], [2.4, 5, 2, 1.2, 4], [0, 5, -7, 4, .8]]) { const l = new T.Mesh(new T.BoxGeometry(a, .1, b), new T.MeshBasicMaterial({ color: new T.Color('#fff2d8').multiplyScalar(6), fog: false })); l.position.set(x, y, z); focos.add(l); }
function reflejos() {
  if (!entorno) return; const ve = [vBola, vBola2, espejo, suelo, sBola, ...vB.flatMap(v => [v.a, v.s])], ant = ve.map(o => o.visible), fo = E.background; try {
    pmrem ||= new T.PMREMGenerator(R); for (const o of ve) o.visible = false; suelo.visible = true; E.add(focos); E.background = hemi.color.clone().multiplyScalar(.8); E.position.set(0, -.5, 6); const t = pmrem.fromScene(E, .02, .05, 60);
    reflejo?.dispose(); reflejo = t; matB.envMap = matBola.envMap = t.texture; matB.envMapIntensity = .7; matBola.envMapIntensity = .5; } catch (e) { console.warn('sin reflejos del sitio', e.message); }
  E.position.set(0, 0, 0); E.background = fo; E.remove(focos); ve.forEach((o, i) => { o.visible = ant[i]; }); R.setRenderTarget(null);
}
const pieles = new Map();
function pielDe(d, i) { const k = d + i; if (!pieles.has(k)) { const t = new T.CanvasTexture(piel(d, COLORES[i])); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; pieles.set(k, t); } return pieles.get(k); }
const vBola = pon(geoBola, matBola, 0, F.RB, 0), vBola2 = pon(geoBola, matBola, 0, F.RB, 0, espejo), sBola = sombra(.36);
const colorBola = i => { colorAct = i; matBola.map = pielDe(G?.jug[i]?.dib || elegida || 'ola', i); matBola.needsUpdate = true; };

// Sombras de verdad solo en la zona de los bolos
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
const foco = new T.DirectionalLight('#ffe6c0', 1.1); foco.position.set(-.9, 3, -L + 2); foco.target.position.set(0, 0, -L - .4); foco.castShadow = true; foco.shadow.mapSize.set(1024, 1024); foco.shadow.bias = -.0015; foco.shadow.normalBias = .006;
Object.assign(foco.shadow.camera, { left: -1.1, right: 1.1, top: 1.4, bottom: -1.4, near: .5, far: 6 }); E.add(foco, foco.target); suelo.receiveShadow = true; for (const v of vB) { v.a.castShadow = v.a.receiveShadow = true; } vBola.castShadow = true;
// Barra de la máquina que barre los bolos caídos
const barra = new T.Group(); pon(new T.BoxGeometry(A + .44, .2, .05), mate('#fff3de'), 0, 0, 0, barra); for (let i = -3; i <= 3; i += 2) pon(new T.BoxGeometry(.2, .2, .054), mate('#ff6b57'), i * .21, 0, 0, barra); barra.visible = false; E.add(barra);
// Estela de la bola
const estela = pon(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: tela(32, 128, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#fff'); q.addColorStop(1, '#fff0'); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w * .7, h); g.lineTo(w * .3, h); g.fill(); }), transparent: true, depthWrite: false, blending: T.AdditiveBlending }), 0, .006, 0); estela.rotation.x = -Math.PI / 2; estela.visible = false;
// Chispas y confeti
const NP = 420, motas = Array.from({ length: NP }, () => ({ v: 0 })), polvo = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ side: T.DoubleSide, fog: false }), NP), ob = new T.Object3D(), tinte = new T.Color(); let iP = 0; polvo.frustumCulled = false; E.add(polvo);
function mota(x, y, z, vx, vy, vz, tam, vida, color, papel, luz = 1) { const m = motas[iP]; Object.assign(m, { x, y, z, vx, vy, vz, tam, v: vida, vida, papel, g: azar(0, 6), h: azar(-9, 9) }); polvo.setColorAt(iP, tinte.set(color).multiplyScalar(luz)); polvo.instanceColor.needsUpdate = true; iP = (iP + 1) % NP; }
function chispas(x, z, n) { if (!calma) for (let i = 0; i < n; i++) mota(x, .12, z, azar(-1.8, 1.8), azar(.6, 2.8), azar(-1.6, 1.4), azar(.008, .018), azar(.3, .6), ['#fff3de', '#ffd98a', '#ffb07a'][i % 3], false, 2.4); }
function confeti() { if (!calma) for (let i = 0; i < 130; i++) mota(azar(-.9, .9), azar(.9, 1.5), -L + azar(.2, 1.4), azar(-.7, .7), azar(.3, 2), azar(-.3, 1.3), azar(.02, .04), azar(1.8, 3), COLORES[i % 5], true); }
function dibujaMotas(dt) {
  motas.forEach((m, i) => { ob.scale.setScalar(0); if (m.v > 0) { m.v -= dt; m.vy -= (m.papel ? 2.2 : 9) * dt; if (m.papel) { const k = 1 - 1.6 * dt; m.vx *= k; m.vy *= k; m.vz *= k; } m.x += m.vx * dt; m.y = Math.max(.01, m.y + m.vy * dt); m.z += m.vz * dt; m.g += m.h * dt; ob.position.set(m.x, m.y, m.z); ob.rotation.set(m.g, m.g * .7, m.g * .4); const e = m.tam * Math.min(1, m.v / m.vida * 3); ob.scale.set(e, e * (m.papel ? .6 : 1), 1); } ob.updateMatrix(); polvo.setMatrixAt(i, ob.matrix); }); polvo.instanceMatrix.needsUpdate = true;
}

// ---------- Efectos de imagen ----------
// 2 = todo, 1 = sin suavizado extra, 0 = nada. Baja solo si el móvil no llega
let calidad = lee('efectos') === 'pocos' ? 0 : 2, post = null; const V = { radial: 0, prisma: 0, flash: 0 };
function ponEfectos() { post?.fuera(); post = null; if (calidad) try { post = creaEfectos(T, R, calidad > 1 ? 4 : 0); talla(); tono(); } catch (e) { calidad = 0; console.warn('sin efectos de imagen', e.message); } }
if (R.debug) R.debug.onShaderError = (gl, p, v, f) => { console.warn('efectos apagados', gl.getShaderInfoLog(v), gl.getShaderInfoLog(f)); if (post) { post = null; calidad = 0; R.setRenderTarget(null); } };
// Cada sitio tiene su propio color de imagen
const TONOS = { verbena: [1.04, .98, 1.02, 1.06, 1.07], tailandia: [1.03, 1, .96, 1.04, 1.05], auckland: [.98, 1.01, 1.04, 1, 1.05], desierto: [1.03, 1, .95, 1, 1.08], dunas: [1.03, 1, .97, 1.06, 1.12], zapateria: [1.03, 1, .97, 1.08, 1.04], maquinas: [.96, 1.01, 1.05, 1.02, 1.1], bloques: [1.02, 1, 1, .98, 1.05] };
function tono() { if (!post) return; const [a, b, c, s, k] = TONOS[puesto] || TONOS.verbena; post.v.tinte.value.set(a, b, c); post.v.sat.value = s; post.v.cont.value = k; }
// Onda en el suelo donde golpea la bola, y destello de luz
const ondaT = tela(128, 128, g => { const q = g.createRadialGradient(64, 64, 34, 64, 64, 63); q.addColorStop(0, '#fff0'); q.addColorStop(.72, '#ffffffcc'); q.addColorStop(1, '#fff0'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }), ondas = Array.from({ length: 4 }, () => { const m = pon(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: ondaT, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }), 0, .012, 0); m.rotation.x = -Math.PI / 2; m.visible = false; m.userData = { v: 0, tam: 1 }; return m; }); let iO = 0;
const chispazo = new T.PointLight('#ffd9a0', 0, 5, 1.6); E.add(chispazo);
function onda(x, z, tam, color) { if (calma) return; const m = ondas[iO++ % 4]; m.position.set(x, .012, z); m.userData.v = 1; m.userData.tam = tam; m.material.color.set(color); m.visible = true; }
function polvareda(x, z, n, f = 1) { if (!calma) for (let i = 0; i < n; i++) { const a = azar(0, 6.28), v = azar(.3, 1.1) * f; mota(x, .04, z, Math.cos(a) * v, azar(.1, .5) * f, Math.sin(a) * v, azar(.02, .045), azar(.5, 1), ['#d9c3a0', '#efe0c4', '#c4a882'][i % 3], true); } }
let congela = 0, tiron = 0, castillo = 0, intro = 0;
function fuegos() { const x = azar(-1.7, 1.7), y = azar(2.1, 3.7), z = -L - azar(.4, 1.6), c = uno2(COLORES); for (let i = 0; i < 34; i++) { const a = azar(0, 6.28), b = Math.acos(azar(-1, 1)), v = azar(1.5, 2.1); mota(x, y, z, Math.sin(b) * Math.cos(a) * v, Math.cos(b) * v, Math.sin(b) * Math.sin(a) * v, azar(.025, .05), azar(.8, 1.4), i % 4 ? c : '#fff3c4', true, 3); } if (ac) { suena(golpeB, .22, azar(1.4, 1.9), x * .4); suena(palmas, .1, 2.4, x * .4); } }
const uno2 = l => l[Math.random() * l.length | 0];
// Motas que flotan en el aire de cada sitio
const AIRE = { verbena: '#ffd98a', tailandia: '#ffe7b0', auckland: '#ffffff', desierto: '#fff0cc', dunas: '#fff0cc', zapateria: '#fff6ea', maquinas: '#dff1fb', bloques: '#eaffd0' }, aireN = 70, aireP = new Float32Array(aireN * 3).map((_, i) => i % 3 === 0 ? azar(-2.4, 2.4) : i % 3 === 1 ? azar(.1, 2.6) : azar(-13, 1)), aireG = new T.BufferGeometry(); aireG.setAttribute('position', new T.BufferAttribute(aireP, 3));
const aire = new T.Points(aireG, new T.PointsMaterial({ size: .028, transparent: true, opacity: .6, depthWrite: false, blending: T.AdditiveBlending, map: tela(32, 32, g => { const q = g.createRadialGradient(16, 16, 1, 16, 16, 16); q.addColorStop(0, '#fff'); q.addColorStop(1, '#fff0'); g.fillStyle = q; g.fillRect(0, 0, 32, 32); }) })); aire.frustumCulled = false; if (!calma) E.add(aire);
function espectaculo(dt, t) {
  for (const m of ondas) if (m.visible) { const u = m.userData; u.v -= dt * 2.1; if (u.v <= 0) { m.visible = false; continue; } m.scale.setScalar(.15 + (1 - u.v * u.v) * u.tam); m.material.opacity = u.v * .8; }
  chispazo.intensity *= Math.exp(-dt * 9); tiron *= Math.exp(-dt * 6.5); V.flash *= Math.exp(-dt * 10); V.prisma *= Math.exp(-dt * 5);
  const b = w.bola, rapido = fase === 'rodando' && b?.vivo && b.z < 0 && !w.contacto ? mete((Math.abs(b.vz) - 6.6) / 5.5, 0, 1) : 0; V.radial += ((calma ? 0 : rapido * .17) - V.radial) * (1 - Math.exp(-dt * 7));
  if (castillo > 0 && !calma) { const a = castillo; castillo -= dt; if ((a * 2.6 | 0) !== (castillo * 2.6 | 0)) fuegos(); }
  if (b?.vivo && !calma && fase === 'rodando' && tFuerza > .8 && b.z > F.FIN && !w.canal) for (let i = 0; i < 3; i++) mota(b.x + azar(-.05, .05), b.y + azar(-.05, .07), b.z + .06, azar(-.25, .25), azar(.2, .9), azar(-.4, .6), azar(.025, .06), azar(.18, .4), ['#ff6a14', '#ff8f1f', '#ff4a12'][i % 3], true, 1.7); // va ardiendo
  for (let i = 0; i < aireN; i++) { aireP[i * 3] += Math.sin(t * .5 + i) * dt * .09 + (evVis?.t === 'viento' ? evVis.v * dt * 2.4 : 0); aireP[i * 3 + 1] += Math.sin(t * .7 + i * 2.1) * dt * .06; if (Math.abs(aireP[i * 3]) > 2.6) aireP[i * 3] *= -.98; } aireG.attributes.position.needsUpdate = true;
  if (post) { post.v.t.value = t % 10; post.v.radial.value = V.radial; post.v.prisma.value = V.prisma; post.v.flash.value = V.flash; }
}
let tFuerza = 0;

// ---------- Estado del tiro ----------
const ZI = .85; // donde espera la bola
let w = F.mundo(1023), bx = 0, bz = ZI, camZ = 0, acc = 0, espera = 0, sube = 1, tFase = 0;
let ritmo = 1, lento = 0, sacude = 0, fiesta = 0, agarre = 0, vbx = 0, vbz = 0, recoge = -1;
const eje = new T.Vector3(), q1 = new T.Quaternion(), q2 = new T.Quaternion();
// Se guarda la posición anterior de cada cuerpo y se dibuja el punto intermedio exacto: movimiento liso a cualquier velocidad
const marca0 = o => { o.x0 = o.x; o.y0 = o.y; o.z0 = o.z; o.a0 = o.qx; o.b0 = o.qy; o.c0 = o.qz; o.d0 = o.qw; };
const P = { x: 0, y: 0, z: 0 };
function entre(o) { const k = fase === 'rodando' ? Math.min(1, acc / F.PASO) : 1; P.x = o.x0 + (o.x - o.x0) * k; P.y = o.y0 + (o.y - o.y0) * k; P.z = o.z0 + (o.z - o.z0) * k; q1.set(o.a0, o.b0, o.c0, o.d0).slerp(q2.set(o.qx, o.qy, o.qz, o.qw), k); return P; }
const suave = t => t * t * (3 - 2 * t);
function dibujaBolos() {
  const baja = (1 - suave(sube)) * 1.05, sub = recoge >= 0 ? suave(Math.min(1, recoge / .5)) * 1.05 : 0;
  w.bolos.forEach((p, i) => {
    const v = vB[i], pie = F.dePie(p); entre(p); const x = P.x, y = P.y + baja + (pie ? sub : 0) + (i === cogido ? .09 : 0), z = P.z; v.a.visible = p.vivo; v.b.visible = p.vivo && y > -.02 && Math.abs(x) < A / 2 && z > F.FIN; v.s.visible = p.vivo && z > F.FIN && y > 0 && y < .3 && Math.abs(x) < A / 2;
    if (!p.vivo) return;
    for (const m of [v.a, v.b]) { m.position.set(x, y, z); m.quaternion.copy(q1); }
    v.s.position.set(x, .004, z); v.s.scale.setScalar(p.ay > .7 ? 1 : 1.5);
  });
  R.shadowMap.needsUpdate = true;
}
function dibujaBola(dt) {
  const b = w.bola; let x = bx, y = F.RB, z = bz; if (b) { entre(b); x = P.x; y = P.y; z = P.z; vBola.quaternion.copy(q1).multiply(gBola); }
  else if (dt) { // en la mano: rueda hacia donde la llevas
    const dx = bx - xAnt, dz = bz - zAnt, d = Math.hypot(dx, dz); if (d > 1e-6) gBola.premultiply(q1.setFromAxisAngle(eje.set(dz / d, 0, -dx / d), d / F.RB)); vBola.quaternion.copy(gBola); xAnt = bx; zAnt = bz;
  }
  const v = b ? b.vivo : fase !== 'cargando', alto = Math.max(0, y - F.RB); y += agarre * .03;
  vBola.visible = v; vBola2.visible = sBola.visible = v && (z > F.FALTA || Math.abs(x) < A / 2) && z > F.FIN;
  vBola.position.set(x, y, z); vBola2.position.copy(vBola.position); vBola2.quaternion.copy(vBola.quaternion); if (z > F.FALTA) vBola2.visible = false; sBola.position.set(x + .02 + alto * .25, .005, z + .02); sBola.scale.setScalar(1 + agarre * .2 + alto * 1.6);
  zona.material.opacity += ((fase === 'apuntar' ? .3 + agarre * .3 : 0) - zona.material.opacity) * Math.min(1, dt * 8); zona.visible = zona.material.opacity > .01;
  const vel = b?.vivo && !w.canal && alto < .03 ? Math.abs(b.vz) : 0, l = Math.min(1.5, b ? F.FALTA - z : 0, vel * .16); estela.visible = l > .05 && z > F.FIN; if (estela.visible) { estela.scale.set(.17, l, 1); estela.position.set(x - b.vx / vel * l / 2, .006, z + l / 2); estela.material.color.set(COLORES[colorAct]).multiplyScalar(.55); }
}
// Marca en el suelo de la zona por la que se puede mover la bola
const zona = pon(new T.PlaneGeometry(F.ZONA.x * 2 + .3, F.ZONA.z1 - F.ZONA.z0 + .3), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, map: tela(256, 256, (g, w, h) => { g.strokeStyle = '#fff3de'; g.lineWidth = 5; g.fillStyle = '#fff3de38'; g.beginPath(); g.roundRect ? g.roundRect(6, 6, w - 12, h - 12, 34) : g.rect(6, 6, w - 12, h - 12); g.fill(); g.stroke(); }) }), 0, .0035, (F.ZONA.z0 + F.ZONA.z1) / 2); zona.rotation.x = -Math.PI / 2;
let xAnt = 0, zAnt = ZI, colorAct = 0; const frente = new T.Quaternion().setFromEuler(new T.Euler(-.42, 0, 0)), gBola = frente.clone(); // el dibujo empieza mirando a quien tira
function talla() {
  const w = lienzo.clientWidth, h = lienzo.clientHeight; if (!w || !h) return;
  R.setSize(w, h, false); if (post) { const k = R.getPixelRatio(); post.talla(Math.round(w * k), Math.round(h * k)); } cam.aspect = w / h; cam.fov = Math.min(66, Math.max(50, 50 + (.56 - cam.aspect) * 60)); cam.updateProjectionMatrix();
}
const ro = new ResizeObserver(talla); ro.observe(lienzo); talla(); ponEfectos();

// ---------- Marcador ----------
function tira(i) {
  const t = crea('div', undefined, 'tira'), ts = G.jug[i].tiros, k = actual(ts, G.n);
  cuadros(ts, G.n).forEach((c, j) => { const d = crea('div', undefined, j === k && G.turno === i ? 'a' : ''); d.append(crea('i', j + 1), crea('b', c.marcas.join(j === G.n - 1 ? '' : ' ')), crea('u', c.total ?? '')); t.append(d); });
  if (G.n === 10) t.style.gridTemplateColumns = 'repeat(9,minmax(0,1fr)) minmax(0,1.35fr)';
  return t;
}
function hud() {
  const juega = G && G.fase !== 'sala', activo = !G ? -1 : G.fase === 'juego' ? G.turno : G.fase === 'colocar' ? G.colocador : -1;
  const ch = $('chips'), fj = juega ? G.jug : []; if (ch.children.length !== fj.length) ch.replaceChildren(...fj.map((_, i) => { const d = crea('div'); d.style.setProperty('--c', COLORES[i]); d.append(crea('span'), crea('span', undefined, 'num')); return d; }));
  fj.forEach((j, i) => { const d = ch.children[i], [a, b] = d.children, p = String(total(j.tiros, G.n)); d.className = (i === activo ? 'ya' : '') + (j.con !== false && !j.fuera ? '' : ' no'); a.textContent = esYo(i) ? 'Tú' : j.nombre; if (b.textContent !== p) { const sube = b.textContent !== '' && +p > +b.textContent; b.textContent = p; b.className = 'num'; if (sube) { void b.offsetWidth; b.className = 'num sube'; } } });
  if (activo >= 0) {
    const j = G.jug[activo], pone = G.fase === 'colocar', c = Math.min(G.n - 1, actual(j.tiros, G.n));
    $('info').textContent = `${pone ? (esYo(activo) ? 'Coloca los bolos' : j.nombre + ' coloca los bolos') : esYo(activo) ? 'Te toca' : 'Tira ' + j.nombre}. ${pone ? 'Ronda' : 'Cuadro'} ${c + 1} de ${G.n}`;
    $('saltar').textContent = `${j.nombre} no está. Seguir sin esperar`; ver('saltar', yo >= 0 && j.ausente && activo !== yo && (fase === 'mirar' || fase === 'esperar'));
  } else ver('saltar', false);
  $('sonido').textContent = 'Sonido: ' + (mudo ? 'no' : 'sí'); ver('bajo', activo >= 0 && fase !== 'colocar'); ver('reacciones', activo >= 0 && ['mirar', 'rodando', 'resultado', 'esperar'].includes(fase) && (CASA || fase !== 'esperar'));
  if (G?.fase === 'fin' && fase === 'fin') ver('mSeguir', yo >= 0);
}
function abreMarcador(fin) {
  $('mLista').replaceChildren(...G.jug.map((j, i) => ({ i, p: total(j.tiros, G.n) })).sort((a, b) => fin ? b.p - a.p : 0).map(({ i, p }) => { const d = crea('div', undefined, 'jug'), l = crea('p'); d.style.setProperty('--c', COLORES[i]); l.append(crea('span', nombre(i) + (esYo(i) ? ' (tú)' : '')), crea('b', p + ' puntos')); d.append(l, tira(i)); return d; }));
  $('mTitulo').textContent = 'Marcador'; ver('mTexto', fin);
  if (fin) {
    const v = G.jug.filter(j => !j.fuera), m = Math.max(...v.map(j => total(j.tiros, G.n))), g = v.filter(j => total(j.tiros, G.n) === m).map(j => j.nombre);
    $('mTitulo').textContent = g.length > 1 ? '¡Empate!' : G.jug.length > 1 ? `¡Gana ${g[0]}!` : '¡Partida terminada!'; $('mTexto').textContent = g.length > 1 ? `${g.join(' y ')} con ${m} puntos` : `${m} puntos`;
  }
  $('mSeguir').textContent = fin ? 'Jugar la revancha' : 'Volver a la pista'; $('mNueva').textContent = fin ? 'Volver a la sala' : 'Terminar esta partida'; confirma = false; if ($('marcador').hidden && !calma) { const m = $('mLista'); m.classList?.add('entra'); setTimeout(() => m.classList?.remove('entra'), 900); } ver('mSeguir', true); ver('mNueva', !CASA || yo >= 0 || !G.jug.some(j => j.con)); ver('marcador', true);
}

// ---------- Sala ----------
let salaK = '';
function sala() {
  const k = JSON.stringify([G.jug.map(j => [j.nombre, j.dib, j.con]), G.modo, G.sorpresas, G.n, G.fondo, G.fondoDe, G.dir, yo, hayCaras(), elegida, calidad > 0]); if (k === salaK) return; salaK = k; $('efA').setAttribute('aria-pressed', calidad > 0); $('efM').setAttribute('aria-pressed', !calidad);
  const dentro = CASA ? yo >= 0 : G.jug.length > 0, lleno = G.jug.length >= 5; ver('entrar', CASA ? !dentro : !lleno); ver('dentro', dentro); ver('invita', CASA && !SALA); ver('compartir', !!SALA); ver('portada', false);
  $('dir').textContent = G.dir || location.host; ver('elige', CASA ? dentro || !lleno : !lleno); pintaBolas(); colorBola(Math.max(0, yo));
  $('gente').replaceChildren(...G.jug.map((j, i) => { const f = crea('div', undefined, 'fila b' + (j.con === false ? ' no' : '')); f.style.setProperty('--c', COLORES[i]); f.append(mini(j.dib, COLORES[i], 88), crea('span', j.nombre + (esYo(i) ? ' (tú)' : ''))); if (!CASA) { const b = crea('button', 'Quitar', 'sec quita'); b.onclick = () => accion('salir', { i }); f.append(b); } return f; }));
  $('estado').textContent = CASA ? (G.jug.length ? `${G.jug.length} de 5 en la bolera` : 'Todavía no ha entrado nadie') : G.jug.length ? 'Os vais pasando este móvil' : 'De 1 a 5 jugadores en este móvil';
  $('entra').disabled = lleno; $('entra').textContent = CASA ? (lleno ? 'Ya sois cinco' : 'Entrar') : 'Añadir jugador'; $('entra').className = dentro ? 'sec' : 'ok'; $('jugar').textContent = CASA ? 'Empezar con los que estamos' : '¡A jugar!'; ver('salir', CASA);
  const med = G.modo === 'medida'; $('mCla').setAttribute('aria-pressed', !med); $('mMed').setAttribute('aria-pressed', med); ver('mTex', med);
  const fo = DATOS[G.fondo] ? G.fondo : 'verbena'; pintaMinis(); [...$('fondos').children].forEach((b, i) => b.setAttribute('aria-pressed', FONDOS[i] === fo)); $('fTex').textContent = `Fondo: ${DATOS[fo].nombre}` + (CASA && G.fondoDe ? `. Lo ha elegido ${G.fondoDe}` : '');
  $('evSi').setAttribute('aria-pressed', G.sorpresas !== false); $('evNo').setAttribute('aria-pressed', G.sorpresas === false);
  $('p5').setAttribute('aria-pressed', G.n === 5); $('p10').setAttribute('aria-pressed', G.n === 10);
}

let hechas = '';
// Botones para elegir bola. Hay que elegir una antes de entrar; dentro de la sala se puede cambiar
function pintaBolas() {
  const l = hayCaras() ? BOLAS : DIBUJOS, i = CASA && yo >= 0 ? yo : Math.min(4, G.jug.length), mia = CASA && yo >= 0 ? G.jug[yo].dib : elegida, k = l.length + '-' + i;
  if (k !== hechas) { hechas = k; $('bolas').replaceChildren(...l.map(d => { const b = crea('button'); b.append(mini(d, COLORES[i])); b.setAttribute('aria-label', NOMBRES[d]); b.onclick = () => { audio(); if (ac) suena(golpeB, .18, 1.5); vibra(8); elegida = d; if (CASA && yo >= 0) accion('bola', { dib: d }); else { pintaBolas(); colorBola(i); } }; return b; })); }
  [...$('bolas').children].forEach((b, n) => b.setAttribute('aria-pressed', l[n] === mia)); $('bTex').textContent = mia ? `Tu bola: ${NOMBRES[mia]}` : 'Elige tu bola'; if (mia) $('bTex').className = '';
}
let minis = false;
function pintaMinis() { // una foto pequeña de cada fondo
  if (minis) return; minis = true; $('fondos').append(...FONDOS.map(f => {
    const b = crea('button'), c = crea('canvas'); c.width = 188; c.height = 132; const g = c.getContext('2d'), d = DATOS[f], e = d.pared ? 188 / 1024 : 300 / 1024; g.save(); g.scale(e, e); g.translate(d.pared ? 0 : -200, d.pared ? -190 : -275); d.cielo(g, 1024, 1024); g.restore();
    b.append(c, crea('span', d.nombre)); b.onclick = () => { audio(); if (ac) suena(maderas[2], .16, 1.1); accion('fondo', { fondo: f }); }; return b;
  }));
}

// ---------- Reacciones ----------
const REAC = [['👏', 'Aplaudir'], ['😂', 'Reír'], ['😱', '¡Uuuh!'], ['👎', 'Abuchear'], ['🔥', '¡Qué tiro!']]; let reacT = 0, reacS = 0;
$('reacciones').append(...REAC.map(([e, n], i) => { const b = crea('button', e); b.setAttribute('aria-label', n); b.onclick = () => { const a = Date.now(); if (a - reacT < 350) return; reacT = a; audio(); vibra(10); reacciona(i, CASA ? yo : -1, true); accion('reac', { t: i }); }; return b; }));
function reacciona(i, de, mia) {
  const v = $('vuelan'), d = crea('div', REAC[i][0]), j = G?.jug[de]; d.style.left = azar(14, 86) + '%'; d.style.setProperty('--d', azar(-40, 40) + 'px'); d.style.setProperty('--c', j ? COLORES[de] : '#fff3de');
  if (CASA) d.append(crea('span', mia ? 'Tú' : j ? j.nombre : 'Público')); if (v.children.length > 13) v.children[0].remove(); v.append(d); setTimeout(() => d.remove(), 2300); sonidoReac(i);
}
function sonidoReac(i) {
  const a = Date.now(); if (!ac || mudo || a - reacS < 130) return; reacS = a;
  if (i === 0) suena(palmas, .3, azar(.94, 1.08)); else if (i === 1) for (let k = 0; k < 5; k++) nota(430 - k * 28, .11, .09, 'triangle', k * .12, 330 - k * 24); else if (i === 2) nota(300, .8, .1, 'sine', 0, 760); else if (i === 3) { nota(170, .8, .045, 'sawtooth', 0, 105); nota(176, .8, .04, 'sawtooth', .03, 110); } else { nota(392, .2, .09); nota(587, .2, .09, 'triangle', .08); nota(784, .4, .1, 'triangle', .16); }
}

// ---------- Turnos ----------
let confirma = false, bxVe = 0, bzVe = ZI, previsto = false; // previsto: mi tiro ya rueda y aún no ha contestado el ordenador
function prepara(mask, sitios) { w = F.mundo(mask, null, sitios); w.bolos.forEach(marca0); bx = bxVe = agarre = vbx = vbz = 0; bz = bzVe = ZI; xAnt = bx; zAnt = bz; gBola.copy(frente); dedo = null; previsto = false; sube = calma ? 1 : 0; recoge = -1; barra.visible = false; ritmo = 1; lento = 0; ver('cinta', false); ver('pop', false); }
// ---------- Eventos sorpresa ----------
const TEXTO = {
  viento: v => ['¡Viento!', `Sopla ${Math.abs(v) > .78 ? 'fuerte ' : ''}hacia la ${v > 0 ? 'derecha' : 'izquierda'}. Apunta al otro lado`, `Viento ${v > 0 ? 'hacia la derecha' : 'hacia la izquierda'}`],
  hielo: () => ['¡Pista helada!', 'La bola patina: el efecto casi no agarra', 'Pista helada'], luna: () => ['¡Gravedad lunar!', 'Todo pesa muy poco y vuela mucho', 'Gravedad lunar'],
  plomo: () => ['¡Bola de plomo!', 'Pesa el doble y arrasa con lo que toca', 'Bola de plomo'], pluma: () => ['¡Bola pluma!', 'Pesa muy poco y los bolos la desvían', 'Bola pluma'],
  terremoto: () => ['¡Terremoto!', 'La pista tiembla y la bola va haciendo eses', 'Terremoto'], niebla: () => ['¡Niebla!', 'No verás los bolos hasta que estés cerca', 'Niebla'] };
let anunciado = '', rAnuncio, evVis = null, bruma = 0, prisa = 0;
const nieblaG = new T.Color('#d9cfd8'), hielo = new T.Color('#bfe9ff'), blanco = new T.Color('#fff'), tonoBola = new T.Color('#cfcfcf'), plomo = new T.Color('#8d8a99');
function muestraEvento() {
  const e = (G.fase === 'juego' || G.fase === 'colocar') && F.evento(G.evento); evVis = e || null; ver('evento', e); if (!e) return ver('anuncio', false);
  const [n, d, c] = TEXTO[e.t](e.v), k = G.partida + '-' + G.rondaEv; $('evento').textContent = c; if (k === anunciado) return; anunciado = k;
  $('aNombre').textContent = n; $('aTexto').textContent = d; ver('pop', false); ver('anuncio', true); clearTimeout(rAnuncio); rAnuncio = setTimeout(() => ver('anuncio', false), 2600); musica([392, 494, 587, 784]); vibra([25, 40, 25]); if (e.t === 'terremoto') sacude = .8;
}
function ambiente(dt) {
  const t = evVis?.t, k = 1 - Math.exp(-dt * 3), cerca = fase === 'colocar' || fase === 'esperar'; bruma += ((t === 'niebla' && !cerca ? 1 : 0) - bruma) * k;
  E.fog.color.copy(nieblaN).lerp(nieblaG, bruma); E.fog.near = 12 - 10 * bruma; E.fog.far = 34 - 25.5 * bruma; velo.material.opacity = bruma; velo.visible = bruma > .02;
  suelo.material.color.lerp(t === 'hielo' ? hielo : blanco, k); suelo.material.opacity += ((t === 'hielo' ? .72 : .86) - suelo.material.opacity) * k; matBola.color.copy(t === 'plomo' ? plomo : tonoBola);
  if (t === 'terremoto' && (fase === 'apuntar' || fase === 'mirar' || fase === 'rodando')) sacude = Math.max(sacude, .3);
  if (t === 'viento' && !calma && (prisa -= dt) < 0) { prisa = .035; const s = Math.sign(evVis.v), z = -camZ - azar(-1.6, 6); mota(-s * 1.6, azar(.1, 1.3), z, s * azar(3.5, 5.5) * Math.abs(evVis.v), azar(.2, .7), 0, azar(.012, .026), azar(.6, 1), ['#cfe8b0', '#ffd9a0', '#fff3de'][Math.random() * 3 | 0], true); }
}
// Pone la pantalla tal como está la partida, sin animar tiros
function coloca() {
  decorado(G.fondo);
  if (!CASA) yo = G.fase === 'juego' ? G.turno : G.fase === 'colocar' ? G.colocador : 0;
  for (const k of ['menu', 'marcador', 'ayuda', 'pop', 'cinta', 'editor', 'burla']) ver(k, false); cogido = -1;
  if (G.fase === 'sala') { fase = 'sala'; prepara(1023); colorBola(Math.max(0, yo)); camZ = 0; ver('menu', true); if (!calma) { const m = $('menu'); m.classList?.add('entra'); setTimeout(() => m.classList?.remove('entra'), 900); } salaK = ''; sala(); $('menu').scrollTop = 0; }
  else if (G.fase === 'fin') { fase = 'fin'; prepara(1023); hud(); abreMarcador(true); musica([523, 659, 784, 1047, 1319]); }
  else if (G.fase === 'colocar') {
    borrador = F.SITIOS.map(p => [...p]); prepara(1023, borrador); fase = G.colocador === yo ? 'colocar' : 'esperar'; ver('editor', fase === 'colocar');
    popea(!CASA ? `Coloca ${nombre(yo)}` : fase === 'colocar' ? 'Colocas tú' : `Coloca ${nombre(G.colocador)}`, true); musica([523, 698]); if (fase === 'colocar') vibra(120); const g = G; setTimeout(() => { if (G === g || fase === 'colocar' || fase === 'esperar') ver('pop', false); }, 1300);
  }
  else {
    prepara(G.jug[G.turno].mask, G.sitios); colorBola(G.turno); const mio = G.turno === yo; fase = mio ? 'apuntar' : 'mirar'; if (mio) { bx = xAnt = bxVe = azar(-.3, .3); mirado = 9; } // cada turno la bola espera en un sitio distinto
    if (Juego.esVictima(G.jug[G.turno]) && G.jug[G.turno].mask === 1023) burla('turno', G.seq, 2400);
    if (mio) { ver('ayuda', G.jug[yo].tiros.length < 3); if (!cuadros(G.jug[yo].tiros, G.n)[actual(G.jug[yo].tiros, G.n)].tiros.length) { popea(CASA ? '¡Te toca!' : G.jug.length > 1 ? `Tira ${nombre(yo)}` : '¡A tirar!', !CASA); musica([659, 880]); try { navigator.vibrate?.(120); } catch {} setTimeout(() => { if (fase === 'apuntar') ver('pop', false); }, 1300); } }
  }
  if (G.fase === 'juego' && G.partida !== vista) { vista = G.partida; if (!G.seq && !calma) intro = 1; } // al empezar, la cámara vuela desde los bolos hasta ti
  muestraEvento(); hud();
}
let vista = 0;
function popea(t, peq) { ver('pop', false); const p = $('pop'); p.setAttribute('aria-label', t); p.className = 'pop' + (t === '¡Pleno!' ? ' pleno' : ''); let i = 0; p.replaceChildren(...t.split(' ').flatMap((pal, n) => { const l = crea('span'); l.style.whiteSpace = 'nowrap'; l.append(...[...pal].map(c => { const b = crea('b', c); b.style.setProperty('--i', i++); return b; })); return n ? [' ', l] : [l]; })); $('pop').style.fontSize = peq ? 'min(13vw,62px)' : ''; void $('pop').offsetWidth; ver('pop', true); }
const ocupado = () => fase === 'rodando' || fase === 'resultado';
function recibe(g, quien) {
  if (previsto && g.partida === G.partida) { if (g.seq === G.seq) G = g; else if (g.seq === G.seq + 1) { tras = g; previsto = false; } if (g.seq <= G.seq + 1) return; }
  const ult = cola.at(-1) || tras || G, cambioYo = CASA && quien !== yo; if (CASA) yo = quien;
  if (ult && !cambioYo && g.partida === ult.partida && g.seq === ult.seq) {
    if (cola.length) cola[cola.length - 1] = g; else if (ocupado()) tras = g;
    else { const otro = g.turno !== G.turno || g.fase !== G.fase; G = g; if (otro) coloca(); else if (g.fase === 'sala') { decorado(G.fondo); sala(); } hud(); }
  } else if (ult && !cambioYo && g.partida === ult.partida && g.seq === ult.seq + 1) { cola.push(g); procesa(); }
  else { cola = []; tras = null; ruido(0); G = g; coloca(); }
}
function procesa() {
  if (ocupado() || !cola.length) return;
  if (cola.length > 2) { G = cola.pop(); cola = []; return coloca(); } // venía con retraso: al día de golpe
  tras = cola.shift(); rueda(tras.ult);
}
function rueda(u) {
  ver('ayuda', false); ver('pop', false); ver('burla', false); w = F.mundo(u.antes, u, u.sitios, u.evento); w.bolos.forEach(marca0); marca0(w.bola); colorBola(u.i); tFuerza = u.fuerza; sube = 1; bx = u.x; bz = u.z; fase = 'rodando'; tFase = acc = espera = 0; dedo = null;
  if (ac) suena(golpeB, .2 + .3 * u.fuerza, F.vuelo(u.fuerza) ? 1.9 : 1.5); vibra(F.vuelo(u.fuerza) ? [12, 20, 24] : 14); hud();
}
function termina() {
  fase = 'resultado'; espera = 0; ruido(0);
  const { i, n } = tras.ult; G = { ...G, jug: tras.jug };
  const quien = nombre(i), marca = cuadros(G.jug[i].tiros, G.n).filter(c => c.tiros.length).at(-1).marcas.at(-1);
  if (marca === 'X' || marca === '/') { popea(marca === 'X' ? '¡Pleno!' : '¡Semipleno!', marca === '/'); musica(marca === 'X' ? [523, 659, 784, 1047, 1319] : [523, 659, 880]); if (marca === 'X') { confeti(); vibra([40, 50, 40, 50, 120]); } else vibra([30, 40, 60]); fiesta = marca === 'X' ? 2.4 : 1.2; if (marca === 'X') castillo = 1.9; V.flash = marca === 'X' ? .16 : .07; }
  burla(marca === 'X' ? 'pleno' : marca === '/' ? 'semi' : n === 0 ? (w.canal ? 'canal' : 'cero') : n < 5 ? 'pocos' : 'medio', G.seq, 0, Juego.esVictima(G.jug[i]) ? BURLAS : NEGRAS);
  $('cintaTexto').textContent = marca === 'X' ? `${quien} los tira todos` : marca === '/' ? `${quien} remata los que quedaban` : n === 0 ? (w.canal ? `${quien} se va al canal` : `${quien} no tira ninguno`) : `${quien} tira ${n} ${n === 1 ? 'bolo' : 'bolos'}`;
  $('cintaTira').replaceChildren(tira(i)); ver('cinta', true); hud();
}
function siguiente() { G = tras; tras = null; const m = !$('marcador').hidden && G.fase !== 'fin'; coloca(); if (m) abreMarcador(false); procesa(); }

// ---------- Dedo ----------
// La bola va pegada al dedo por toda la zona. Un gesto rápido hacia los bolos la lanza; si la dejas despacio, se queda ahí.
let dedo = null;
const rayo = new T.Raycaster(), plano = new T.Plane(new T.Vector3(0, 1, 0), -F.RB), punto = new T.Vector3(), pant = new T.Vector2();
function enSuelo(e) { const c = lienzo.getBoundingClientRect(); pant.set((e.clientX - c.left) / c.width * 2 - 1, 1 - (e.clientY - c.top) / c.height * 2); rayo.setFromCamera(pant, cam); return rayo.ray.intersectPlane(plano, punto); }
const mete = (v, a, b) => Math.min(b, Math.max(a, v));
lienzo.addEventListener('pointerdown', e => {
  audio();
  if (fase === 'resultado' && espera > .5) { espera = 9; return; }
  if (fase === 'colocar' && cogido < 0) { try { lienzo.setPointerCapture(e.pointerId); } catch {} return cogeBolo(e); }
  if (fase !== 'apuntar' || dedo) return;
  if (intro) { intro = 0; avanza(0); cam.updateMatrixWorld(); }
  try { lienzo.setPointerCapture(e.pointerId); } catch {}
  const p = enSuelo(e); if (!p) return; vibra(8); vbx = vbz = 0;
  // Si tocas la bola se coge por donde la tocas; si tocas en otro sitio, viene al dedo
  const cerca = Math.hypot(p.x - bx, p.z - bz) < .3; dedo = { id: e.pointerId, ox: cerca ? bx - p.x : 0, oz: cerca ? bz - p.z : 0, mx: bx, mz: bz, ps: [{ x: e.clientX, y: e.clientY, t: e.timeStamp }] };
  if (!cerca) { dedo.mx = mete(p.x, -F.ZONA.x, F.ZONA.x); dedo.mz = mete(p.z, F.ZONA.z0, F.ZONA.z1); }
});
lienzo.addEventListener('pointermove', e => {
  if (fase === 'colocar') { if (e.pointerId === dedoB) mueveBolo(e); return; }
  if (!dedo || e.pointerId !== dedo.id || fase !== 'apuntar') return;
  for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) dedo.ps.push({ x: q.clientX, y: q.clientY, t: q.timeStamp });
  while (dedo.ps.length > 2 && e.timeStamp - dedo.ps[0].t > 500) dedo.ps.shift();
  const p = enSuelo(e); if (p) { dedo.mx = mete(p.x + dedo.ox, -F.ZONA.x, F.ZONA.x); dedo.mz = mete(p.z + dedo.oz, F.ZONA.z0, F.ZONA.z1); }
  // Si el gesto ya es claramente un lanzamiento y ha pasado la línea, sale sin esperar a levantar el dedo
  const g = gesto(e.timeStamp); if (g && g.largo > .2 && g.v > 1 && p && p.z + dedo.oz < F.FALTA) suelta(e);
});
// Mira la última pasada hacia arriba: rapidez, dirección y curva. Nada si el dedo iba lento o se paró.
function gesto(t) {
  const ps = dedo.ps, H = lienzo.clientHeight, z = ps.at(-1); if (t - z.t > 70) return null;
  let k = ps.length - 1; while (k > 0 && ps[k - 1].y > ps[k].y - 2 && z.t - ps[k - 1].t < 420) k--;
  const a = ps[k], dy = a.y - z.y, dx = z.x - a.x; if (dy < H * .035) return null;
  let j = ps.length - 1; while (j > k && z.t - ps[j].t < 70) j--; // rapidez de los últimos instantes
  const v = (ps[j].y - z.y) / H / Math.max(.012, (z.t - ps[j].t) / 1000); if (v < .45) return null;
  const tr = ps.slice(k), my = (a.y + z.y) / 2, m = tr.reduce((p, q) => Math.abs(q.y - my) < Math.abs(p.y - my) ? q : p), pend = (p, q) => (q.x - p.x) / Math.max(8, p.y - q.y);
  let giro = tr.length > 4 ? pend(m, z) - pend(a, m) : 0; giro = Math.abs(giro) < .26 ? 0 : giro - Math.sign(giro) * .26;
  return { v, largo: dy / H, dir: dx / dy, giro };
}
function suelta(e) {
  if (!dedo || e.pointerId !== dedo.id) return;
  const g = fase === 'apuntar' && gesto(e.timeStamp); dedo = null; if (g) tirar(bx + 1.05 * Math.tanh(1.9 * g.dir), (g.v - .6) / 3.4, .3 * Math.tanh(g.giro * 1.1)); // fino cerca del centro y sin disparates cuando el gesto sale torcido
}
async function tirar(meta, fuerza, efecto) {
  const j = G.jug[yo], crudo = { x: bx, z: bz, meta, fuerza, efecto }, u = Juego.tiroDe(j, crudo, G.seq), seq = G.seq, partida = G.partida; if (!j) return;
  previsto = true; tras = null; rueda({ i: yo, ...u, antes: j.mask, sitios: G.sitios, evento: G.evento || null }); // sale ya, sin esperar al ordenador
  if (!CASA) await new Promise(r => setTimeout(r, 60)); // que la salida se dibuje antes de echar cuentas
  if (!await accion('tirar', { ...crudo, seq }) && previsto && G.partida === partida) { previsto = false; ruido(0); coloca(); }
}
// ---------- Colocar los bolos ----------
let borrador = F.SITIOS.map(p => [...p]), cogido = -1, agX = 0, agZ = 0, enviado = 0, debe = false;
const M = -(L + .02), FORMAS = { // centro de la tarima y formas ya hechas
  'Clásica': () => F.SITIOS, 'Muro': () => Array.from({ length: 10 }, (_, i) => [(i - 4.5) * .1, M + (i % 2 ? .06 : -.06)]),
  'Fila india': () => Array.from({ length: 10 }, (_, i) => [0, M + .72 - i * .165]), 'Dos bandos': () => [-1, 1].flatMap(s => [[.3, .2], [.44, .2], [.3, 0], [.44, 0], [.37, -.2]].map(([x, z]) => [s * x, M + z])),
  'Círculo': () => Array.from({ length: 10 }, (_, i) => [Math.sin(i * Math.PI / 5) * .42, M + Math.cos(i * Math.PI / 5) * .42]), 'Equis': () => [[-.07, 0], [.07, 0], ...[1, 2].flatMap(k => [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => [a * (.03 + k * .17), b * (.05 + k * .24)]))].map(([x, z]) => [x, M + z]),
  'Embudo': () => [[-.44, .6], [.44, .6], [-.35, .35], [.35, .35], [-.26, .1], [.26, .1], [-.17, -.15], [.17, -.15], [-.08, -.4], [.08, -.4]].map(([x, z]) => [x, M + z]), 'Esquinas': () => [[-.44, .7], [-.3, .7], [-.44, .55], [.44, .7], [.3, .7], [.44, .55], [-.44, -.7], [-.3, -.7], [.44, -.7], [.3, -.7]].map(([x, z]) => [x, M + z]),
  'Al azar': () => { const o = []; while (o.length < 10) { const p = [azar(-F.TARIMA.x, F.TARIMA.x), azar(F.TARIMA.z0, F.TARIMA.z1)]; if (o.every(q => Math.hypot(p[0] - q[0], p[1] - q[1]) > .17)) o.push(p); } return o; } };
function ponBorrador(l) { borrador = l.map(p => [...p]); w = F.mundo(1023, null, borrador); w.bolos.forEach(marca0); }
$('formas').append(...Object.entries(FORMAS).map(([n, f]) => {
  const b = crea('button'), g = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); g.setAttribute('viewBox', '-.86 -.86 1.72 1.72');
  if (n === 'Al azar') { const t = document.createElementNS('http://www.w3.org/2000/svg', 'text'); for (const [k, v] of [['x', 0], ['y', .32], ['font-size', 1], ['text-anchor', 'middle'], ['fill', '#33203a']]) t.setAttribute(k, v); t.textContent = '?'; g.append(t); }
  else for (const [x, z] of f()) { const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); for (const [k, v] of [['cx', x], ['cy', z - M], ['r', .085], ['fill', '#fffaf0'], ['stroke', '#33203a'], ['stroke-width', .025]]) c.setAttribute(k, v); g.append(c); }
  b.append(g, crea('span', n)); b.onclick = () => { if (fase !== 'colocar') return; audio(); cogido = -1; ponBorrador(f()); sube = calma ? 1 : .55; vibra(12); if (ac) for (let i = 0; i < 4; i++) suena(maderas[i], .16, .7 + i * .06, i * .2 - .3); debe = true; }; return b;
}));
$('colocado').onclick = async () => { if (fase !== 'colocar') return; audio(); cogido = -1; const b = $('colocado'); b.disabled = true; await accion('colocar', { sitios: borrador }); b.disabled = false; };
const enTarima = e => { const p = enSuelo(e); return p && [p.x, p.z]; };
function cogeBolo(e) {
  const p = enTarima(e); if (!p) return; let m = .2; borrador.forEach(([x, z], i) => { const d = Math.hypot(x - p[0], z - p[1]); if (d < m) { m = d; cogido = i; } });
  if (cogido >= 0) { dedoB = e.pointerId; agX = borrador[cogido][0] - p[0]; agZ = borrador[cogido][1] - p[1]; vibra(10); if (ac) suena(maderas[1], .12, 1.2); }
}
let dedoB = null;
function mueveBolo(e) {
  const p = enTarima(e); if (!p || cogido < 0) return; let x = mete(p[0] + agX, -F.TARIMA.x, F.TARIMA.x), z = mete(p[1] + agZ, F.TARIMA.z0, F.TARIMA.z1);
  for (let k = 0; k < 6; k++) borrador.forEach(([a, b], i) => { if (i === cogido) return; const d = Math.hypot(x - a, z - b); if (d < F.HUECO) { const nx = d > 1e-4 ? (x - a) / d : 1, nz = d > 1e-4 ? (z - b) / d : 0; x = mete(a + nx * (F.HUECO + .001), -F.TARIMA.x, F.TARIMA.x); z = mete(b + nz * (F.HUECO + .001), F.TARIMA.z0, F.TARIMA.z1); } }); // resbala alrededor de los otros
  if (borrador.every(([a, b], i) => i === cogido || Math.hypot(x - a, z - b) >= F.HUECO - .001)) { borrador[cogido] = [x, z]; const o = w.bolos[cogido]; o.x = x; o.z = z; marca0(o); debe = true; }
}
function sueltaBolo(e) { if (cogido < 0 || e.pointerId !== dedoB) return; cogido = -1; vibra(12); if (ac) suena(maderas[0], .22, .72); }
// Los demás lo ven en directo
function enviaBoceto() { if (!CASA || !debe || ult - enviado < 160) return; debe = false; enviado = ult; accion('boceto', { sitios: borrador }); }
// Los demás ven cómo coloco la bola
let mirando = false, mirado = 0;
async function mira() { if (!CASA || mirando || fase !== 'apuntar' || (Math.abs(bx - mirado) < .004 && Math.abs(bz - miradoZ) < .004)) return; mirando = true; mirado = bx; miradoZ = bz; await accion('mira', { x: bx, z: bz }); setTimeout(() => { mirando = false; }, 60); }
let miradoZ = ZI;
lienzo.addEventListener('pointerup', e => { sueltaBolo(e); suelta(e); }); lienzo.addEventListener('pointercancel', e => { sueltaBolo(e); dedo = null; });
document.addEventListener('touchmove', e => { if (e.target === lienzo) e.preventDefault(); }, { passive: false });

// ---------- Botones ----------
const entra = async () => { audio(); const c = $('nombre'), n = c.value.trim() || (CASA ? '' : 'Jugador ' + (G.jug.length + 1)); if (!elegida) { $('bTex').textContent = 'Primero elige tu bola'; $('bTex').className = 'falta'; $('elige').scrollIntoView?.({ block: 'center' }); return; } if (!n) { c.focus(); return; } if (CASA) guarda('nombre', n); c.blur(); const dib = elegida; if (!CASA) { elegida = ''; c.value = ''; } await accion('entrar', { nombre: n, dib }); };
$('nombre').value = CASA && lee('nombre') || ''; $('entra').onclick = entra; $('nombre').onkeydown = e => { if (e.key === 'Enter') entra(); };
$('mCla').onclick = () => accion('modo', { modo: 'clasico' }); $('mMed').onclick = () => accion('modo', { modo: 'medida' });
for (const [b, c] of [['efA', 2], ['efM', 0]]) $(b).onclick = () => { calidad = c; ajuste = { fin: !c }; guarda('efectos', c ? '' : 'pocos'); ponEfectos(); sala(); };
$('evSi').onclick = () => accion('sorpresas', { si: true }); $('evNo').onclick = () => accion('sorpresas', { si: false });
$('p5').onclick = () => accion('largo', { n: 5 }); $('p10').onclick = () => accion('largo', { n: 10 });
$('jugar').onclick = () => { audio(); accion('empezar'); }; $('salir').onclick = () => accion('salir', { i: yo }); $('saltar').onclick = () => accion('saltar', { i: G.fase === 'colocar' ? G.colocador : G.turno });
$('verMarcador').onclick = () => { audio(); abreMarcador(false); };
$('mSeguir').onclick = () => { audio(); if (fase === 'fin') accion('empezar'); else ver('marcador', false); };
$('mNueva').onclick = () => { if (fase === 'fin' || confirma) return accion('sala'); confirma = true; $('mNueva').textContent = 'Se acaba para todos. Toca otra vez para confirmar'; };
$('crear').onclick = () => { const c = codigoNuevo(); guarda('anfitrion', c); guarda('sala', ''); location.hash = 'sala-' + c + (hayCaras() ? '.' + CLAVEC : ''); };
$('aqui').onclick = () => { audio(); solo(); };
$('compartir').onclick = async () => {
  const url = location.href; try { if (navigator.share) { await navigator.share({ title: 'Bowling conjunto', text: 'Entra a jugar a los bolos', url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); $('compartir').textContent = 'Enlace copiado, pégalo donde quieras'; } catch { $('compartir').textContent = url; }
};
$('sonido').onclick = () => { mudo = !mudo; guarda('mudo', mudo ? 1 : 0); audio(); if (mudo) ruido(0); hud(); };

// ---------- Bucle ----------
let ajuste = {}, ult = 0, media = .016, cambio = 0, nitidez = Math.min(2, devicePixelRatio || 1);
function cuadro(t) {
  requestAnimationFrame(cuadro);
  const real = (t - ult) / 1000 || 0, dt = Math.min(.05, real); ult = t;
  // Si el móvil va justo, se baja un poco la nitidez antes que perder fluidez
  if (real < .1) { media += (real - media) * .04; if (document.hidden) cambio = t; else if (media > .0215 && t - cambio > 2000 && !ajuste.fin) { cambio = t; ajuste.m ||= media; ajuste.c ??= calidad; ajuste.n ??= nitidez;
      if (calidad === 2) { calidad = 1; ponEfectos(); } else if (nitidez > 1.3) { nitidez = Math.max(1, nitidez - .35); R.setPixelRatio(nitidez); talla(); } else if (calidad && media > .026) { calidad = 0; ponEfectos(); }
      else { ajuste.fin = true; if (media > ajuste.m * .88) { calidad = ajuste.c; nitidez = ajuste.n; R.setPixelRatio(nitidez); talla(); ponEfectos(); } } } } // si bajar no sirve de nada (ahorro de batería), se deja como estaba
  avanza(dt);
  if (post) post.pinta(E, cam); else R.render(E, cam);
}
const oido = [], vA = new T.Vector3(), vB1 = new T.Vector3(), qA = new T.Quaternion(); let cenit = 0;
function golpes() {
  let n = 0; oido.sort((a, b) => b[1] - a[1]);
  for (const [tipo, v, x, z] of oido) {
    if (tipo === 'canal') { polvareda(x, z, 14); onda(x, z, .9, '#7fb8ff'); if (ac) suena(golpeB, .8, .8, x); vibra(60); sacude = Math.max(sacude, .25); continue; }
    if (tipo === 'pista') { if (v > .5) { if (ac) suena(golpeB, v * .32, azar(.8, .95), x); vibra(Math.min(60, 14 + v * 16 | 0)); sacude = Math.max(sacude, Math.min(.75, v * .24)); if (v > 1.2) { chispas(x, z, Math.min(14, v * 5 | 0)); onda(x, z, Math.min(1.5, v * .45), '#ffd9a0'); polvareda(x, z, 10, 1.2); tiron = Math.max(tiron, Math.min(.5, v * .13)); } } continue; }
    if (n++ > 6) break;
    if (tipo === 'bola') { if (ac) { suena(golpeB, v * .09, azar(1, 1.25), x); suena(maderas[Math.random() * 5 | 0], v * .11, azar(.85, 1), x); } if (v > 2) { chispas(x, z, Math.min(16, v * 1.6 | 0)); sacude = Math.min(1, sacude + v * .045); } }
    else if (ac) suena(maderas[Math.random() * 5 | 0], v * (tipo === 'bolos' ? .13 : tipo === 'suelo' ? .07 : .02), tipo === 'suelo' ? azar(.6, .75) : azar(.95, 1.25), x);
  }
  oido.length = 0;
}
function avanza(dt) {
  sube = Math.min(1, sube + dt * 1.5); fiesta = Math.max(0, fiesta - dt); sacude = Math.max(0, sacude - dt * 1.7); agarre += ((dedo ? 1 : 0) - agarre) * Math.min(1, dt * 16); 
  if (fase === 'apuntar' && dt) {
    if (dedo) { const k = 1 - Math.exp(-dt * 38), nx = bx + (dedo.mx - bx) * k, nz = bz + (dedo.mz - bz) * k; vbx += ((nx - bx) / dt - vbx) * .4; vbz += ((nz - bz) / dt - vbz) * .4; bx = nx; bz = nz; }
    else { // suelta y despacio: sigue rodando un poco y se para sola
      const f = Math.exp(-dt * 4.5); vbx *= f; vbz *= f; bx += vbx * dt; bz += vbz * dt; if (Math.abs(bx) > F.ZONA.x) { bx = Math.sign(bx) * F.ZONA.x; vbx *= -.35; } if (bz < F.ZONA.z0 || bz > F.ZONA.z1) { bz = mete(bz, F.ZONA.z0, F.ZONA.z1); vbz *= -.35; }
    }
    mira();
  }
  if (fase === 'rodando') {
    const antes = w.contacto; tFase += dt;
    if (!calma) { // cámara lenta en el golpe y cuando queda un bolo dudando
      const duda = w.contacto && w.bolos.some(p => p.vivo && !p.dormido && p.y > .09 && p.ay > .8 && p.ay < .985 && Math.abs(p.wx) + Math.abs(p.wz) < 3) && !w.bola.vivo; lento = Math.max(0, lento - dt);
      const m = lento > 0 ? .3 : duda ? .55 : 1; ritmo += (m - ritmo) * (1 - Math.exp(-dt * (m < ritmo ? 22 : 6)));
    }
    if (congela > 0) congela -= dt; else acc += dt * ritmo; let tope = 40;
    while (acc >= F.PASO && !w.fin && tope--) { w.bolos.forEach(marca0); marca0(w.bola); F.paso(w, oido); acc -= F.PASO; if (!antes && w.contacto && !lento) { const u = mete((Math.abs(w.bola.vz) - 4) / 6, .15, 1); if (!calma) { congela = .035 + u * .035; tiron = .5 + u * .6; V.prisma = .012 + u * .02; V.flash = .05 + u * .1; } chispazo.position.set(w.bola.x, .5, w.bola.z + .1); chispazo.intensity = 5 + u * 13; onda(w.bola.x, w.bola.z, 1.1 + u, '#ffe2ae'); polvareda(w.bola.x, w.bola.z - .1, 10 + u * 14 | 0, 1 + u); const n = tras?.ult.n ?? 0; if (n >= 9) lento = .3; vibra(n >= 8 ? 70 : 35); } }
    if (tope < 0) acc = 0; golpes();
    const b = w.bola, v = Math.abs(b.vz); if (b.vivo && b.z > F.FIN) ruido(Math.min(.5, v * .045) * (.4 + .6 * ritmo), (w.canal ? 520 : 190 + v * 34) * (.5 + .5 * ritmo)); else ruido(0);
    if (w.fin) { acc = 0; w.bolos.forEach(marca0); espera += dt; if (espera > .2 && tras) termina(); }
  } else if (fase === 'resultado') {
    espera += dt; for (let k = 0; k < 4 && recoge < 0; k++) F.paso(w); w.bolos.forEach(marca0); // los caídos acaban de asentarse
    if (espera > .9 && tras.fase !== 'fin') maquina(dt);
    if (espera > 2.9) { espera = 0; siguiente(); }
  } else if (fase === 'mirar') { const k = 1 - Math.exp(-dt * 14); bx += (bxVe - bx) * k; bz += (bzVe - bz) * k; }
  const b = w.bola, meta = b ? mete(-b.z, 0, L - 2) : 0; camZ += (meta - camZ) * (1 - Math.exp(-dt * (b ? 6 * Math.max(.5, ritmo) : 4)));
  const u = camZ / (L - 2), t = ult / 1000, k = calma ? 0 : sacude * sacude * .07; cam.position.set((b ? b.x : bx) * .12 * (1 - u) + Math.sin(t * 71) * k, 1.5 - u * .06 + (b ? mete(b.y - F.RB, 0, .6) * .3 : 0) + Math.sin(t * 83 + 1) * k, 3.45 - camZ); cam.lookAt(Math.sin(t * 59) * k * .6, .18 + u * .06, -3.6 - camZ * .84); cam.rotation.z += Math.sin(t * 67) * k * .3;
  ambiente(dt);
  // Vista desde arriba mientras se colocan los bolos
  cenit += ((fase === 'colocar' || fase === 'esperar' ? 1 : 0) - cenit) * (1 - Math.exp(-dt * 5)); if (cenit < .001) cenit = 0; lona.visible = cenit < .05; if (fase === 'colocar') enviaBoceto();
  if (cenit) { const c = suave(cenit); vA.copy(cam.position); vA.lerp(vB1.set(0, 3.2, M + 1), c); qA.copy(cam.quaternion); cam.position.copy(vB1); cam.lookAt(0, 0, M + .42); qA.slerp(cam.quaternion, c); cam.position.copy(vA); cam.quaternion.copy(qA); }
  const zoom = 1 + u * .06 + (1 - ritmo) * .12 + tiron * .07 - V.radial * .35; if (Math.abs(cam.zoom - zoom) > .0005) { cam.zoom = zoom; cam.updateProjectionMatrix(); }
  if (mueve && !calma) mueve(t); espectaculo(dt, t);
  if (intro > 0) { intro = Math.max(0, intro - dt / 1.5); const c = suave(suave(intro)); vA.copy(cam.position); qA.copy(cam.quaternion); cam.position.set(.75, .55, -L + 2.6); cam.lookAt(0, .25, -L - .4); qA.slerp(cam.quaternion, c); vB1.copy(cam.position); cam.position.copy(vA).lerp(vB1, c); cam.position.y += Math.sin(c * Math.PI) * .9; cam.quaternion.copy(qA); }
  luces.forEach((l, i) => l.scale.setScalar(fiesta > 0 ? 1 + .9 * Math.max(0, Math.sin(t * 14 - i % 28 * .7)) * Math.min(1, fiesta) : 1));
  dibujaBolos(); dibujaBola(dt); dibujaMotas(dt * (fase === 'rodando' ? ritmo : 1));
}
// La máquina: sube los que quedan de pie y barre los caídos al foso
function maquina(dt) {
  if (recoge < 0) { recoge = 0; if (ac) nota(90, .9, .05, 'sawtooth'); }
  recoge += dt; const caja = suave(Math.min(1, recoge / .3)), t = suave(Math.max(0, Math.min(1, (recoge - .4) / .75))); barra.visible = true; const z = -L + 1 - t * 2.25; barra.position.set(0, .12 + (1 - caja) * .8 + Math.max(0, recoge - 1.25) * 3, z);
  if (recoge > .35 && recoge < 1.25) for (const p of w.bolos) if (p.vivo && !F.dePie(p)) { if (p.z > z - .1) { p.z = z - .1; } if (p.z < F.FIN) { p.y -= dt * 3; if (p.y < -.6) p.vivo = false; } }
}
let es, tRed;
async function conectaSala() {
  const mia = lee('anfitrion') === SALA; let guardada = null; if (mia) try { const d = JSON.parse(lee('sala')); if (Array.isArray(d.jug)) guardada = d; } catch {}
  $('carga').textContent = 'Buscando la sala… Si tarda, pide a quien la creó que abra el juego'; $('red').textContent = 'Esperando a quien creó la sala. Tiene que tener el juego abierto';
  sala1 = await entraEnSala({ codigo: SALA, id, anfitrion: mia, guardada, alGuardar: g => guarda('sala', JSON.stringify(g)), alEstado: si => { if (G) ver('red', !si); },
    alMensaje: m => { if (m.g) { $('carga').hidden = true; recibe(m.g, m.yo); } else if (m.reac !== undefined) reacciona(m.reac, m.de); else if (m.boceto) { if (fase === 'esperar') ponBorrador(m.boceto); } else if (m.mira && fase === 'mirar') [bxVe, bzVe] = m.mira; } });
}
// Que la pantalla no se apague mientras se espera el turno
let despierta; const noDuermas = async () => { try { despierta = await navigator.wakeLock?.request('screen'); } catch {} };
document.addEventListener('pointerdown', () => { if (!despierta || despierta.released) noDuermas(); });
function conecta() {
  es?.close(); es = new EventSource('eventos?id=' + id);
  es.onmessage = e => { clearTimeout(tRed); tRed = 0; ver('red', false); const m = JSON.parse(e.data); if (m.g) { $('carga').hidden = true; recibe(m.g, m.yo); } else if (m.reac !== undefined) reacciona(m.reac, m.de); else if (m.boceto) { if (fase === 'esperar') ponBorrador(m.boceto); } else if (m.mira !== undefined && fase === 'mirar') [bxVe, bzVe] = m.mira; };
  es.onerror = () => { tRed ||= setTimeout(() => ver('red', true), 2500); if (es.readyState === 2) setTimeout(conecta, 2000); };
}
document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (SALA) sala1?.saluda(); else if (CASA) conecta(); });
addEventListener('hashchange', () => location.reload());
colorBola(0); decorado('verbena');
if (CLAVEC) abreCaras(CLAVEC).then(() => { pieles.forEach(t => t.dispose()); pieles.clear(); colorBola(colorAct); if (G?.fase === 'sala') sala(); }).catch(e => console.warn('sin fotos', e.message));
if (SALA) conectaSala();
else if (CASA) conecta();
else if (EN_RED && !/"fase":"(juego|colocar)"/.test(lee('partida') || '')) { $('carga').hidden = true; for (const k of ['entrar', 'dentro', 'invita', 'compartir']) ver(k, false); ver('portada', true); }
else solo();
function solo() { try { const d = JSON.parse(lee('partida')); if (Array.isArray(d.jug) && d.jug.every(j => Array.isArray(j.tiros))) suya = d; } catch {} suya ||= Juego.nueva(); $('carga').hidden = true; recibe(copia(suya), 0); } requestAnimationFrame(cuadro);
