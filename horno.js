// Luz calculada en Blender: cada sitio tiene un archivo luz-<sitio>.js con las sombras y los rebotes de color ya hechos.
// Lo usan el juego y el exportador (blender/exporta.mjs), así los dos ven exactamente las mismas piezas en el mismo orden.
export function conSemilla(texto, f) { // mismo sitio, mismas piezas: el azar del decorado sale siempre igual
  let s = 7; for (const c of texto) s = (s * 31 + c.charCodeAt(0)) >>> 0; const real = Math.random;
  Math.random = () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  try { return f(); } finally { Math.random = real; }
}
export const piezas = (base, decor) => { const l = [...base]; decor.traverse(o => { if (o.isMesh) l.push(o); }); return l; };
// Convierte una pieza (o muchas copias) en triángulos sueltos ya colocados en su sitio
export function suelta(T, m) {
  m.updateWorldMatrix(true, false); const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, P = g.attributes.position, U = g.attributes.uv, n = P.count, k = m.isInstancedMesh ? m.count : 1;
  const pos = new Float32Array(n * k * 3), uv = new Float32Array(n * k * 2), col = new Float32Array(n * k * 3), M = new T.Matrix4(), v = new T.Vector3(), c = new T.Color(); let j = 0;
  for (let i = 0; i < k; i++) {
    c.set(1, 1, 1); if (m.isInstancedMesh) { m.getMatrixAt(i, M); M.premultiply(m.matrixWorld); if (m.instanceColor) m.getColorAt(i, c); } else M.copy(m.matrixWorld); const vuelta = M.determinant() < 0;
    for (let a = 0; a < n; a++) { const b = vuelta ? a - a % 3 + 2 - a % 3 : a; v.fromBufferAttribute(P, b).applyMatrix4(M).toArray(pos, j * 3); c.toArray(col, j * 3); if (U) { uv[j * 2] = U.getX(b); uv[j * 2 + 1] = U.getY(b); } j++; }
  }
  return { pos, uv, col, n: j };
}
const de = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
// Devuelve { grupo, tapa (piezas originales a esconder), pista: {tex, x, y, a, b, ref} } o null si no cuadra
export async function hornea(T, id, base, decor) {
  const d = (await import(`./luz-${id}.js`)).default, l = piezas(base, decor), im = await createImageBitmap(new Blob([de(d.img)], { type: 'image/webp' }), { imageOrientation: 'flipY' }), u16 = new Uint16Array(de(d.uv).buffer);
  const tex = new T.Texture(im); tex.flipY = false; tex.colorSpace = T.SRGBColorSpace; tex.channel = 1; tex.needsUpdate = true; tex.anisotropy = 4;
  const grupo = new T.Group(), tapa = []; let j = 0;
  for (const [i, cuantos] of d.piezas) {
    const m = l[i], s = m && suelta(T, m); if (!s || s.n !== cuantos) { tex.dispose(); return null; }
    const g = new T.BufferGeometry(), q = new Float32Array(s.n * 2); for (let a = 0; a < q.length; a++) q[a] = u16[j++] / 65535;
    g.setAttribute('position', new T.BufferAttribute(s.pos, 3)); g.setAttribute('uv', new T.BufferAttribute(s.uv, 2)); g.setAttribute('uv1', new T.BufferAttribute(q, 2)); if (m.isInstancedMesh) g.setAttribute('color', new T.BufferAttribute(s.col, 3));
    const ms = [].concat(m.material).map(o => new T.MeshBasicMaterial({ color: o.color, map: o.map, side: o.side, vertexColors: m.isInstancedMesh, lightMap: tex, lightMapIntensity: Math.PI * d.max })), gs = m.geometry.groups;
    if (ms.length > 1) { const porCopia = s.n / (m.isInstancedMesh ? m.count : 1), ix = ms.map(() => []); for (let c = 0; c < s.n; c += porCopia) for (const q of gs) for (let a = 0; a < q.count; a++) ix[q.materialIndex].push(c + q.start + a); ms.forEach((o, z) => { const g2 = new T.BufferGeometry(); for (const [n, at] of Object.entries(g.attributes)) g2.setAttribute(n, at); g2.setIndex(ix[z]); grupo.add(new T.Mesh(g2, o)); }); }
    else { const o = new T.Mesh(g, ms[0]); o.userData.de = m.material; grupo.add(o); } tapa.push(m);
  }
  return { grupo, tapa, tex, pista: d.pista, max: d.max };
}
