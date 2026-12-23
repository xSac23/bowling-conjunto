// Tratamiento de la imagen después de dibujar la escena: brillo de las luces, color, desenfoque de velocidad y viñeta.
const VERT = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
// Reduce la imagen a la mitad; en la primera pasada se queda solo con lo que brilla
const BAJA = `varying vec2 u; uniform sampler2D a; uniform vec2 px; uniform float umbral;
void main(){ vec3 c = texture2D(a, u).rgb * 4.; for (int i = 0; i < 4; i++) { vec2 d = vec2(i < 2 ? -1. : 1., (i == 0 || i == 2) ? -1. : 1.); c += texture2D(a, u + d * px).rgb; } c /= 8.;
  c = min(c, vec3(6.)); if (umbral > 0.) { float m = max(c.r, max(c.g, c.b)); c *= smoothstep(umbral, umbral + .55, m); } gl_FragColor = vec4(c, 1.); }`;
const SUBE = `varying vec2 u; uniform sampler2D a; uniform sampler2D b; uniform vec2 px; uniform float k;
void main(){ vec3 c = texture2D(a, u + vec2(-px.x, 0.)).rgb + texture2D(a, u + vec2(px.x, 0.)).rgb + texture2D(a, u + vec2(0., px.y)).rgb + texture2D(a, u - vec2(0., px.y)).rgb; c *= 2.;
  c += texture2D(a, u + px).rgb + texture2D(a, u - px).rgb + texture2D(a, u + vec2(px.x, -px.y)).rgb + texture2D(a, u + vec2(-px.x, px.y)).rgb; gl_FragColor = vec4(texture2D(b, u).rgb + c / 12. * k, 1.); }`;
const FINAL = `varying vec2 u; uniform sampler2D a; uniform sampler2D b; uniform float brillo, radial, prisma, vin, cont, sat, grano, t, flash; uniform vec3 tinte; uniform vec2 centro, foco; uniform float golpe, semilla, asp;
float fijo(float n){ return fract(sin(n * 78.233 + semilla * 12.9898) * 43758.5453); }
float lum(vec2 p){ vec3 c = min(texture2D(a, p).rgb, vec3(1.)); return sqrt(dot(c, vec3(.2126, .7152, .0722))); }
float azar(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + t) * 43758.5453); }
void main(){
  vec2 d = u - centro; float r = dot(d, d); vec3 c;
  if (radial > .003) { c = vec3(0.); float j = azar(u) * .5; for (int i = 0; i < 7; i++) c += texture2D(a, u - d * (float(i) + j) / 7. * radial * smoothstep(.02, .32, r)).rgb; c /= 7.; } else c = texture2D(a, u).rgb;
  if (prisma > .0004) { vec2 s = d * prisma; c.r = mix(c.r, texture2D(a, u - s).r, .85); c.b = mix(c.b, texture2D(a, u + s).b, .85); }
  c += texture2D(b, u).rgb * brillo; c *= tinte * 1.02;
  float l = dot(c, vec3(.2126, .7152, .0722)); c = max(vec3(0.), mix(vec3(l), c, sat)); c = max(vec3(0.), (pow(c, vec3(.4545)) - .5) * cont + .5); c = pow(c, vec3(2.2));
  c *= 1. - vin * smoothstep(.12, .62, dot(u - .5, u - .5)); c += flash * vec3(1., .93, .8);
  float m = max(c.r, max(c.g, c.b)); if (m > .6) { float n = .6 + .4 * (1. - exp(-(m - .6) / .62)); c *= n / m; c = mix(c, vec3(n), .35 * smoothstep(.9, 3., m)); } // las luces fuertes se suavizan sin cambiar de color
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(.0001)), vec3(1. / 2.4)) - .055, step(.0031308, c)); c += (azar(u * 1.7) - .5) * grano;
  if (golpe > .5) { // fotograma de impacto: tinta, contornos y líneas que salen del golpe
    vec2 q = (u - foco) * vec2(asp, 1.); float dist = length(q), g = (atan(q.y, q.x) / 6.28318 + .5) * 84., s = floor(g), ini = .09 + .2 * fijo(s + 7.);
    float raya = step(.42, fijo(s)) * step(abs(fract(g) - .5), .5 * clamp((dist - ini) * 2.2, 0., 1.));
    if (golpe < 2.5) { vec2 e = vec2(.0016 / asp, .0016); float borde = abs(lum(u + vec2(e.x, 0.)) - lum(u - vec2(e.x, 0.))) + abs(lum(u + vec2(0., e.y)) - lum(u - vec2(0., e.y)));
      float tinta = max(max(1. - step(.5, lum(u)), step(.11, borde)), raya); vec3 papel = vec3(1., .985, .95), negro = vec3(.05, .02, .07); c = golpe < 1.5 ? mix(papel, negro, tinta) : mix(negro, mix(papel, vec3(1., .42, .33), step(.8, fijo(s + 3.)) * raya), tinta); }
    else c = mix(c, vec3(1., .97, .85), raya * .8); }
  gl_FragColor = vec4(c, 1.); }`;
