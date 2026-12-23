// Sala por enlace: un móvil hace de anfitrión y lleva la partida; los demás se conectan estén donde estén.
// Los mensajes pasan cifrados por dos repetidores públicos (si uno falla queda el otro); la clave va en el propio enlace.
import * as Juego from './partida.js'; import { ZONA, colocacion } from './fisica.js';
const REPETIDORES = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const enc = new TextEncoder(), dec = new TextDecoder(), espera = t => new Promise(r => setTimeout(r, t));
const LETRAS = 'abcdefghijkmnpqrstuvwxyz23456789';
export const codigoNuevo = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), b => LETRAS[b & 31]).join('');
const azar = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');

// Lo mínimo del protocolo MQTT para enviar y recibir
function repetidor(url, tema, alLlegar) {
  let ws, buf = new Uint8Array(0), listo = false, cerrado = false, pulso, intento = 0;
  const texto = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  const paquete = (t, c) => { const l = []; let n = c.length; do { let b = n % 128; n = n / 128 | 0; if (n) b |= 128; l.push(b); } while (n); const p = new Uint8Array(1 + l.length + c.length); p[0] = t; p.set(l, 1); p.set(c, 1 + l.length); return p; };
  function abre() {
    if (cerrado) return; buf = new Uint8Array(0); listo = false; const yo = ws = new WebSocket(url, 'mqtt'); ws.binaryType = 'arraybuffer';
    const tope = setTimeout(() => { if (!listo) yo.close(); }, 8000);
    yo.onopen = () => yo.send(paquete(0x10, [...texto('MQTT'), 4, 2, 0, 60, ...texto('bc' + azar())]));
    yo.onmessage = e => {
      const d = new Uint8Array(e.data), j = new Uint8Array(buf.length + d.length); j.set(buf); j.set(d, buf.length); buf = j;
      for (;;) {
        let n = 0, k = 1, m = 1; for (;; k++, m *= 128) { if (k >= buf.length) return; if (k > 4) return yo.close(); n += (buf[k] & 127) * m; if (buf[k] < 128) break; } k++;
        if (buf.length < k + n) return; const t = buf[0] >> 4, c = buf.slice(k, k + n); buf = buf.slice(k + n);
        if (t === 2) { if (c[1]) return yo.close(); yo.send(paquete(0x82, [0, 1, ...texto(tema), 0])); clearInterval(pulso); pulso = setInterval(() => { if (yo.readyState === 1) yo.send(new Uint8Array([0xc0, 0])); }, 25000); }
        else if (t === 9) { listo = true; intento = 0; alLlegar(null); }
        else if (t === 3) alLlegar(c.slice(2 + (c[0] << 8 | c[1])));
      }
    };
    yo.onclose = () => { clearTimeout(tope); clearInterval(pulso); listo = false; if (!cerrado) setTimeout(abre, Math.min(8000, 500 * 2 ** intento++)); }; yo.onerror = () => {};
  }
  abre();
  return { manda: b => { if (listo && ws.readyState === 1) { const t = texto(tema), c = new Uint8Array(t.length + b.length); c.set(t); c.set(b, t.length); ws.send(paquete(0x30, c)); return true; } return false; }, cierra() { cerrado = true; clearInterval(pulso); ws.close(); }, despierta() { if (ws.readyState > 1) { intento = 0; } } };
}

