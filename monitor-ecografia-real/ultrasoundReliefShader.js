/**
 * monitor-ecografia-real/ultrasoundReliefShader.js
 *
 * Modulo GLSL / WebGL2 independiente (compatible tambien con Three.js ShaderMaterial)
 * para simulacion acustica Modo B por Ray-Marching 2D en tiempo real (60 FPS)
 * sobre una superficie de piel toracica con relieve y costillas definidas como SDFs elipticos.
 *
 * Replica exactamente el modelo fisico validado en `sim_tx_torax_fisica.py`:
 *  - Superficie de piel h(x) analitica continua (o textura 1D `u_reliefTex` desde ThoraxSurfaceField)
 *    con aplanamiento/compresion controlada por `u_pressure`.
 *  - Desacoplamiento por aire (gap > 0 sin gel o gap > 0.35 cm -> R = 0.999, drop-out inmediato).
 *  - Acoplamiento con gel (Z_gel = 1.48 MRayl) y refraccion por Ley de Snell (c_gel=1480 -> c_tejido=1540 m/s).
 *  - Costillas como SDFs elipticos (Z = 7.80 MRayl): cortical anterior hiperecoica + sombra posterior
 *    progresiva con atenuacion osea alta (12 dB / (cm * MHz)).
 *  - Atenuacion en tejido blando dependiente de frecuencia (0.5 * u_freqMHz * 2 * d) + TGC configurable.
 *  - Speckle acustico procedural en tiempo real orientado al PSF axial/lateral del haz.
 *
 * No modifica ni interfiere con ningun shader existente en `src/webgl3d.js` ni `bmode-engine.mjs`.
 */

