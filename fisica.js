// Física 3D de la bolera: cuerpos rígidos con masa, inercia, rozamiento y rebote.
// Solo usa + - * / y raíz cuadrada, así todos los móviles y el ordenador calculan exactamente el mismo tiro.
// Ejes: x a la derecha, y arriba, z negativo hacia los bolos. Metros, kilos y segundos.
const raiz = Math.sqrt;
export const PISTA = 1.05, LARGO = 11, RB = .108, ALTO = .38, CG = .147, PASO = 1 / 360;
export const BORDE = PISTA / 2, CANAL = .25, FIN = -(LARGO + .264 * 3 + .22); // FIN: donde acaba el suelo y empieza el foso
const G = 9.81, MB = 6.4, MP = 1.55, IT = .0137, IA = .0019, RT = .135, CY = .03;
// Silueta del bolo: bolas de distinto grosor a lo largo del eje, y un aro en la base para que se tambalee de verdad
const FORMA = [[.057, .0495], [.0865, .0572], [.1185, .0605], [.156, .055], [.19, .045], [.222, .0305], [.2445, .0248], [.268, .0235], [.291, .0242], [.316, .0285], [.3487, .0323]].map(([h, r]) => [h - CG, r]);
const ARO = [[1, 0], [.5, .8660254], [-.5, .8660254], [-1, 0], [-.5, -.8660254], [.5, -.8660254]].map(([a, b]) => [a * .027, -CG, b * .027]);
// Zona por la que se mueve la bola antes de tirar, y límites de un tiro
export const ZONA = { x: .5, z0: .26, z1: 1.3 }, FALTA = .12;
const num = (v, a, b) => typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : a > 0 ? a : 0;
export const limita = u => ({ x: num(u.x, -ZONA.x, ZONA.x), z: num(u.z, ZONA.z0, ZONA.z1), meta: num(u.meta, -4, 4), fuerza: num(u.fuerza, 0, 1.25), efecto: num(u.efecto, -.45, .45) });
export const vuelo = f => Math.max(0, f - .7) / .55; // a partir de 0,7 de fuerza la bola se despega del suelo
export const SITIOS = [];
for (let f = 0; f < 4; f++) for (let k = 0; k <= f; k++) SITIOS.push([(k - f / 2) * .305, -(LARGO + f * .264)]);