// alMensaje recibe lo mismo que mandaría el ordenador: {g, yo} o {mira}. alEstado(true/false) dice si hay contacto con el anfitrión.
export async function entraEnSala({ codigo, id, anfitrion, guardada, alGuardar, alMensaje, alEstado, repetidores = REPETIDORES, ritmo = 1 }) {
  const h = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(t + codigo)));
  const tema = 'bolos-conjunto/' + Array.from((await h('tema:')).slice(0, 12), b => b.toString(16).padStart(2, '0')).join(''), clave = await crypto.subtle.importKey('raw', await h('clave:'), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const vistos = new Set(), pendientes = new Map(), hechos = new Map(), latido = new Map(), reacs = new Map(), relojes = []; let visto = null; let G = anfitrion ? guardada || Juego.nueva() : null, ultimo = 0, contacto = null, rs = [], cerrada = false;
  const ahora = () => Date.now();
  async function manda(o) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, clave, enc.encode(JSON.stringify({ ...o, m: azar(), de: id })))), b = new Uint8Array(12 + c.length); b.set(iv); b.set(c, 12); return rs.map(r => r.manda(b)).some(Boolean); }
  const con = j => j.id === id || ahora() - (latido.get(j.id) || 0) < 11000 * ritmo;
  const publica = () => ({ ...G, jug: G.jug.map(j => ({ ...j, con: con(j) })) }), quien = g => g.jug.findIndex(j => j.id === id);
  function todos() { alGuardar?.(G); const g = JSON.parse(JSON.stringify(publica())); alMensaje({ g, yo: quien(g) }); manda({ g }); }
  function decide(o, de) {
    const i = G.jug.findIndex(j => j.id === de);
    const g = Juego.accion(G, i, { ...o, id: de }, con); if (!g) return false; G = g; todos(); return true;
  }
  async function llega(b) {
    if (b === null) { if (!anfitrion) manda({ hola: 1 }); else todos(); return; }
    let o; try { o = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, clave, b.slice(12)))); } catch { return; }
    if (cerrada || o.de === id || vistos.has(o.m)) return; vistos.add(o.m); if (vistos.size > 600) vistos.delete(vistos.values().next().value);
    if (o.reac !== undefined) { // aplausos, risas… también de quien solo mira
      const a = ahora(); if (!Number.isInteger(o.reac) || o.reac < 0 || o.reac > 4 || a - (reacs.get(o.de) || 0) < 200) return; reacs.set(o.de, a); if (reacs.size > 60) reacs.delete(reacs.keys().next().value); alMensaje({ reac: o.reac, de: (G || visto)?.jug.findIndex(j => j.id === o.de) ?? -1 }); return;
    }
    if (o.boceto) { const l = colocacion(o.boceto); if (l) alMensaje({ boceto: l }); return; }
    if (o.mira) { const v = (x, a, z) => typeof x === 'number' && Number.isFinite(x) ? Math.min(z, Math.max(a, x)) : a; alMensaje({ mira: [v(o.mira[0], -ZONA.x, ZONA.x), v(o.mira[1], ZONA.z0, ZONA.z1)] }); return; }
    if (anfitrion) {
      if (typeof o.de !== 'string' || !/^[0-9a-f]{24}$/.test(o.de)) return;
      const j = G.jug.find(j => j.id === o.de), antes = j && con(j); latido.set(o.de, ahora());
      if (j && (!antes || j.fuera || j.ausente)) { j.fuera = j.ausente = false; todos(); } else if (o.hola) todos();
      if (o.pide) { if (!hechos.has(o.p)) { hechos.set(o.p, decide(o.pide, o.de)); if (hechos.size > 200) hechos.delete(hechos.keys().next().value); } manda({ r: o.p, ok: hechos.get(o.p) }); }
    } else {
      if (o.g || o.r) { ultimo = ahora(); if (contacto !== true) alEstado(contacto = true); }
      if (o.g && Array.isArray(o.g.jug)) { visto = o.g; alMensaje({ g: o.g, yo: quien(o.g) }); } if (o.r) pendientes.get(o.r)?.(o.ok);
    }
  }
  rs = repetidores.map(u => repetidor(u, tema, llega));
  if (anfitrion) {
    alEstado(contacto = true); { const g = JSON.parse(JSON.stringify(publica())); alMensaje({ g, yo: quien(g) }); }
    let antes = ''; relojes.push(setInterval(() => { // quien lleva rato sin dar señales se marca, y se repite el estado por si se perdió algún mensaje
      if (G.fase === 'sala') G.jug = G.jug.filter(con); else for (const j of G.jug) if (!con(j) && ahora() - (latido.get(j.id) || 0) > 18000 * ritmo) j.ausente = true;
      const g = publica(), t = JSON.stringify(g); if (t !== antes) { antes = t; todos(); } else manda({ g });
    }, 3000 * ritmo));
  } else relojes.push(setInterval(() => { manda({ aqui: 1 }); if (ahora() - ultimo > 12000 * ritmo && contacto !== false) alEstado(contacto = false); }, 3500 * ritmo));
  return {
    async pide(que, d = {}) {
      if (que === 'reac') { manda({ reac: d.t }); return true; }
      if (que === 'boceto') { manda({ boceto: d.sitios }); return true; }
      if (que === 'mira') { manda({ mira: [d.x, d.z] }); return true; }
      if (anfitrion) return decide({ que, ...d }, id);
      const p = azar(); for (let k = 0; k < 6; k++) { const t = new Promise(r => pendientes.set(p, r)); manda({ pide: { que, ...d }, p }); const v = await Promise.race([t, espera(1500)]); if (v !== undefined) { pendientes.delete(p); return v; } } pendientes.delete(p); return false;
    },
    saluda: () => anfitrion ? manda({ g: publica() }) : manda({ hola: 1 }), cierra() { cerrada = true; relojes.forEach(clearInterval); rs.forEach(r => r.cierra()); }
  };
}
