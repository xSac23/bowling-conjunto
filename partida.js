// La partida en sí: quién está, a quién le toca y qué tira cada tiro. La usan el ordenador (varios móviles) y el móvil suelto.
import * as F from './fisica.js'; import { cuadros, actual, dePie } from './puntos.js';
const cuenta = v => v.toString(2).replace(/0/g, '').length;
export const nueva = (n = 5, jug = []) => ({ partida: Date.now(), seq: 0, fase: 'sala', n, turno: 0, ult: null, jug });
const limpios = l => l.map(j => ({ ...j, tiros: [], mask: 1023, fuera: false, ausente: false }));
// Tira quien lleve menos cuadros; en empate, el primero de la lista. Quien vuelve se pone al día.
export function turno(G) {
  const v = G.jug.map((j, i) => ({ i, c: actual(j.tiros, G.n), j })).filter(x => !x.j.fuera && x.c < G.n).sort((a, b) => a.c - b.c || a.i - b.i);
  if (v.length) { G.turno = v[0].i; G.fase = 'juego'; } else G.fase = 'fin';
}
// Devuelve la partida tras la acción, o null si no se permite. i = quién la pide; con(j) = si ese jugador está conectado
export function accion(G, i, m, con = () => true) {
  const yo = G.jug[i], { que } = m;
  if (que === 'entrar') {
    const nombre = String(m.nombre ?? '').replace(/[\p{C}]/gu, '').trim().slice(0, 12); if (G.fase !== 'sala' || !nombre || (!yo && G.jug.length >= 5)) return null;
    if (yo) yo.nombre = nombre; else G.jug.push({ id: m.id, nombre, tiros: [], mask: 1023, fuera: false, ausente: false }); return G;
  }
  if (que === 'sala') return !yo && G.jug.some(con) ? null : nueva(G.n, limpios(G.jug.filter(con)));
  if (!yo) return null;
  if (que === 'salir') { if (G.fase !== 'sala') return null; G.jug.splice(i, 1); return G; }
  if (que === 'largo') { if (G.fase !== 'sala' || ![5, 10].includes(m.n)) return null; G.n = m.n; return G; }
  if (que === 'empezar') { if (G.fase === 'juego') return null; const g = nueva(G.n, limpios(G.jug.filter(con))); if (!g.jug.length) return null; turno(g); return g; }
  if (que === 'saltar') { const j = G.jug[G.turno]; if (G.fase !== 'juego' || m.i !== G.turno || !j.ausente) return null; j.fuera = true; turno(G); return G; }
  if (que === 'tirar') {
    if (G.fase !== 'juego' || i !== G.turno || m.seq !== G.seq) return null;
    const u = { i, ...F.limita(m), antes: yo.mask }, mask = F.mascara(F.resuelve(yo.mask, u)), c = actual(yo.tiros, G.n);
    u.n = cuenta(u.antes) - cuenta(mask); yo.tiros.push(u.n); yo.mask = cuadros(yo.tiros, G.n)[c].hecho || dePie(yo.tiros, G.n) === 10 ? 1023 : mask; G.ult = u; G.seq++; turno(G); return G;
  }
  return null;
}