const cuerpo = (x, y, z, m) => ({ x, y, z, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, qx: 0, qy: 0, qz: 0, qw: 1, ax: 0, ay: 1, az: 0, im: 1 / m, dormido: false, quieto: 0, vivo: true, bolo: true, i: 0 });
// Eventos sorpresa: cambian la física de la ronda para todos. v = sentido y fuerza, entre -1 y 1
export const EVENTOS = ['viento', 'hielo', 'luna', 'plomo', 'pluma', 'terremoto', 'niebla'];
export const evento = e => e && EVENTOS.includes(e.t) && typeof e.v === 'number' && e.v >= -1 && e.v <= 1 ? { t: e.t, v: e.v } : null;
// Empuje de lado sobre la bola en el instante t
function empujon(e, t) {
  if (!e) return 0; if (e.t === 'viento') return e.v * .62;
  if (e.t === 'terremoto') { const k = t / 1.1 + .25, u = k - Math.floor(k); return (e.v < 0 ? -1 : 1) * 1.5 * (4 * Math.abs(u - .5) - 1); }
  return 0;
}
// Colocaciones a medida: los 10 bolos dentro de la tarima y sin tocarse
export const TARIMA = { x: BORDE - .065, z0: -(LARGO + .85), z1: -(LARGO - .8) }, HUECO = .128;
export function colocacion(l) {
  if (!Array.isArray(l) || l.length !== 10) return null; const o = [];
  for (const p of l) {
    if (!Array.isArray(p) || typeof p[0] !== 'number' || typeof p[1] !== 'number') return null; const x = Math.round(p[0] * 1000) / 1000, z = Math.round(p[1] * 1000) / 1000;
    if (!(Math.abs(x) <= TARIMA.x + .002 && z >= TARIMA.z0 - .002 && z <= TARIMA.z1 + .002)) return null;
    for (const [a, b] of o) if ((a - x) * (a - x) + (b - z) * (b - z) < (HUECO - .003) * (HUECO - .003)) return null; o.push([x, z]);
  }
  return o;
}
export function mundo(mask, tiro, sitios, ev) {
  const bolos = (sitios || SITIOS).map(([x, z], i) => { const p = cuerpo(x, CG, z, MP); p.i = i; p.dormido = true; p.vivo = !!(mask >> i & 1); return p; });
  const w = { bolos, bola: null, t: 0, fin: false, canal: false, contacto: 0, n: 0, c: [], ev: ev || null, g: ev && ev.t === 'luna' ? 3 : G };
  if (tiro) {
    const b = w.bola = cuerpo(tiro.x, RB, tiro.z, ev && ev.t === 'plomo' ? 13 : ev && ev.t === 'pluma' ? 2.4 : MB), v = 6 + 5 * tiro.fuerza; b.bolo = false;
    b.vz = -v; b.vx = (tiro.meta - tiro.x) / (LARGO + tiro.z) * v; b.vy = vuelo(tiro.fuerza) * 3.1;
    // Sale patinando un poco; el giro lateral agarra cuando se acaba el aceite
    b.wx = -v / RB * .72; b.wz = -b.vx / RB * .72 - tiro.efecto * 56;
  }
  return w;
}
export const dePie = p => p.vivo && p.ay > .85 && p.y > .1;
export const mascara = w => w.bolos.reduce((m, p) => m | (dePie(p) ? 1 << p.i : 0), 0);

// Anota un contacto: a y b son cuerpos (b puede ser null = suelo), n empuja a "a", p es el punto
function toca(w, a, b, px, py, pz, nx, ny, nz, hondo, reb, roz) {
  const c = w.c[w.n] || (w.c[w.n] = {}); w.n++;
  c.a = a; c.b = b; c.nx = nx; c.ny = ny; c.nz = nz; c.roz = roz; c.jn = c.j1 = c.j2 = 0;
  c.rx = px - a.x; c.ry = py - a.y; c.rz = pz - a.z;
  if (b) { c.sx = px - b.x; c.sy = py - b.y; c.sz = pz - b.z; }
  // Dos direcciones de rozamiento perpendiculares a n
  let ux = ny, uy = -nx, uz = 0; if (nx * nx + ny * ny < .5) { ux = 0; uy = nz; uz = -ny; }
  const l = raiz(ux * ux + uy * uy + uz * uz); ux /= l; uy /= l; uz /= l;
  c.ux = ux; c.uy = uy; c.uz = uz; c.wx = ny * uz - nz * uy; c.wy = nz * ux - nx * uz; c.wz = nx * uy - ny * ux;
  c.mn = 1 / masa(c, nx, ny, nz); c.m1 = 1 / masa(c, ux, uy, uz); c.m2 = 1 / masa(c, c.wx, c.wy, c.wz);
  const v = rel(c, nx, ny, nz); c.v0 = v;
  c.meta = (v < -.25 ? -reb * v * (1.14 - .12 * (-v / (3 - v))) : 0) + (hondo > .0004 ? Math.min(1.2, (hondo - .0004) * 48) : 0);
}
let ix, iy, iz;
function inv(o, x, y, z) { // inversa de la inercia por un vector
  if (!o.bolo) { const k = o.im / (.4 * RB * RB); ix = x * k; iy = y * k; iz = z * k; return; }
  const k = (o.ax * x + o.ay * y + o.az * z) * (1 / IA - 1 / IT); ix = x / IT + k * o.ax; iy = y / IT + k * o.ay; iz = z / IT + k * o.az;
}
function parte(o, rx, ry, rz, x, y, z) {
  const cx = ry * z - rz * y, cy = rz * x - rx * z, cz = rx * y - ry * x; inv(o, cx, cy, cz); return o.im + cx * ix + cy * iy + cz * iz;
}
const masa = (c, x, y, z) => parte(c.a, c.rx, c.ry, c.rz, x, y, z) + (c.b ? parte(c.b, c.sx, c.sy, c.sz, x, y, z) : 0);
function rel(c, x, y, z) {
  const a = c.a, b = c.b;
  let vx = a.vx + a.wy * c.rz - a.wz * c.ry, vy = a.vy + a.wz * c.rx - a.wx * c.rz, vz = a.vz + a.wx * c.ry - a.wy * c.rx;
  if (b) { vx -= b.vx + b.wy * c.sz - b.wz * c.sy; vy -= b.vy + b.wz * c.sx - b.wx * c.sz; vz -= b.vz + b.wx * c.sy - b.wy * c.sx; }
  return vx * x + vy * y + vz * z;
}
function da(o, rx, ry, rz, x, y, z) {
  o.vx += x * o.im; o.vy += y * o.im; o.vz += z * o.im;
  inv(o, ry * z - rz * y, rz * x - rx * z, rx * y - ry * x); o.wx += ix; o.wy += iy; o.wz += iz;
}
function empuja(c, j, x, y, z) { da(c.a, c.rx, c.ry, c.rz, j * x, j * y, j * z); if (c.b) da(c.b, c.sx, c.sy, c.sz, -j * x, -j * y, -j * z); }