const PISOS = 4;
// Devuelve { pinta(escena, camara), talla(w, h), ajusta: valores }. Lanza un error si el móvil no puede
export function creaEfectos(T, R, muestras) {
  const gl = R.getContext(); if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw Error('sin imagen de alto rango');
  const op = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false }, esc = new T.WebGLRenderTarget(4, 4, { ...op, depthBuffer: true, samples: muestras });
  const baja = Array.from({ length: PISOS }, () => new T.WebGLRenderTarget(4, 4, op)), alza = Array.from({ length: PISOS - 1 }, () => new T.WebGLRenderTarget(4, 4, op));
  const mat = (f, u) => new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: f, uniforms: Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }])), depthTest: false, depthWrite: false });
  const mB = mat(BAJA, { a: null, px: new T.Vector2(), umbral: 0 }), mS = mat(SUBE, { a: null, b: null, px: new T.Vector2(), k: .9 }), mF = mat(FINAL, { a: null, b: null, brillo: .5, radial: 0, prisma: 0, vin: .34, cont: 1.06, sat: 1.1, grano: .022, t: 0, flash: 0, tinte: new T.Vector3(1, 1, 1), centro: new T.Vector2(.5, .62), foco: new T.Vector2(.5, .6), golpe: 0, semilla: 0, asp: .5 });
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); geo.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const hoja = new T.Mesh(geo, mB), E = new T.Scene(), cam = new T.Camera(); hoja.frustumCulled = false; E.add(hoja); const pasa = (m, a) => { hoja.material = m; R.setRenderTarget(a); R.render(E, cam); };
  return {
    v: mF.uniforms,
    talla(w, h) { mF.uniforms.asp.value = w / h; esc.setSize(w, h); baja.forEach((r, i) => r.setSize(Math.max(2, w >> i + 1), Math.max(2, h >> i + 1))); alza.forEach((r, i) => r.setSize(Math.max(2, w >> i + 1), Math.max(2, h >> i + 1))); },
    pinta(escena, camara) {
      R.setRenderTarget(esc); R.render(escena, camara); let a = esc;
      baja.forEach((r, i) => { mB.uniforms.a.value = a.texture; mB.uniforms.px.value.set(1 / a.width, 1 / a.height); mB.uniforms.umbral.value = i ? 0 : 1.3; pasa(mB, r); a = r; });
      for (let i = PISOS - 2; i >= 0; i--) { mS.uniforms.a.value = a.texture; mS.uniforms.b.value = baja[i].texture; mS.uniforms.px.value.set(1 / a.width, 1 / a.height); pasa(mS, alza[i]); a = alza[i]; }
      mF.uniforms.a.value = esc.texture; mF.uniforms.b.value = a.texture; pasa(mF, null);
    },
    fuera() { for (const r of [esc, ...baja, ...alza]) r.dispose(); for (const m of [mB, mS, mF]) m.dispose(); geo.dispose(); }
  };
}
