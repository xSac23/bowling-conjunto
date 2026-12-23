// La partida en sí: quién está, a quién le toca y qué tira cada tiro. La usan el ordenador (varios móviles) y el móvil suelto.
import * as F from './fisica.js'; import { FONDOS } from './fondos.js'; import { BOLAS } from './bolas.js'; import { cuadros, actual, dePie } from './puntos.js';
const cuenta = v => v.toString(2).replace(/0/g, '').length;
// modo 'medida': al empezar cada ronda alguien coloca los bolos (fase 'colocar') y todos tiran a eso. ronda = último cuadro ya colocado
export const nueva = (n = 5, jug = [], modo = 'clasico', sorpresas = true, fondo = 'verbena', fondoDe = '') => ({ partida: Date.now(), seq: 0, fase: 'sala', n, modo, fondo, fondoDe, turno: 0, colocador: 0, ronda: -1, sitios: null, sorpresas, evento: null, rondaEv: -1, ult: null, jug });
// El amigo al que le toca sufrir: el de la foto 5, o quien se llame como él aunque elija otra bola
const huella = n => [...n.normalize('NFD').replace(/[^\p{L} ]/gu, '').trim().toLowerCase().split(' ')[0]].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 1000003, 7);
export const esVictima = j => !!j && (j.dib === 'cara5' || huella(j.nombre) === 716939);
// A él el pulso le tiembla: se desvía un poco más de lo que apunta y pierde algo de fuerza. Sale igual en todos los móviles
export const tiroDe = (j, m, seq) => { const u = F.limita(m); if (!esVictima(j)) return u; const k = (seq * 37 + 23) % 61 / 30 - 1; return F.limita({ ...u, meta: u.meta * 1.4 + k * .4, fuerza: u.fuerza * .8 }); };
const limpios = l => l.map(j => ({ ...j, tiros: [], mask: 1023, fuera: false, ausente: false }));
// Tira quien lleve menos cuadros; en empate, el primero de la lista. Quien vuelve se pone al día.
export function turno(G) {
  const v = G.jug.map((j, i) => ({ i, c: actual(j.tiros, G.n), j })).filter(x => !x.j.fuera && x.c < G.n).sort((a, b) => a.c - b.c || a.i - b.i);
  if (!v.length) { G.fase = 'fin'; return; }
  G.turno = v[0].i; G.fase = 'juego';
  if (v[0].c > (G.rondaEv ?? -1)) { // ronda nueva: a veces hay evento sorpresa, igual para todos, y nunca el mismo dos veces seguidas
    const ya = G.ultimoEv, l = F.EVENTOS.filter(t => t !== ya), hay = G.sorpresas && Math.random() < .45, t = l[Math.random() * l.length | 0]; G.rondaEv = v[0].c;
    G.evento = hay ? { t, v: Math.round((.55 + Math.random() * .45) * 100) / 100 * (Math.random() < .5 ? -1 : 1) } : null; if (hay) G.ultimoEv = t;
  }
  if (G.modo === 'medida' && v[0].c > G.ronda) { const a = G.jug.map((j, i) => i).filter(i => !G.jug[i].fuera); G.fase = 'colocar'; G.colocador = a[v[0].c % a.length]; G.sitios = null; }
}
function ponBolos(G, l) { G.sitios = l; G.ronda = Math.max(G.ronda + 1, actual(G.jug[G.turno].tiros, G.n)); G.fase = 'juego'; }
// Devuelve la partida tras la acción, o null si no se permite. i = quién la pide; con(j) = si ese jugador está conectado
export function accion(G, i, m, con = () => true) {
  const yo = G.jug[i], { que } = m;
  if (que === 'entrar') {
    const nombre = String(m.nombre ?? '').replace(/[\p{C}]/gu, '').trim().slice(0, 12); if (G.fase !== 'sala' || !nombre || (!yo && G.jug.length >= 5)) return null;
    const dib = BOLAS.includes(m.dib) ? m.dib : 'ola'; if (yo) { yo.nombre = nombre; yo.dib = dib; } else G.jug.push({ id: m.id, nombre, dib, tiros: [], mask: 1023, fuera: false, ausente: false }); return G;
  }
  if (que === 'sala') return !yo && G.jug.some(con) ? null : nueva(G.n, limpios(G.jug.filter(con)), G.modo, G.sorpresas, G.fondo, G.fondoDe);
  if (!yo) return null;
  if (que === 'salir') { if (G.fase !== 'sala') return null; G.jug.splice(i, 1); return G; }
  if (que === 'largo') { if (G.fase !== 'sala' || ![5, 10].includes(m.n)) return null; G.n = m.n; return G; }
  if (que === 'empezar') { if (G.fase === 'juego' || G.fase === 'colocar') return null; const g = nueva(G.n, limpios(G.jug.filter(con)), G.modo, G.sorpresas, G.fondo, G.fondoDe); if (!g.jug.length) return null; turno(g); return g; }
  if (que === 'modo') { if (G.fase !== 'sala' || !['clasico', 'medida'].includes(m.modo)) return null; G.modo = m.modo; return G; }
  if (que === 'bola') { if (G.fase !== 'sala' || !BOLAS.includes(m.dib)) return null; yo.dib = m.dib; return G; }
  if (que === 'fondo') { if (G.fase !== 'sala' || !FONDOS.includes(m.fondo)) return null; G.fondo = m.fondo; G.fondoDe = yo.nombre; return G; }
  if (que === 'sorpresas') { if (G.fase !== 'sala') return null; G.sorpresas = !!m.si; return G; }
  if (que === 'colocar') { const l = F.colocacion(m.sitios); if (G.fase !== 'colocar' || i !== G.colocador || !l) return null; ponBolos(G, l); return G; }
  if (que === 'saltar' && G.fase === 'colocar') { const j = G.jug[G.colocador]; if (m.i !== G.colocador || !j.ausente) return null; j.fuera = true; turno(G); return G; }
  if (que === 'saltar') { const j = G.jug[G.turno]; if (G.fase !== 'juego' || m.i !== G.turno || !j.ausente) return null; j.fuera = true; turno(G); return G; }
  if (que === 'tirar') {
    if (G.fase !== 'juego' || i !== G.turno || m.seq !== G.seq) return null;
    const u = { i, ...tiroDe(yo, m, G.seq), antes: yo.mask, sitios: G.sitios, evento: G.evento || null }, mask = F.mascara(F.resuelve(yo.mask, u, G.sitios, G.evento)), c = actual(yo.tiros, G.n);
    u.n = cuenta(u.antes) - cuenta(mask); yo.tiros.push(u.n); yo.mask = cuadros(yo.tiros, G.n)[c].hecho || dePie(yo.tiros, G.n) === 10 ? 1023 : mask; G.ult = u; G.seq++; turno(G); return G;
  }
  return null;
}
