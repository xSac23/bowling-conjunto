// Reglas de puntuación. "tiros" es la lista de bolos caídos en cada tiro de un jugador.
export function cuadros(tiros, n) {
  const out = []; let i = 0, suma = 0, sabido = true;
  for (let c = 0; c < n; c++) {
    const ult = c === n - 1, a = tiros[i], b = tiros[i + 1], d = tiros[i + 2];
    let usados, hecho, total = null;
    if (!ult && a === 10) { usados = [a]; hecho = true; if (d !== undefined) total = 10 + b + d; }
    else if (!ult) {
      usados = [a, b].filter(v => v !== undefined); hecho = usados.length === 2;
      if (hecho) { if (a + b < 10) total = a + b; else if (d !== undefined) total = 10 + d; }
    } else {
      const extra = a === 10 || a + b === 10;
      usados = [a, b, extra ? d : undefined].filter(v => v !== undefined);
      hecho = usados.length === (extra ? 3 : 2);
      if (hecho) total = usados.reduce((x, y) => x + y, 0);
    }
    if (total === null) sabido = false;
    if (sabido) suma += total;
    out.push({ tiros: usados, hecho, total: sabido ? suma : null, marcas: marcas(usados) });
    i += usados.length;
  }
  return out;
}
function marcas(t) {
  let pie = 10, primero = true; // bolos de pie antes de cada tiro
  return t.map(v => {
    const r = v === pie ? (primero ? 'X' : '/') : v === 0 ? '–' : String(v);
    if (primero && v < 10) { pie = 10 - v; primero = false; } else { pie = 10; primero = true; }
    return r;
  });
}
export const actual = (tiros, n) => { const i = cuadros(tiros, n).findIndex(c => !c.hecho); return i < 0 ? n : i; };
// Puntos seguros hasta ahora (sin contar premios pendientes)
export const total = (tiros, n) => cuadros(tiros, n).reduce((m, c) => c.total ?? m, 0);
// Bolos de pie que le esperan al siguiente tiro: 10 = colocar todos
export function dePie(tiros, n) {
  const k = actual(tiros, n); if (k === n) return 10;
  let pie = 10; for (const v of cuadros(tiros, n)[k].tiros) pie = v === pie || (pie < 10) ? 10 : 10 - v;
  return pie;
}