// Suelo, canales, mamparas y fondo contra una esfera
function suelo(w, o, x, y, z, r, reb, roz) {
  const s = x < 0 ? -1 : 1, X = x * s;
  if (z > FIN) {
    if (X <= BORDE || z > FALTA) { if (y < r && y > -r) toca(w, o, null, x, y - r, z, 0, 1, 0, r - y, reb, roz); }
    else {
      const ex = X - BORDE, d = raiz(ex * ex + y * y); // canto de la pista
      if (y > 0 && d < r && d > 1e-6) toca(w, o, null, s * BORDE, 0, z, s * ex / d, y / d, 0, r - d, reb, roz);
      const dx = X - BORDE - CANAL / 2, dy = y - CY, e = raiz(dx * dx + dy * dy); // fondo redondo del canal
      if (dy < 0 && e + r > RT && e > 1e-6) toca(w, o, null, x + s * dx / e * r, y + dy / e * r, z, -s * dx / e, -dy / e, 0, e + r - RT, reb * .5, roz);
    }
  }
  const p = X + r - BORDE - CANAL; if (p > 0 && z < FALTA) toca(w, o, null, x + s * r, y, z, -s, 0, 0, p, .5, .18);
  const f = FIN - .75 - (z - r); if (f > 0) toca(w, o, null, x, y, z - r, 0, 0, 1, f, .12, .5);
}
const mezcla = [0, 0, 0];
function gira(p, v) { // punto local -> mundo (solo giro)
  const { qx, qy, qz, qw } = p, [x, y, z] = v, tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  mezcla[0] = x + qw * tx + qy * tz - qz * ty; mezcla[1] = y + qw * ty + qz * tx - qx * tz; mezcla[2] = z + qw * tz + qx * ty - qy * tx;
}
function esferas(w, a, ha, ra, b, hb, rb, reb, roz) {
  const x = a.x + a.ax * ha, y = a.y + a.ay * ha, z = a.z + a.az * ha, dx = x - b.x - b.ax * hb, dy = y - b.y - b.ay * hb, dz = z - b.z - b.az * hb, R = ra + rb, d2 = dx * dx + dy * dy + dz * dz;
  if (d2 >= R * R || d2 < 1e-10) return false;
  const d = raiz(d2), nx = dx / d, ny = dy / d, nz = dz / d; if (brio(b)) despierta(a); if (brio(a)) despierta(b);
  toca(w, a, b, x - nx * ra, y - ny * ra, z - nz * ra, nx, ny, nz, R - d, reb, roz); return true;
}
const brio = p => !p.bolo || p.vx * p.vx + p.vy * p.vy + p.vz * p.vz + .012 * (p.wx * p.wx + p.wy * p.wy + p.wz * p.wz) > .004; // solo despierta un golpe de verdad, no un roce
const despierta = p => { if (p.dormido) { p.dormido = false; p.quieto = 0; } };