// =============================================================================
// NUCLEO COMPARTIDO DE FISICA ACUSTICA EN GLSL (Ray-Marching 2D + SDFs)
// =============================================================================
const SHARED_PHYSICS_GLSL = /* glsl */ `
precision highp float;

uniform vec2  u_txPos;        // Centro de la cara activa del Tx en cm: (x_tx, z_tx)
uniform float u_txAngle;      // Inclinacion del Tx en radianes (+ eleva borde derecho)
uniform float u_txWidth;      // Ancho de la apertura lineal en cm (ej. 3.8)
uniform float u_freqMHz;      // Frecuencia central en MHz (ej. 7.5)
uniform float u_useGel;       // 0.0 = sin gel, 1.0 = con gel acustico (Z=1.48, gap <= 0.35 cm)
uniform float u_pressure;     // Compresion normalizada de la piel bajo la sonda [0.0, 1.0]

// Uniforms opcionales de calibracion, TGC, anatomia SDF y textura 1D de relieve
uniform float u_tgcGain;      // Compensacion TGC [0.0, 1.0] (default 0.70)
uniform float u_time;         // Tiempo en segundos para micro-centelleo de speckle vivo
uniform vec4  u_domain;       // (xMin, xMax, zMin, zMax) en cm (default -4, +4, 0, 8)
uniform vec4  u_rib1;         // Elipse costilla 1: (xc, zc, a, b) = (-1.6, 1.8, 0.60, 0.35)
uniform vec4  u_rib2;         // Elipse costilla 2: (xc, zc, a, b) = (+1.6, 1.8, 0.60, 0.35)
uniform float u_useReliefTex; // 0.0 = perfil analitico h(x); 1.0 = muestrear textura 1D u_reliefTex
uniform sampler2D u_reliefTex;// Textura 1D (N x 1) opcional con perfil h(x) desde ThoraxSurfaceField
uniform float u_showOverlay;  // 0.0 = Modo B puro; 1.0 = dibuja linea sutil de cara del Tx

// Constantes acusticas (identicas a sim_tx_torax_fisica.py)
const float C_GEL = 1480.0;
const float Z_GEL = 1.48;
const float C_TISSUE = 1540.0;
const float Z_TISSUE = 1.63;
const float Z_BONE = 7.80;
const float ATEN_SOFT = 0.5;          // dB / (cm * MHz)
const float ATEN_BONE = 12.0;         // dB / (cm * MHz)
const float GAP_MAX_GEL_CM = 0.35;    // 3.5 mm max puenteo de gel
const float R_AIR_DROPOUT = 0.999;

// Cuadrado seguro en GLSL (evita pow(x, 2.0) indefinido cuando x < 0 en GPUs WebGL)
float sq(float v) { return v * v; }

// -----------------------------------------------------------------------------
// 1. Funcion continua de superficie de piel h_eff(x) con relieve + compresion
// -----------------------------------------------------------------------------
float skinHeightAnalytical(float x) {
  float hBase = 0.72 + 0.032 * x * x;
  float g1 = exp(-sq((x - u_rib1.x) / 0.65));
  float g2 = exp(-sq((x - u_rib2.x) / 0.65));
  float relief = -0.24 * (g1 + g2);

  float p = clamp(u_pressure, 0.0, 1.0);
  float footprintR = max(0.5, 0.55 * u_txWidth);
  float dNorm = (x - u_txPos.x) / footprintR;
  float wTx = exp(-sq(sq(dNorm)));

  float ribStiff = clamp(g1 + g2, 0.0, 1.0);
  float flatten = 1.0 - 0.60 * p * wTx;
  float indent = 0.30 * p * wTx * (1.0 - 0.55 * ribStiff);

  return min(hBase + flatten * relief + indent, 1.25);
}

float skinHeightAt(float x) {
  if (u_useReliefTex > 0.5) {
    float u = clamp((x - u_domain.x) / max(0.001, u_domain.y - u_domain.x), 0.0, 1.0);
    // Canal R almacena h_reposo(x) normalizado a [0, 3.0 cm]
    float hTex = SAMPLE_TEX_2D(u_reliefTex, vec2(u, 0.5)).r * 3.0;
    float p = clamp(u_pressure, 0.0, 1.0);
    float footprintR = max(0.5, 0.55 * u_txWidth);
    float dNorm = (x - u_txPos.x) / footprintR;
    float wTx = exp(-sq(sq(dNorm)));
    return hTex + 0.28 * p * wTx;
  }
  return skinHeightAnalytical(x);
}

// Normal unitaria local de la piel apuntando hacia tejido (+z)
vec2 skinInwardNormal(float x) {
  float eps = 0.012;
  float dhdx = (skinHeightAt(x + eps) - skinHeightAt(x - eps)) / (2.0 * eps);
  return normalize(vec2(-dhdx, 1.0));
}

// -----------------------------------------------------------------------------
// 2. Signed Distance Field (SDF) eliptico aproximado de alta precision para costillas
//    Negativo en el interior de la costilla, 0 en cortical, positivo en tejido blando
// -----------------------------------------------------------------------------
float sdRibEllipse(vec2 p, vec4 rib) {
  vec2 q = p - rib.xy;
  vec2 ab = max(rib.zw, vec2(0.05));
  float k0 = length(q / ab);
  float k1 = length(q / (ab * ab));
  return (k0 < 1e-5) ? -min(ab.x, ab.y) : k0 * (k0 - 1.0) / max(k1, 1e-5);
}

float sdAllRibs(vec2 p) {
  return min(sdRibEllipse(p, u_rib1), sdRibEllipse(p, u_rib2));
}

// -----------------------------------------------------------------------------
// 3. Ley de Snell simplificada en 2D (gel/piel -> tejido blando)
// -----------------------------------------------------------------------------
vec2 snellRefract2D(vec2 dirInc, vec2 normalIn, float c1, float c2, out float tSnell) {
  vec2 d = normalize(dirInc);
  vec2 n = normalize(normalIn);
  float cosI = dot(d, n);
  if (cosI < 0.0) {
    n = -n;
    cosI = -cosI;
  }
  float ratio = c2 / max(c1, 1.0);
  vec2 vt = (d - cosI * n) * ratio;
  float sin2T = dot(vt, vt);
  if (sin2T >= 0.995) {
    tSnell = 0.02;
    return normalize(vt);
  }
  tSnell = 1.0;
  return normalize(vt + sqrt(max(0.0, 1.0 - sin2T)) * n);
}

// -----------------------------------------------------------------------------
// 4. Speckle acustico procedural en tiempo real (orientado al haz axial/lateral)
// -----------------------------------------------------------------------------
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

// Distribucion de envolvente speckle estilo Rayleigh (correlacionada en PSF)
float proceduralSpeckle(vec2 beamCoords, float freqMHz, float t) {
  // Mayor frecuencia = grano de speckle axial/lateral mas fino
  float freqScale = clamp(freqMHz / 6.0, 0.65, 2.2);
  vec2 p1 = vec2(beamCoords.x * 16.0 * freqScale, beamCoords.y * 26.0 * freqScale);
  vec2 p2 = p1 * 1.93 + vec2(17.4, 9.2 + sin(t * 1.3) * 0.08);
  float nRe = (valueNoise(p1) - 0.5) * 2.0 + 0.45 * (valueNoise(p2) - 0.5);
  float nIm = (valueNoise(p1 + vec2(31.7, 14.3)) - 0.5) * 2.0 + 0.45 * (valueNoise(p2 + vec2(5.1, 23.8)) - 0.5);
  float env = length(vec2(nRe, nIm));
  return clamp(env * 0.78, 0.15, 2.15);
}

// -----------------------------------------------------------------------------
// 5. Reflectividad sintetico-anatomica del tejido blando (fascias + pleura/pericardio)
// -----------------------------------------------------------------------------
float softTissueReflectivity(vec2 p, float depthUnderSkin) {
  if (depthUnderSkin < 0.0) return 0.0;
  float base = 0.15 + 0.05 * sq(sin(depthUnderSkin * 7.5 + 0.6 * p.x));
  // Fascia superficial (~0.45 cm bajo la piel)
  float fascia = 0.24 * exp(-sq((depthUnderSkin - 0.45) / 0.09));
  // Interfaz pleuro-pericardica (~2.85 cm) y pared cardiaca profunda (~5.35 cm)
  float pleura = 0.44 * exp(-sq((p.y - (2.85 + 0.03 * p.x * p.x)) / 0.11));
  float deepWall = 0.28 * exp(-sq((p.y - (5.35 + 0.02 * p.x * p.x)) / 0.14));
  return base + fascia + pleura + deepWall;
}

// -----------------------------------------------------------------------------
// 6. Evaluador principal por pixel: Ray-Marching 2D desde la cara del Tx hasta (x, z)
// -----------------------------------------------------------------------------
vec4 renderUltrasoundRelief(vec2 uv) {
  // Coordenadas fisicas (x, z) en cm: uv.y = 1 arriba (z=0), uv.y = 0 abajo (z=8)
  float x = mix(u_domain.x, u_domain.y, uv.x);
  float z = mix(u_domain.w, u_domain.z, uv.y);
  vec2 P = vec2(x, z);

  // Base ortonormal del transductor lineal
  vec2 txTang = vec2(cos(u_txAngle), -sin(u_txAngle));
  vec2 txDir  = vec2(sin(u_txAngle),  cos(u_txAngle));

  // Coordenadas del pixel P en el marco inicial de la sonda
  vec2 relP = P - u_txPos;
  float sLat = dot(relP, txTang);
  float sDep = dot(relP, txDir);

  // Dibujo opcional de la barra amarilla del transductor en la parte superior
  if (u_showOverlay > 0.5 && abs(sLat) <= u_txWidth * 0.5 && abs(sDep) < 0.055) {
    return vec4(0.98, 0.80, 0.10, 1.0);
  }

  // Fuera del cono/banda del transductor o por detras de la cara activa
  float halfW = u_txWidth * 0.5;
  if (sDep < 0.0 || abs(sLat) > halfW + 0.35) {
    return vec4(0.0, 0.0, 0.0, 1.0);
  }

  // Estimacion iterativa (2 pasos) del elemento emisor sElem cuyo rayo refractado
  // por Snell sobre la piel h_eff(x) pasa exactamente por el pixel P:
  float sElem = clamp(sLat, -halfW, halfW);
  vec2 elemPos = u_txPos + txTang * sElem;
  float hElem = skinHeightAt(elemPos.x);
  float gap = hElem - elemPos.y;
  float distToSkin = max(0.0, gap) / max(0.35, txDir.y);
  vec2 entryPt = vec2(elemPos.x + txDir.x * distToSkin, skinHeightAt(elemPos.x + txDir.x * distToSkin));
  vec2 skinN = skinInwardNormal(entryPt.x);
  float tSnell = 1.0;
  vec2 rayDir = snellRefract2D(txDir, skinN, C_GEL, C_TISSUE, tSnell);

  // Paso 2 de correccion lateral inversa para seguir la desviacion de Snell con exactitud
  float zFromEntry = max(0.0, P.y - entryPt.y);
  float xBack = P.x - (rayDir.x / max(0.25, rayDir.y)) * zFromEntry;
  vec2 backRel = vec2(xBack, skinHeightAt(xBack)) - u_txPos;
  sElem = dot(backRel, txTang);

  // Suavizado del borde lateral de la apertura del transductor
  float edgeMask = 1.0 - smoothstep(halfW - 0.06, halfW + 0.04, abs(sElem));
  if (edgeMask <= 0.001) {
    return vec4(0.0, 0.0, 0.0, 1.0);
  }

  elemPos = u_txPos + txTang * clamp(sElem, -halfW, halfW);
  hElem = skinHeightAt(elemPos.x);
  gap = hElem - elemPos.y;

  // Pixel en el espacio por encima de la piel (aire o pelicula de gel)
  float hAtP = skinHeightAt(P.x);
  if (P.y < hAtP) {
    return vec4(0.0, 0.0, 0.0, 1.0);
  }

  // Acoplamiento en interfaz Tx -> Aire / Gel -> Piel
  float rGelSkin = sq((Z_TISSUE - Z_GEL) / (Z_TISSUE + Z_GEL));
  bool airDropout = (gap > 0.0) && ((u_useGel < 0.5) || (gap > GAP_MAX_GEL_CM));
  float tCoupling = airDropout
    ? (1.0 - R_AIR_DROPOUT)
    : ((gap > 0.0) ? (1.0 - rGelSkin) : 0.996);

  if (airDropout) {
    // Caida inmediata de senal (sombra negra por aire desde la cara del Tx)
    return vec4(0.0, 0.0, 0.0, 1.0);
  }

  // Reevaluar entrada y normal local en el punto exacto del elemento corregido
  distToSkin = max(0.0, gap) / max(0.35, txDir.y);
  entryPt = vec2(elemPos.x + txDir.x * distToSkin, skinHeightAt(elemPos.x + txDir.x * distToSkin));
  skinN = skinInwardNormal(entryPt.x);
  rayDir = snellRefract2D(txDir, skinN, C_GEL, C_TISSUE, tSnell);

  float transEntryRoundTrip = sq(tCoupling * tSnell);

  // ---------------------------------------------------------------------------
  // RAY-MARCHING 2D a lo largo del rayo desde entryPt hasta el pixel P
  // Acumula atenuacion en tejido blando, cruces de cortical costal y paso oseo
  // ---------------------------------------------------------------------------
  float totalPath = max(0.0, length(P - entryPt));
  const int MAX_STEPS = 48;
  float ds = totalPath / float(MAX_STEPS);

  float rBone = sq((Z_BONE - Z_TISSUE) / (Z_BONE + Z_TISSUE));
  float tBone = 1.0 - rBone;

  float dSoft = 0.0;
  float dBone = 0.0;
  float boneTransAccum = 1.0;
  bool prevInBone = false;
  float corticalEcho = 0.0;

  for (int i = 0; i < MAX_STEPS; i++) {
    float dist = (float(i) + 0.5) * ds;
    vec2 samplePos = entryPt + rayDir * dist;
    float sdf = sdAllRibs(samplePos);
    bool inBone = (sdf <= 0.0);

    if (inBone && !prevInBone) {
      boneTransAccum *= (tBone * tBone);
    } else if (!inBone && prevInBone) {
      boneTransAccum *= (tBone * tBone);
    }

    if (inBone) {
      dBone += ds;
    } else {
      dSoft += ds;
    }
    prevInBone = inBone;
  }

  // Evaluacion en el propio punto P (para detectar cortical costal hiperecoica y dermis)
  float sdfP = sdAllRibs(P);
  bool pInBone = (sdfP <= 0.0);
  // Cortical anterior de la costilla (borde superior enfrentado al haz, donde dBone aun es muy pequena)
  float cortexBand = exp(-sq(sdfP / 0.055)) * step(dBone, 0.14);
  if (cortexBand > 0.05) {
    corticalEcho = 3.20 * rBone * cortexBand;
  }

  // Eco brillante de entrada dermica
  float depthUnderSkin = P.y - hAtP;
  float dermisEcho = 0.50 * exp(-sq(depthUnderSkin / 0.06));

  // Perdida por atenuacion ida y vuelta (dB) + compensacion TGC configurable
  float lossSoftDb = ATEN_SOFT * u_freqMHz * (2.0 * dSoft);
  float lossBoneDb = ATEN_BONE * u_freqMHz * (2.0 * dBone);
  float tgcDb = clamp(u_tgcGain, 0.0, 1.0) * ATEN_SOFT * u_freqMHz * (2.0 * (dSoft + dBone));

  float netLossDb = max(0.0, lossSoftDb + lossBoneDb - tgcDb);
  float attenFactor = pow(10.0, -netLossDb / 10.0);

  // Intensidad del eco local (la cortical anterior se evalua antes de la caida osea interna)
  float softOnlyAtten = pow(10.0, -max(0.0, lossSoftDb - tgcDb) / 10.0);
  float tissueRefl = pInBone ? 0.02 : softTissueReflectivity(P, depthUnderSkin);
  float echoIntensity =
    transEntryRoundTrip * boneTransAccum * attenFactor * (tissueRefl + dermisEcho) +
    transEntryRoundTrip * softOnlyAtten * corticalEcho;

  // Speckle acustico multiplicativo en tiempo real (espacio de haz: lateral, profundidad)
  float speckle = proceduralSpeckle(vec2(sElem, totalPath), u_freqMHz, u_time);
  float finalIntensity = echoIntensity * (0.36 + 0.64 * speckle) * edgeMask;

  // Compresion logaritmica de rango dinamico (~42 dB) a escala de grises [0, 1]
  float noiseFloor = 1.8e-4;
  float dbVal = 10.0 * log(max(finalIntensity, noiseFloor) / noiseFloor) / log(10.0);
  float gray = clamp(dbVal / 42.0, 0.0, 1.0);

  return vec4(vec3(gray), 1.0);
}
`;