// Un paso de simulación. ev recibe los golpes para el sonido: [tipo, fuerza, x, z]
export function paso(w, ev) {
  const dt = PASO, b = w.bola, ps = w.bolos; w.t += dt; w.n = 0;
  if (b && b.vivo) {
    b.vy -= w.g * dt; if (b.z < FALTA && b.z > FIN) b.vx += empujon(w.ev, w.t) * (b.y > RB + .03 ? 2 : 1) * dt; const hielo = w.ev && w.ev.t === 'hielo', u = (-b.z / LARGO - .42) / .26, seco = hielo ? 0 : u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u); // el aceite se va acabando poco a poco: patina, engancha y rueda
    suelo(w, b, b.x, b.y, b.z, RB, .26, Math.abs(b.x) > BORDE ? .1 : hielo ? .008 : .035 + .185 * seco);
    if (!w.canal && Math.abs(b.x) > BORDE && b.y < RB && b.z < FALTA && b.z > FIN + .9) { w.canal = true; ev && ev.push(['canal', 1, b.x, b.z]); }
  }
  for (const p of ps) if (p.vivo && !p.dormido) {
    p.vy -= w.g * dt;
    if (p.z > FIN && Math.abs(p.x) < BORDE) for (const a of ARO) { gira(p, a); const y = p.y + mezcla[1]; if (y < 0 && y > -.05) toca(w, p, null, p.x + mezcla[0], y, p.z + mezcla[2], 0, 1, 0, -y, .42, .3); }
    for (const [h, r] of FORMA) suelo(w, p, p.x + p.ax * h, p.y + p.ay * h, p.z + p.az * h, r, .46, .24);
  }
  if (b && b.vivo && b.z < -LARGO + 1.2) for (const p of ps) if (p.vivo) {
    const dx = p.x - b.x, dy = p.y - b.y, dz = p.z - b.z; if (dx * dx + dy * dy + dz * dz > .13) continue;
    for (const [h, r] of FORMA) if (esferas(w, p, h, r, b, 0, RB, .66, .12) && !w.contacto) w.contacto = w.t;
  }
  for (let i = 0; i < 10; i++) for (let j = i + 1; j < 10; j++) {
    const p = ps[i], q = ps[j]; if (!p.vivo || !q.vivo || (p.dormido && q.dormido)) continue;
    const dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z; if (dx * dx + dy * dy + dz * dz > .24) continue;
    for (const [h, r] of FORMA) { // primero, la distancia al eje del otro bolo: casi todas las esferas se descartan aquí
      const X = dx + p.ax * h, Y = dy + p.ay * h, Z = dz + p.az * h, t = X * q.ax + Y * q.ay + Z * q.az, e = r + .061; if (t > .2341 + r || t < -.1395 - r || X * X + Y * Y + Z * Z - t * t > e * e) continue;
      for (const [k, s] of FORMA) if (t - k < r + s && k - t < r + s) esferas(w, p, h, r, q, k, s, .62, .13);
    }
  }
  // Se reparten los empujones entre todos los contactos hasta que cuadran
  for (let it = 0; it < 7; it++) for (let k = 0; k < w.n; k++) {
    const c = w.c[k]; let j = (c.meta - rel(c, c.nx, c.ny, c.nz)) * c.mn; const a = c.jn; c.jn = Math.max(0, a + j); empuja(c, c.jn - a, c.nx, c.ny, c.nz);
    let j1 = c.j1 - rel(c, c.ux, c.uy, c.uz) * c.m1, j2 = c.j2 - rel(c, c.wx, c.wy, c.wz) * c.m2; const l = raiz(j1 * j1 + j2 * j2), M = c.roz * c.jn;
    if (l > M) { const f = l > 0 ? M / l : 0; j1 *= f; j2 *= f; }
    empuja(c, j1 - c.j1, c.ux, c.uy, c.uz); empuja(c, j2 - c.j2, c.wx, c.wy, c.wz); c.j1 = j1; c.j2 = j2;
  }
  if (ev) for (let k = 0; k < w.n; k++) { const c = w.c[k]; if (c.v0 < -.35 && c.jn > .02) ev.push([c.b ? (c.b.bolo ? 'bolos' : 'bola') : c.a.bolo ? 'suelo' : 'pista', -c.v0, c.a.x, c.a.z]); }
  let activo = false;
  if (b && b.vivo) { mueve(b, dt); if (b.y < -.3 || b.z < FIN - .55) b.vivo = false; activo = b.vivo; }
  for (const p of ps) if (p.dormido) p.vx = p.vy = p.vz = p.wx = p.wy = p.wz = 0;
  for (const p of ps) if (p.vivo && !p.dormido) {
    const roce = 1 - dt * (Math.abs(p.x) > BORDE && p.y < .08 ? 7 : p.y < .08 ? 1.6 : .12); p.wx *= roce; p.wy *= roce; p.wz *= roce; if (Math.abs(p.x) > BORDE && p.y < .08) { p.vx *= roce; p.vz *= roce; } mueve(p, dt);
    if (p.y < -.6) { p.vivo = false; continue; }
    const e = p.vx * p.vx + p.vy * p.vy + p.vz * p.vz + .012 * (p.wx * p.wx + p.wy * p.wy + p.wz * p.wz);
    p.quieto = e < .004 && (p.ay > .996 || p.ay < .9 || p.y < .1) ? p.quieto + dt : 0;
    if (p.quieto > .22) { p.dormido = true; p.vx = p.vy = p.vz = p.wx = p.wy = p.wz = 0; } else if (p.ay > .3 || p.y > .1 || e > .06) activo = true; // tumbado y casi parado: ya no cambia nada
  }
  if ((b && !activo) || w.t > (w.g < 5 ? 8.5 : 6.5)) w.fin = true;
}
function mueve(o, dt) {
  o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; let lx = 0, ly = 0, lz = 0;
  if (o.bolo) { const k = (IA - IT) * (o.wx * o.ax + o.wy * o.ay + o.wz * o.az); lx = IT * o.wx + k * o.ax; ly = IT * o.wy + k * o.ay; lz = IT * o.wz + k * o.az; }
  const { qx, qy, qz, qw, wx, wy, wz } = o, h = dt / 2;
  let x = qx + h * (wx * qw + wy * qz - wz * qy), y = qy + h * (wy * qw + wz * qx - wx * qz), z = qz + h * (wz * qw + wx * qy - wy * qx), w = qw - h * (wx * qx + wy * qy + wz * qz);
  const l = 1 / raiz(x * x + y * y + z * z + w * w); x *= l; y *= l; z *= l; w *= l; o.qx = x; o.qy = y; o.qz = z; o.qw = w;
  o.ax = 2 * (x * y - w * z); o.ay = 1 - 2 * (x * x + z * z); o.az = 2 * (y * z + w * x);
  if (o.bolo) { const k = (lx * o.ax + ly * o.ay + lz * o.az) * (1 / IA - 1 / IT); o.wx = lx / IT + k * o.ax; o.wy = ly / IT + k * o.ay; o.wz = lz / IT + k * o.az; } // conserva el momento angular: en el aire cabecean como los de verdad
}
// Tiro entero de golpe: lo que usa el ordenador para dar el resultado
export function resuelve(mask, tiro, sitios, ev) { const w = mundo(mask, tiro, sitios, ev); while (!w.fin) paso(w); return w; }