// =============================================================================
// SHADERS WEBGL2 NATIVO (#version 300 es) — COMPATIBLE CON ecocardio-studio
// =============================================================================
export const ULTRASOUND_RELIEF_VERTEX_GLSL3 = `#version 300 es
precision highp float;
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

export const ULTRASOUND_RELIEF_FRAGMENT_GLSL3 = `#version 300 es
#define SAMPLE_TEX_2D texture
in vec2 v_uv;
out vec4 fragColor;
${SHARED_PHYSICS_GLSL}
void main() {
  fragColor = renderUltrasoundRelief(v_uv);
}
`;

// =============================================================================
// SHADERS GLSL ES 1.00 — LISTOS PARA Three.js ShaderMaterial (sin romper nada)
// =============================================================================
export const ULTRASOUND_RELIEF_VERTEX_THREE = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const ULTRASOUND_RELIEF_FRAGMENT_THREE = /* glsl */ `
#define SAMPLE_TEX_2D texture2D
varying vec2 vUv;
${SHARED_PHYSICS_GLSL}
void main() {
  gl_FragColor = renderUltrasoundRelief(vUv);
}
`;

/**
 * Valores por defecto de los uniforms (identicos al modelo validado en Python).
 */
export function createDefaultReliefUniforms() {
  return {
    u_txPos: [0.18, 0.52],
    u_txAngle: (6.0 * Math.PI) / 180,
    u_txWidth: 3.8,
    u_freqMHz: 7.5,
    u_useGel: 1.0,
    u_pressure: 0.35,
    u_tgcGain: 0.70,
    u_time: 0.0,
    u_domain: [-4.0, 4.0, 0.0, 8.0],
    u_rib1: [-1.6, 1.8, 0.60, 0.35],
    u_rib2: [1.6, 1.8, 0.60, 0.35],
    u_useReliefTex: 0.0,
    u_showOverlay: 1.0,
  };
}

/**
 * Helper opcional para montar directamente en un THREE.ShaderMaterial si se desea
 * usar con Three.js (sin requerir Three.js como dependencia del proyecto actual).
 */
export function createThreeShaderMaterialConfig(overrides = {}) {
  const def = { ...createDefaultReliefUniforms(), ...overrides };
  return {
    vertexShader: ULTRASOUND_RELIEF_VERTEX_THREE,
    fragmentShader: ULTRASOUND_RELIEF_FRAGMENT_THREE,
    uniforms: {
      u_txPos: { value: def.u_txPos },
      u_txAngle: { value: def.u_txAngle },
      u_txWidth: { value: def.u_txWidth },
      u_freqMHz: { value: def.u_freqMHz },
      u_useGel: { value: def.u_useGel },
      u_pressure: { value: def.u_pressure },
      u_tgcGain: { value: def.u_tgcGain },
      u_time: { value: def.u_time },
      u_domain: { value: def.u_domain },
      u_rib1: { value: def.u_rib1 },
      u_rib2: { value: def.u_rib2 },
      u_useReliefTex: { value: def.u_useReliefTex },
      u_reliefTex: { value: null },
      u_showOverlay: { value: def.u_showOverlay },
    },
  };
}

// =============================================================================
// RENDERIZADOR WEBGL2 INDEPENDIENTE A 60 FPS (listo para integrar en monitor-ecografia-real)
// =============================================================================
function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) || "Unknown shader error";
    gl.deleteShader(shader);
    throw new Error(`UltrasoundReliefShader compile error:\n${log}`);
  }
  return shader;
}

export class UltrasoundReliefRenderer {
  /**
   * @param {HTMLCanvasElement} canvas - Canvas destino para renderizado WebGL2 60 FPS
   * @param {object} [initialUniforms] - Overrides opcionales de parametros fisicos
   */
  constructor(canvas, initialUniforms = {}) {
    this.canvas = canvas;
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: "high-performance",
    });
    if (!gl) {
      throw new Error("WebGL2 no disponible para UltrasoundReliefRenderer");
    }
    this.gl = gl;
    this.uniforms = { ...createDefaultReliefUniforms(), ...initialUniforms };

    const vs = compileShader(gl, gl.VERTEX_SHADER, ULTRASOUND_RELIEF_VERTEX_GLSL3);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, ULTRASOUND_RELIEF_FRAGMENT_GLSL3);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog) || "Program link error";
      gl.deleteProgram(prog);
      throw new Error(`UltrasoundReliefShader link error:\n${log}`);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    this.program = prog;

    // Quad de pantalla completa (2 triangulos)
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const locPos = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(locPos);
    gl.vertexAttribPointer(locPos, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    // Textura 1D dummy (1x1) para que el sampler siempre este ligado sin warnings WebGL2
    this.reliefTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.reliefTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([64, 0, 0, 255])
    );
    gl.bindTexture(gl.TEXTURE_2D, null);

    // Cache de locations de uniforms
    this.loc = {};
    for (const name of [
      "u_txPos",
      "u_txAngle",
      "u_txWidth",
      "u_freqMHz",
      "u_useGel",
      "u_pressure",
      "u_tgcGain",
      "u_time",
      "u_domain",
      "u_rib1",
      "u_rib2",
      "u_useReliefTex",
      "u_reliefTex",
      "u_showOverlay",
    ]) {
      this.loc[name] = gl.getUniformLocation(prog, name);
    }
  }

  /** Actualiza uno o varios uniforms interactivos desde la UI o desde `ThoraxSurfaceField`. */
  setUniforms(patch) {
    Object.assign(this.uniforms, patch);
  }

  /**
   * Sube un perfil 1D de relieve de piel `heightsCm` (en cm, rango 0..3 cm) muestreado
   * directamente desde `ThoraxSurfaceField` a lo largo del plano del transductor.
   * @param {Float32Array|number[]} heightsCm
   */
  uploadSkinReliefProfile(heightsCm) {
    const n = heightsCm?.length || 0;
    if (n < 2) {
      this.uniforms.u_useReliefTex = 0.0;
      return;
    }
    const bytes = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const norm = Math.max(0, Math.min(1, heightsCm[i] / 3.0));
      const v = Math.round(norm * 255);
      bytes[i * 4] = v;
      bytes[i * 4 + 1] = v;
      bytes[i * 4 + 2] = v;
      bytes[i * 4 + 3] = 255;
    }
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.reliefTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    gl.bindTexture(gl.TEXTURE_2D, null);
    this.uniforms.u_useReliefTex = 1.0;
  }

  /** Renderiza un frame completo de Ray-Marching 2D a 60 FPS. */
  render(timeSec = null) {
    const gl = this.gl;
    const u = this.uniforms;
    if (typeof timeSec === "number") u.u_time = timeSec;

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.program);

    gl.uniform2f(this.loc.u_txPos, u.u_txPos[0], u.u_txPos[1]);
    gl.uniform1f(this.loc.u_txAngle, u.u_txAngle);
    gl.uniform1f(this.loc.u_txWidth, u.u_txWidth);
    gl.uniform1f(this.loc.u_freqMHz, u.u_freqMHz);
    gl.uniform1f(this.loc.u_useGel, u.u_useGel);
    gl.uniform1f(this.loc.u_pressure, u.u_pressure);
    gl.uniform1f(this.loc.u_tgcGain, u.u_tgcGain);
    gl.uniform1f(this.loc.u_time, u.u_time);
    gl.uniform4f(this.loc.u_domain, u.u_domain[0], u.u_domain[1], u.u_domain[2], u.u_domain[3]);
    gl.uniform4f(this.loc.u_rib1, u.u_rib1[0], u.u_rib1[1], u.u_rib1[2], u.u_rib1[3]);
    gl.uniform4f(this.loc.u_rib2, u.u_rib2[0], u.u_rib2[1], u.u_rib2[2], u.u_rib2[3]);
    gl.uniform1f(this.loc.u_useReliefTex, u.u_useReliefTex);
    gl.uniform1f(this.loc.u_showOverlay, u.u_showOverlay);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.reliefTex);
    gl.uniform1i(this.loc.u_reliefTex, 0);

    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindVertexArray(null);
  }

  dispose() {
    const gl = this.gl;
    if (this.reliefTex) gl.deleteTexture(this.reliefTex);
    if (this.vbo) gl.deleteBuffer(this.vbo);
    if (this.vao) gl.deleteVertexArray(this.vao);
    if (this.program) gl.deleteProgram(this.program);
  }
}
