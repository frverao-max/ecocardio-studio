/**
 * Zero-dependency WebGL2 3D Renderer for Eco Corazón Level 1 Trainer.
 * Supports 3 visual styles:
 * - "anime": Anime Cel-Shading (3-4 smooth-stepped toon bands, colored indigo/warm shadows,
 *            crisp specular pops, inverted-hull ink outlines & silhouette crease ink)
 * - "paper": Atlas Papel (light anatomical-plate illustration style on warm ivory paper + espresso ink)
 * - "soft" : Studio Soft (clean warm matte organic 3-point lighting)
 *
 * Also supports depth-sorted translucency, 3D ultrasound beam + Notch ribbon,
 * Blender Hand/Pan camera movement, 3D->2D projection, and ray-picking hover tooltips.
 */

const VERT_SRC = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;

uniform mat4 uViewProj;
out vec3 vWorldPos;
out vec3 vNormal;

void main() {
  vWorldPos = aPosition;
  vNormal = aNormal;
  gl_Position = uViewProj * vec4(aPosition, 1.0);
}
`;

const OUTLINE_VERT_SRC = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;

uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform float uOutlineWidth;
out vec3 vWorldPos;

void main() {
  float dist = length(uCamPos - aPosition);
  float w = uOutlineWidth * clamp(dist / 24.0, 0.42, 2.25);
  vec3 n = length(aNormal) > 0.0001 ? normalize(aNormal) : vec3(0.0, 1.0, 0.0);
  vec3 extruded = aPosition + n * w;
  vWorldPos = extruded;
  gl_Position = uViewProj * vec4(extruded, 1.0);
}
`;

const OUTLINE_FRAG_SRC = `#version 300 es
precision highp float;
in vec3 vWorldPos;
uniform vec3 uInkColor;
uniform vec3 uBeamOrigin;
uniform vec3 uBeamNormal;
uniform float uClipSide;
out vec4 outColor;

void main() {
  if (uClipSide != 0.0) {
    float pd = dot(vWorldPos - uBeamOrigin, uBeamNormal);
    if (pd * uClipSide > 0.04) discard;
  }
  outColor = vec4(uInkColor, 1.0);
}
`;

const FRAG_SRC = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vNormal;

uniform vec3 uCamPos;
uniform vec4 uColor;
uniform float uEmissive;
uniform float uHighlight;
uniform float uShininess;
uniform int uStyleMode;       // 0 = anime, 1 = paper, 2 = soft, 3 = hyrule
uniform vec3 uInkColor;
uniform float uInkStrength;   // 0..1 silhouette crease ink

// Real-time 3D Ultrasound Scan Plane Intersection Glow & Live 3D Cross-Section Clipping
uniform vec3 uBeamOrigin;
uniform vec3 uBeamNormal;
uniform vec3 uBeamDir;
uniform vec3 uBeamMark;
uniform vec4 uBeamParams;     // x=halfWidthTop, y=spreadSlope, z=depthCm, w=cutBandHalfThick
uniform float uBeamSliceGlow; // 1.0 for anatomy when beam is active, 0.0 for probe/beam/gizmos
uniform float uClipSide;      // 0.0=off, +1.0 or -1.0=peel camera-facing half along beam plane

out vec4 outColor;

void main() {
  float planeDist = dot(vWorldPos - uBeamOrigin, uBeamNormal);
  if (uClipSide != 0.0 && planeDist * uClipSide > 0.04) {
    discard;
  }

  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCamPos - vWorldPos);

  vec3 L1 = normalize(vec3(0.42, 0.78, 0.85));
  vec3 L2 = normalize(vec3(-0.78, -0.28, 0.56));
  vec3 L3 = normalize(vec3(0.08, 0.52, -0.88));

  float ndotl1 = dot(N, L1);
  float ndotv = clamp(dot(N, V), 0.0, 1.0);
  vec3 base = uColor.rgb;
  vec3 lit;

  if (uStyleMode == 3) {
    // === ZELDA: HYRULE PAINTERLY CEL-SHADING (BotW / TotK) ===
    // Warm sunlit golden key + cool cerulean/sage sky-bounce shadows + soft golden rim
    float wrap = ndotl1 * 0.5 + 0.5;
    float fill = max(dot(N, L2), 0.0) * 0.18;
    float tone = clamp(wrap + fill, 0.0, 1.0);

    float b1 = smoothstep(0.27, 0.34, tone);
    float b2 = smoothstep(0.55, 0.62, tone);
    float b3 = smoothstep(0.83, 0.90, tone);

    vec3 deepShadow = base * vec3(0.46, 0.55, 0.63) + vec3(0.025, 0.04, 0.05);
    vec3 midShadow  = base * vec3(0.76, 0.80, 0.82);
    vec3 midLit     = base * vec3(0.99, 0.98, 0.94);
    vec3 keyLit     = mix(base * vec3(1.11, 1.08, 0.97), vec3(1.0, 0.97, 0.86), 0.15);

    lit = mix(deepShadow, midShadow, b1);
    lit = mix(lit, midLit, b2);
    lit = mix(lit, keyLit, b3);

    vec3 H1 = normalize(L1 + V);
    float specRaw = pow(max(dot(N, H1), 0.0), max(14.0, uShininess * 0.9));
    float specBand = smoothstep(0.48, 0.58, specRaw) * 0.22;
    lit += vec3(1.0, 0.96, 0.85) * specBand;

    // Warm Hyrule sunlight rim on lit edge
    float rim = smoothstep(0.68, 0.78, 1.0 - ndotv) * b2;
    lit += vec3(1.0, 0.95, 0.80) * rim * 0.20;

    // Refined charcoal-olive ink crease line
    if (uInkStrength > 0.01 && uColor.a >= 0.65) {
      float edgeInk = smoothstep(0.29, 0.14, ndotv) * uInkStrength;
      lit = mix(lit, uInkColor, edgeInk * 0.58);
    }
  } else if (uStyleMode == 0 || uStyleMode == 1) {
    // === ZONAI / ANIME CEL-SHADING & ATLAS PAPEL ===
    float wrap = ndotl1 * 0.5 + 0.5;
    float fill = max(dot(N, L2), 0.0) * 0.16;
    float tone = clamp(wrap + fill, 0.0, 1.0);

    float b1 = smoothstep(0.28, 0.33, tone);
    float b2 = smoothstep(0.56, 0.61, tone);
    float b3 = smoothstep(0.84, 0.89, tone);

    vec3 deepShadow = (uStyleMode == 0)
      ? base * vec3(0.42, 0.37, 0.54) + vec3(0.03, 0.02, 0.05)
      : base * vec3(0.56, 0.49, 0.46) + vec3(0.02, 0.015, 0.01);
    vec3 midShadow = (uStyleMode == 0)
      ? base * vec3(0.76, 0.72, 0.80)
      : base * vec3(0.82, 0.78, 0.75);
    vec3 midLit = (uStyleMode == 0)
      ? base * vec3(1.06, 1.03, 0.98)
      : base * vec3(0.95, 0.92, 0.87);
    vec3 keyLit = (uStyleMode == 0)
      ? mix(base * vec3(1.18, 1.14, 1.05), vec3(1.0, 0.97, 0.92), 0.16)
      : mix(base * vec3(1.04, 1.01, 0.96), vec3(0.99, 0.96, 0.90), 0.10);

    lit = mix(deepShadow, midShadow, b1);
    lit = mix(lit, midLit, b2);
    lit = mix(lit, keyLit, b3);

    vec3 H1 = normalize(L1 + V);
    float specRaw = pow(max(dot(N, H1), 0.0), max(12.0, uShininess * 0.85));
    float specBand = smoothstep(0.46, 0.56, specRaw) * (uStyleMode == 0 ? 0.28 : 0.22);
    lit += vec3(1.0, 0.97, 0.92) * specBand;

    float rim = smoothstep(0.68, 0.78, 1.0 - ndotv) * b2;
    vec3 rimCol = (uStyleMode == 0) ? vec3(1.0, 0.92, 0.82) : vec3(1.0, 0.98, 0.93);
    lit += rimCol * rim * (uStyleMode == 0 ? 0.22 : 0.14);

    if (uInkStrength > 0.01 && uColor.a >= 0.65) {
      float edgeInk = smoothstep(0.32, 0.16, ndotv) * uInkStrength;
      lit = mix(lit, uInkColor, edgeInk * (uStyleMode == 1 ? 0.68 : 0.55));
    }
  } else {
    // === STUDIO SOFT (WARM MATTE ORGANIC SHADING) ===
    float wrap1 = clamp((ndotl1 + 0.25) / 1.25, 0.0, 1.0);
    float diff2 = max(dot(N, L2), 0.0) * 0.34;
    float diff3 = max(dot(N, L3), 0.0) * 0.22;
    vec3 H1 = normalize(L1 + V);
    float spec = pow(max(dot(N, H1), 0.0), uShininess) * 0.22;
    float fresnel = pow(1.0 - ndotv, 3.0) * 0.18;

    vec3 shadowTint = base * vec3(0.34, 0.31, 0.36);
    vec3 warmKey = base * vec3(1.05, 1.01, 0.95) * (wrap1 * 0.68 + diff2 + diff3);
    lit = shadowTint + warmKey + vec3(1.0, 0.97, 0.93) * spec + base * fresnel;
  }

  lit += base * uEmissive;
  lit = mix(lit, vec3(1.0, 0.96, 0.88), uHighlight * 0.30);

  // Luminous 3D laser cut contour right where the ultrasound plane slices each anatomical structure
  if (uBeamSliceGlow > 0.5) {
    float dep = dot(vWorldPos - uBeamOrigin, uBeamDir);
    float lat = dot(vWorldPos - uBeamOrigin, uBeamMark);
    float latLimit = uBeamParams.x + max(dep, 0.0) * uBeamParams.y + 0.16;
    if (dep >= -0.05 && dep <= uBeamParams.z + 0.18 && abs(lat) <= latLimit) {
      float absD = abs(planeDist);
      float bandW = uBeamParams.w;
      float core = 1.0 - smoothstep(0.025, bandW, absD);
      float halo = (1.0 - smoothstep(bandW, bandW * 2.8, absD)) * 0.30;
      float notchSide = smoothstep(latLimit * 0.25, latLimit * 0.88, lat);
      vec3 cutCol = mix(vec3(0.14, 0.98, 0.86), vec3(1.0, 0.78, 0.20), notchSide);
      lit = mix(lit, cutCol, clamp(core * 0.90 + halo, 0.0, 0.94));
      if (uClipSide != 0.0 && !gl_FrontFacing) {
        lit = mix(lit, cutCol * 0.85, 0.22);
      }
    }
  }

  outColor = vec4(clamp(lit, 0.0, 1.0), uColor.a);
}
`;

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s) || "Shader compile error");
  }
  return s;
}

function linkProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) || "Program link error");
  }
  return prog;
}

function mat4Perspective(fovY, aspect, near, far) {
  const f = 1 / Math.tan(fovY * 0.5);
  const nf = 1 / (near - far);
  const m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[10] = (far + near) * nf;
  m[11] = -1;
  m[14] = 2 * far * near * nf;
  return m;
}

function mat4LookAt(eye, target, up) {
  let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len; zy /= len; zz /= len;

  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz) || 1;
  xx /= len; xy /= len; xz /= len;

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  const m = new Float32Array(16);
  m[0] = xx; m[1] = yx; m[2] = zx; m[3] = 0;
  m[4] = xy; m[5] = yy; m[6] = zy; m[7] = 0;
  m[8] = xz; m[9] = yz; m[10] = zz; m[11] = 0;
  m[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
  m[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
  m[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
  m[15] = 1;
  return m;
}

function mat4Mul(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[0 * 4 + r] * b[c * 4 + 0] +
        a[1 * 4 + r] * b[c * 4 + 1] +
        a[2 * 4 + r] * b[c * 4 + 2] +
        a[3 * 4 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

function rayHitsAabb(ro, rd, min, max) {
  let tMin = -Infinity;
  let tMax = Infinity;
  for (let i = 0; i < 3; i++) {
    const inv = Math.abs(rd[i]) > 1e-8 ? 1 / rd[i] : 1e8;
    let t0 = (min[i] - ro[i]) * inv;
    let t1 = (max[i] - ro[i]) * inv;
    if (t0 > t1) [t0, t1] = [t1, t0];
    if (t0 > tMin) tMin = t0;
    if (t1 < tMax) tMax = t1;
    if (tMax < tMin) return null;
  }
  return tMax >= 0 ? Math.max(0, tMin) : null;
}

function rayHitsTriangle(ro, rd, ax, ay, az, bx, by, bz, cx, cy, cz) {
  const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
  const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
  const px = rd[1] * e2z - rd[2] * e2y;
  const py = rd[2] * e2x - rd[0] * e2z;
  const pz = rd[0] * e2y - rd[1] * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-7) return null;
  const invDet = 1 / det;
  const tx = ro[0] - ax, ty = ro[1] - ay, tz = ro[2] - az;
  const u = (tx * px + ty * py + tz * pz) * invDet;
  if (u < 0 || u > 1) return null;
  const qx = ty * e1z - tz * e1y;
  const qy = tz * e1x - tx * e1z;
  const qz = tx * e1y - ty * e1x;
  const v = (rd[0] * qx + rd[1] * qy + rd[2] * qz) * invDet;
  if (v < 0 || u + v > 1) return null;
  const t = (e2x * qx + e2y * qy + e2z * qz) * invDet;
  return t > 0.05 ? t : null;
}

const STYLE_CONFIG = {
  hyrule: {
    mode: 3,
    clear: [0.842, 0.896, 0.872, 1.0],      // Sunlit Hyrule celadon-sky mist (BotW/TotK daylight)
    ink: [0.145, 0.185, 0.165],             // Deep forest-charcoal ink
    outlineWidth: 0.084,
    beamFan: [0.06, 0.72, 0.62, 0.30],      // Luminous Zonai jade-teal scan plane
    beamNotch: [0.95, 0.64, 0.12, 0.98],    // Hylian antique gold Notch edge
    beamFar: [0.08, 0.78, 0.68, 0.82],
    beamTick: [0.76, 0.99, 0.94, 0.68],
  },
  zonai: {
    mode: 0,
    clear: [0.094, 0.132, 0.128, 1.0],      // Ancient Zonai obsidian-jade twilight (TotK Temple)
    ink: [0.042, 0.068, 0.064],             // Deep obsidian-jade ink
    outlineWidth: 0.086,
    beamFan: [0.18, 0.92, 0.80, 0.32],      // Glowing Zonai turquoise scan plane
    beamNotch: [1.0, 0.78, 0.22, 0.98],     // Zonai antique gold Notch edge
    beamFar: [0.22, 0.96, 0.84, 0.84],
    beamTick: [0.78, 1.0, 0.95, 0.72],
  },
  paper: {
    mode: 1,
    clear: [0.949, 0.925, 0.878, 1.0],      // Warm anatomical-plate ivory paper
    ink: [0.135, 0.105, 0.088],             // Classic espresso-sepia ink
    outlineWidth: 0.092,
    beamFan: [0.10, 0.62, 0.54, 0.28],
    beamNotch: [0.92, 0.46, 0.08, 0.98],
    beamFar: [0.10, 0.64, 0.56, 0.80],
    beamTick: [0.85, 0.97, 0.94, 0.65],
  },
  anime: {
    mode: 0,
    clear: [0.102, 0.096, 0.124, 1.0],      // Warm studio graphite-plum
    ink: [0.065, 0.052, 0.095],             // Rich indigo-charcoal manga ink
    outlineWidth: 0.088,
    beamFan: [0.26, 0.88, 0.76, 0.30],
    beamNotch: [0.98, 0.66, 0.18, 0.98],
    beamFar: [0.30, 0.92, 0.80, 0.82],
    beamTick: [0.82, 0.99, 0.95, 0.70],
  },
  soft: {
    mode: 2,
    clear: [0.112, 0.118, 0.132, 1.0],      // Warm neutral studio slate
    ink: [0.08, 0.08, 0.10],
    outlineWidth: 0.0,
    beamFan: [0.24, 0.86, 0.76, 0.30],
    beamNotch: [0.98, 0.68, 0.20, 0.96],
    beamFar: [0.28, 0.90, 0.80, 0.80],
    beamTick: [0.82, 0.98, 0.94, 0.68],
  },
};

export class Viewport3D {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext("webgl2", {
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: false,
      powerPreference: "high-performance",
    });
    if (!gl) throw new Error("WebGL2 is required for 3D rendering");
    this.gl = gl;

    this.program = linkProgram(gl, VERT_SRC, FRAG_SRC);
    this.loc = {
      uViewProj: gl.getUniformLocation(this.program, "uViewProj"),
      uCamPos: gl.getUniformLocation(this.program, "uCamPos"),
      uColor: gl.getUniformLocation(this.program, "uColor"),
      uEmissive: gl.getUniformLocation(this.program, "uEmissive"),
      uHighlight: gl.getUniformLocation(this.program, "uHighlight"),
      uShininess: gl.getUniformLocation(this.program, "uShininess"),
      uStyleMode: gl.getUniformLocation(this.program, "uStyleMode"),
      uInkColor: gl.getUniformLocation(this.program, "uInkColor"),
      uInkStrength: gl.getUniformLocation(this.program, "uInkStrength"),
      uBeamOrigin: gl.getUniformLocation(this.program, "uBeamOrigin"),
      uBeamNormal: gl.getUniformLocation(this.program, "uBeamNormal"),
      uBeamDir: gl.getUniformLocation(this.program, "uBeamDir"),
      uBeamMark: gl.getUniformLocation(this.program, "uBeamMark"),
      uBeamParams: gl.getUniformLocation(this.program, "uBeamParams"),
      uBeamSliceGlow: gl.getUniformLocation(this.program, "uBeamSliceGlow"),
      uClipSide: gl.getUniformLocation(this.program, "uClipSide"),
    };

    this.outlineProgram = linkProgram(gl, OUTLINE_VERT_SRC, OUTLINE_FRAG_SRC);
    this.outlineLoc = {
      uViewProj: gl.getUniformLocation(this.outlineProgram, "uViewProj"),
      uCamPos: gl.getUniformLocation(this.outlineProgram, "uCamPos"),
      uOutlineWidth: gl.getUniformLocation(this.outlineProgram, "uOutlineWidth"),
      uInkColor: gl.getUniformLocation(this.outlineProgram, "uInkColor"),
      uBeamOrigin: gl.getUniformLocation(this.outlineProgram, "uBeamOrigin"),
      uBeamNormal: gl.getUniformLocation(this.outlineProgram, "uBeamNormal"),
      uClipSide: gl.getUniformLocation(this.outlineProgram, "uClipSide"),
    };

    // Per-mesh GPU buffer cache (avoids re-uploading 330k+ triangles twice per frame!)
    this.meshCache = new WeakMap();

    // Shared scratch VAO for short-lived dynamic geometry (beam fan, gizmo arcs)
    this.vao = gl.createVertexArray();
    this.posBuf = gl.createBuffer();
    this.normBuf = gl.createBuffer();
    this.idxBuf = gl.createBuffer();

    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.normBuf);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idxBuf);
    gl.bindVertexArray(null);

    this.isSoftwareGpu = false;
    this.isTouchDevice =
      typeof window !== "undefined" &&
      (window.matchMedia?.("(pointer: coarse)")?.matches || (navigator.maxTouchPoints || 0) > 0);
    try {
      const dbg = gl.getExtension("WEBGL_debug_renderer_info");
      if (dbg) {
        const rend = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "");
        this.isSoftwareGpu = /SwiftShader|llvmpipe|Software|Basic Render/i.test(rend);
      }
    } catch (_) {
      // Ignore if debug renderer info is unavailable
    }

    this.lastViewProj = new Float32Array(16);
    this.lastCamPos = [0, 0, 22];
    this.lastCamBasis = null;
    this.pickables = [];
  }

  resize() {
    const maxDpr = this.isSoftwareGpu ? 1.0 : this.isTouchDevice ? 1.25 : 1.5;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  computeCamera(camera) {
    const { yaw, pitch, distance, target } = camera;
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const eye = [
      target[0] + distance * cp * sy,
      target[1] + distance * sp,
      target[2] + distance * cp * cy,
    ];
    const up = [0, 1, 0];
    const aspect = Math.max(0.25, this.canvas.width / Math.max(1, this.canvas.height));
    const baseFov = (42 * Math.PI) / 180;
    const fov = aspect < 1.15
      ? Math.min((64 * Math.PI) / 180, 2 * Math.atan(Math.tan(baseFov * 0.5) / Math.max(0.55, aspect / 1.15)))
      : baseFov;
    const proj = mat4Perspective(fov, aspect, 0.25, 180);
    const view = mat4LookAt(eye, target, up);
    const viewProj = mat4Mul(proj, view);

    let fx = target[0] - eye[0], fy = target[1] - eye[1], fz = target[2] - eye[2];
    const fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl; fy /= fl; fz /= fl;
    let rx = fy * up[2] - fz * up[1];
    let ry = fz * up[0] - fx * up[2];
    let rz = fx * up[1] - fy * up[0];
    const rl = Math.hypot(rx, ry, rz) || 1;
    rx /= rl; ry /= rl; rz /= rl;
    const ux = ry * fz - rz * fy;
    const uy = rz * fx - rx * fz;
    const uz = rx * fy - ry * fx;

    this.lastViewProj = viewProj;
    this.lastCamPos = eye;
    this.lastCamBasis = { eye, forward: [fx, fy, fz], right: [rx, ry, rz], up: [ux, uy, uz], fov, aspect };
    return { eye, viewProj };
  }

  bindMeshVao(mesh) {
    const gl = this.gl;
    // Ephemeral per-frame meshes (beam fan, probe transforms, Blender gizmos) ALWAYS reuse the single scratch VAO (zero GPU leaks!)
    if (mesh.ephemeral || (mesh.indices.length < 600 && mesh._gpuVersion === undefined)) {
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.STREAM_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.normBuf);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.normals, gl.STREAM_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idxBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STREAM_DRAW);
      return;
    }

    const ver = mesh._gpuVersion ?? 0;
    let entry = this.meshCache.get(mesh);
    if (!entry) {
      const vao = gl.createVertexArray();
      const posBuf = gl.createBuffer();
      const normBuf = gl.createBuffer();
      const idxBuf = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.normals, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);

      entry = {
        vao,
        posBuf,
        normBuf,
        idxBuf,
        version: ver,
        posLen: mesh.positions.length,
        normRef: mesh.normals,
      };
      this.meshCache.set(mesh, entry);
      return;
    }

    gl.bindVertexArray(entry.vao);
    if (entry.version !== ver) {
      gl.bindBuffer(gl.ARRAY_BUFFER, entry.posBuf);
      if (mesh.positions.length === entry.posLen) {
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.positions);
      } else {
        gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.DYNAMIC_DRAW);
        entry.posLen = mesh.positions.length;
      }
      if (mesh.normals !== entry.normRef || mesh._normalsDirty) {
        gl.bindBuffer(gl.ARRAY_BUFFER, entry.normBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.normals);
        entry.normRef = mesh.normals;
        mesh._normalsDirty = false;
      }
      entry.version = ver;
    }
  }

  drawMesh(mesh, colorRgba, emissive = 0, highlight = 0, shininess = 28, inkStrength = 0) {
    const gl = this.gl;
    this.bindMeshVao(mesh);
    gl.uniform4f(this.loc.uColor, colorRgba[0], colorRgba[1], colorRgba[2], colorRgba[3]);
    gl.uniform1f(this.loc.uEmissive, emissive);
    gl.uniform1f(this.loc.uHighlight, highlight);
    gl.uniform1f(this.loc.uShininess, shininess);
    gl.uniform1f(this.loc.uInkStrength, inkStrength);
    gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_INT, 0);
  }

  drawOutlineMesh(mesh, outlineWidth) {
    const gl = this.gl;
    this.bindMeshVao(mesh);
    gl.uniform1f(this.outlineLoc.uOutlineWidth, outlineWidth);
    gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_INT, 0);
  }

  /** Build the 3D ultrasound scan plane fan/rectangle + colored Notch/Opposite/Distal edges + 1cm depth ticks. */
  buildBeamMeshes(pose, probeSpec, depthCm) {
    const [ox, oy, oz] = pose.origin;
    const [mx, my, mz] = pose.markDir;
    const [bx, by, bz] = pose.beamDir;
    const [nx, ny, nz] = pose.planeNormal;

    const pt = (lat, dep) => [
      ox + mx * lat + bx * dep,
      oy + my * lat + by * dep,
      oz + mz * lat + bz * dep,
    ];

    const halfW = probeSpec.footprintWidthCm * 0.5;
    let halfTop = halfW;
    let spreadSlope = 0.0;
    let topL, topR, botL, botR;

    if (probeSpec.sectorType === "linear") {
      halfTop = halfW;
      spreadSlope = 0.0;
      topL = pt(-halfW, 0.05);
      topR = pt(halfW, 0.05);
      botL = pt(-halfW, depthCm);
      botR = pt(halfW, depthCm);
    } else if (probeSpec.sectorType === "curvilinear") {
      const halfAng = ((probeSpec.apertureDeg * 0.5) * Math.PI) / 180;
      halfTop = halfW;
      spreadSlope = Math.tan(halfAng) * 0.65;
      const spread = halfW + spreadSlope * depthCm;
      topL = pt(-halfW, 0.05);
      topR = pt(halfW, 0.05);
      botL = pt(-spread, depthCm);
      botR = pt(spread, depthCm);
    } else {
      const halfAng = ((probeSpec.apertureDeg * 0.5) * Math.PI) / 180;
      halfTop = 0.35;
      spreadSlope = Math.tan(halfAng);
      const spread = halfTop + spreadSlope * depthCm;
      topL = pt(-halfTop, 0.05);
      topR = pt(halfTop, 0.05);
      botL = pt(-spread, depthCm);
      botR = pt(spread, depthCm);
    }

    const fanPos = new Float32Array([...topL, ...topR, ...botR, ...botL]);
    const fanNorm = new Float32Array([nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz]);
    const fanIdx = new Uint32Array([0, 1, 2, 0, 2, 3]);
    const fan = {
      positions: fanPos,
      normals: fanNorm,
      indices: fanIdx,
      bounds: {
        min: [
          Math.min(topL[0], topR[0], botL[0], botR[0]),
          Math.min(topL[1], topR[1], botL[1], botR[1]),
          Math.min(topL[2], topR[2], botL[2], botR[2]),
        ],
        max: [
          Math.max(topL[0], topR[0], botL[0], botR[0]),
          Math.max(topL[1], topR[1], botL[1], botR[1]),
          Math.max(topL[2], topR[2], botL[2], botR[2]),
        ],
      },
    };

    const makeEdgeRibbon = (pA, pB, w = 0.14) => {
      const p0 = [pA[0] + nx * w, pA[1] + ny * w, pA[2] + nz * w];
      const p1 = [pA[0] - nx * w, pA[1] - ny * w, pA[2] - nz * w];
      const p2 = [pB[0] - nx * w, pB[1] - ny * w, pB[2] - nz * w];
      const p3 = [pB[0] + nx * w, pB[1] + ny * w, pB[2] + nz * w];
      return {
        positions: new Float32Array([...p0, ...p1, ...p2, ...p3]),
        normals: new Float32Array([mx, my, mz, mx, my, mz, mx, my, mz, mx, my, mz]),
        indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
      };
    };

    // Build crisp 1 cm depth guide strips across the beam plane (every 1 cm for linear, every 2 cm for deep heart)
    const tickStep = depthCm > 10 ? 2 : 1;
    const tPos = [];
    const tNorm = [];
    const tIdx = [];
    let vBase = 0;
    const thick = 0.045;
    for (let d = tickStep; d < depthCm - 0.35; d += tickStep) {
      const wLat = halfTop + spreadSlope * d;
      const a0 = pt(-wLat, d - thick);
      const a1 = pt(wLat, d - thick);
      const a2 = pt(wLat, d + thick);
      const a3 = pt(-wLat, d + thick);
      tPos.push(...a0, ...a1, ...a2, ...a3);
      tNorm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz);
      tIdx.push(vBase, vBase + 1, vBase + 2, vBase, vBase + 2, vBase + 3);
      vBase += 4;
    }

    return {
      fan,
      halfTop,
      spreadSlope,
      notchEdge: makeEdgeRibbon(topR, botR, 0.17),
      farEdge: makeEdgeRibbon(topL, botL, 0.11),
      distalEdge: makeEdgeRibbon(botL, botR, 0.10),
      depthTicks:
        tIdx.length > 0
          ? {
              positions: new Float32Array(tPos),
              normals: new Float32Array(tNorm),
              indices: new Uint32Array(tIdx),
            }
          : null,
    };
  }

  render({
    camera,
    drawList,
    beamPose,
    probeSpec,
    depthCm,
    showBeam,
    sliceCut3D = false,
    hoveredId,
    visualStyle = "hyrule",
    showInk = true,
    inkWidthScale = 0.95,
    fastOutlineMode = false,
  }) {
    this.resize();
    const gl = this.gl;
    const style = STYLE_CONFIG[visualStyle] || STYLE_CONFIG.hyrule;
    const useInk = showInk && style.mode !== 2;

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(style.clear[0], style.clear[1], style.clear[2], style.clear[3]);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);

    const { eye, viewProj } = this.computeCamera(camera);

    const opaque = [];
    const transparent = [];
    const overlay = [];
    this.pickables = [];

    for (const item of drawList) {
      if (!item.mesh || !item.visible) continue;
      if (item.pickId) this.pickables.push(item);
      if (item.alwaysOnTop) overlay.push(item);
      else if ((item.opacity ?? 1) >= 0.92) opaque.push(item);
      else transparent.push(item);
    }

    // Prepare real-time beam plane & optional 3D slice clipping parameters
    const hasBeam = Boolean((showBeam || sliceCut3D) && beamPose && probeSpec);
    const beam = hasBeam ? this.buildBeamMeshes(beamPose, probeSpec, depthCm) : null;
    const bOrig = beamPose ? beamPose.origin : [0, 0, 0];
    const bNorm = beamPose ? beamPose.planeNormal : [0, 1, 0];
    const bDir = beamPose ? beamPose.beamDir : [0, 0, -1];
    const bMark = beamPose ? beamPose.markDir : [-1, 0, 0];
    let activeClipSide = 0.0;
    if (sliceCut3D && beamPose) {
      const camDot =
        (eye[0] - bOrig[0]) * bNorm[0] +
        (eye[1] - bOrig[1]) * bNorm[1] +
        (eye[2] - bOrig[2]) * bNorm[2];
      activeClipSide = camDot >= 0 ? 1.0 : -1.0;
    }

    // 1. Inverted-Hull Ink Outline Pass (back-face extruded silhouettes for solid meshes)
    const baseOutlineW = style.outlineWidth * inkWidthScale;
    const skipDenseOutline = fastOutlineMode || this.isSoftwareGpu;
    if (useInk && baseOutlineW > 0.002) {
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT);
      gl.useProgram(this.outlineProgram);
      gl.uniformMatrix4fv(this.outlineLoc.uViewProj, false, viewProj);
      gl.uniform3f(this.outlineLoc.uCamPos, eye[0], eye[1], eye[2]);
      gl.uniform3f(this.outlineLoc.uInkColor, style.ink[0], style.ink[1], style.ink[2]);
      gl.uniform3f(this.outlineLoc.uBeamOrigin, bOrig[0], bOrig[1], bOrig[2]);
      gl.uniform3f(this.outlineLoc.uBeamNormal, bNorm[0], bNorm[1], bNorm[2]);

      for (const item of opaque) {
        if (item.noOutline) continue;
        if (skipDenseOutline && item.mesh.indices.length > 12000) continue;
        gl.uniform1f(this.outlineLoc.uClipSide, item.isAnatomy ? activeClipSide : 0.0);
        const scale = item.outlineScale ?? 1.0;
        this.drawOutlineMesh(item.mesh, baseOutlineW * scale);
      }
      gl.disable(gl.CULL_FACE);
    }

    // 2. Main Opaque Pass (Anime Cel / Atlas Papel / Studio Soft + Luminous 3D Cut Contours)
    gl.useProgram(this.program);
    gl.uniformMatrix4fv(this.loc.uViewProj, false, viewProj);
    gl.uniform3f(this.loc.uCamPos, eye[0], eye[1], eye[2]);
    gl.uniform1i(this.loc.uStyleMode, style.mode);
    gl.uniform3f(this.loc.uInkColor, style.ink[0], style.ink[1], style.ink[2]);
    gl.uniform3f(this.loc.uBeamOrigin, bOrig[0], bOrig[1], bOrig[2]);
    gl.uniform3f(this.loc.uBeamNormal, bNorm[0], bNorm[1], bNorm[2]);
    gl.uniform3f(this.loc.uBeamDir, bDir[0], bDir[1], bDir[2]);
    gl.uniform3f(this.loc.uBeamMark, bMark[0], bMark[1], bMark[2]);
    const bandHalfThick = sliceCut3D ? 0.24 : 0.16;
    gl.uniform4f(
      this.loc.uBeamParams,
      beam ? beam.halfTop : 2.0,
      beam ? beam.spreadSlope : 0.0,
      depthCm || 6.0,
      bandHalfThick
    );

    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.disable(gl.CULL_FACE);
    for (const item of opaque) {
      const hi = hoveredId && item.pickId === hoveredId ? 1.0 : 0.0;
      const inkS = useInk && !item.noOutline ? (item.inkStrength ?? 0.85) : 0.0;
      const allowGlow = hasBeam && item.isAnatomy ? 1.0 : 0.0;
      const itemClip = item.isAnatomy ? activeClipSide : 0.0;
      gl.uniform1f(this.loc.uBeamSliceGlow, allowGlow);
      gl.uniform1f(this.loc.uClipSide, itemClip);
      this.drawMesh(item.mesh, [...item.color3D, 1.0], item.emissive || 0, hi, item.shininess || 32, inkS);
    }

    // 3. Transparent Pass (sorted back-to-front by center distance to camera)
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);

    transparent.sort((a, b) => {
      const ca = a.mesh.bounds?.center || [0, 0, 0];
      const cb = b.mesh.bounds?.center || [0, 0, 0];
      const da = Math.hypot(ca[0] - eye[0], ca[1] - eye[1], ca[2] - eye[2]);
      const db = Math.hypot(cb[0] - eye[0], cb[1] - eye[1], cb[2] - eye[2]);
      return db - da;
    });

    for (const item of transparent) {
      const hi = hoveredId && item.pickId === hoveredId ? 1.0 : 0.0;
      const inkS = useInk && !item.noOutline && item.opacity >= 0.68 ? 0.55 : 0.0;
      const allowGlow = hasBeam && item.isAnatomy ? 1.0 : 0.0;
      const itemClip = item.isAnatomy ? activeClipSide : 0.0;
      gl.uniform1f(this.loc.uBeamSliceGlow, allowGlow);
      gl.uniform1f(this.loc.uClipSide, itemClip);
      this.drawMesh(item.mesh, [...item.color3D, item.opacity], item.emissive || 0, hi, item.shininess || 24, inkS);
    }

    // 4. Luminous Ultrasound Beam Fan + Depth Ticks + Bold Notch/Opposite/Distal Edges
    gl.uniform1f(this.loc.uBeamSliceGlow, 0.0);
    gl.uniform1f(this.loc.uClipSide, 0.0);
    if (showBeam && beam) {
      const hiBeam = hoveredId === "beam" ? 1.0 : 0.0;
      const fanRgba = sliceCut3D
        ? [style.beamFan[0], style.beamFan[1], style.beamFan[2], style.beamFan[3] * 0.55]
        : style.beamFan;
      this.drawMesh(beam.fan, fanRgba, 0.55, hiBeam, 12, 0.0);
      if (beam.depthTicks) {
        this.drawMesh(beam.depthTicks, style.beamTick || [0.78, 0.99, 0.95, 0.68], 0.75, 0, 12, 0.0);
      }
      this.drawMesh(beam.notchEdge, style.beamNotch, 0.92, hoveredId === "probe_notch" ? 1 : 0, 12, 0.0);
      this.drawMesh(beam.farEdge, style.beamFar, 0.65, 0, 12, 0.0);
      this.drawMesh(beam.distalEdge, style.beamFar, 0.65, 0, 12, 0.0);
      this.pickables.push({ pickId: "beam", tooltipKey: "struct_beam", mesh: beam.fan, priority: -1 });
    }

    // 5. Blender-style 3D Transform Gizmos Overlay Pass (renders cleanly above anatomy so rings & arrows never clip)
    if (overlay.length > 0) {
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      // Draw translucent reference rings first, then solid active ring/arrows with depth test
      gl.depthMask(false);
      for (const item of overlay) {
        if ((item.opacity ?? 1) >= 0.92) continue;
        this.drawMesh(item.mesh, [...item.color3D, item.opacity], item.emissive || 0.5, 0, item.shininess || 18, 0.0);
      }
      gl.depthMask(true);
      for (const item of overlay) {
        if ((item.opacity ?? 1) < 0.92) continue;
        this.drawMesh(item.mesh, [...item.color3D, item.opacity], item.emissive || 0.6, 0, item.shininess || 18, 0.0);
      }
    }

    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  /** Pan camera target parallel to screen plane (Blender Hand tool: up/down/left/right). */
  panCamera(camera, dxCss, dyCss) {
    if (!this.lastCamBasis) return;
    const { right, up, fov } = this.lastCamBasis;
    const h = Math.max(1, this.canvas.clientHeight);
    const worldPerPx = (2 * camera.distance * Math.tan(fov * 0.5)) / h;
    const mx = -dxCss * worldPerPx;
    const my = dyCss * worldPerPx;
    camera.target[0] += right[0] * mx + up[0] * my;
    camera.target[1] += right[1] * mx + up[1] * my;
    camera.target[2] += right[2] * mx + up[2] * my;
  }

  /** Project a 3D world point to CSS pixel coordinates inside the canvas. */
  projectToCss(worldPt) {
    const m = this.lastViewProj;
    const x = worldPt[0], y = worldPt[1], z = worldPt[2];
    const cx = m[0] * x + m[4] * y + m[8] * z + m[12];
    const cy = m[1] * x + m[5] * y + m[9] * z + m[13];
    const cw = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (cw <= 0.001) return null;
    const ndcX = cx / cw;
    const ndcY = cy / cw;
    return {
      x: (ndcX * 0.5 + 0.5) * this.canvas.clientWidth,
      y: (0.5 - ndcY * 0.5) * this.canvas.clientHeight,
    };
  }

  /** Ray-pick against rendered meshes to drive real-time 3D hover tooltips & direct manipulation. */
  pickAtCss(cssX, cssY, opts = null) {
    if (!this.lastCamBasis || !this.pickables.length) return null;
    const w = Math.max(1, this.canvas.clientWidth);
    const h = Math.max(1, this.canvas.clientHeight);
    const ndcX = (cssX / w) * 2 - 1;
    const ndcY = 1 - (cssY / h) * 2;
    const { eye, forward, right, up, fov, aspect } = this.lastCamBasis;
    const tanH = Math.tan(fov * 0.5);
    const tanW = tanH * aspect;

    const dx = forward[0] + right[0] * ndcX * tanW + up[0] * ndcY * tanH;
    const dy = forward[1] + right[1] * ndcX * tanW + up[1] * ndcY * tanH;
    const dz = forward[2] + right[2] * ndcX * tanW + up[2] * ndcY * tanH;
    const dl = Math.hypot(dx, dy, dz) || 1;
    const rd = [dx / dl, dy / dl, dz / dl];

    const fast = Boolean(opts && opts.fastPointerDown);
    const filterFn = opts && opts.filterFn;

    let best = null;
    let bestScore = Infinity;

    for (const item of this.pickables) {
      if (filterFn && !filterFn(item)) continue;
      const m = item.mesh;
      if (!m.bounds) continue;
      const boxT = rayHitsAabb(eye, rd, m.bounds.min, m.bounds.max);
      if (boxT === null) continue;

      const triCount = (m.indices.length / 3) | 0;
      const isInteractive =
        item.pickId &&
        (item.pickId.startsWith("gizmo_") ||
          item.pickId.startsWith("probe_") ||
          item.pickId.startsWith("winspot_"));

      let step;
      if (isInteractive) {
        step = triCount > 3000 ? 2 : 1;
      } else if (fast) {
        step = triCount > 12000 ? 18 : triCount > 4000 ? 9 : triCount > 1200 ? 4 : 1;
      } else {
        step = triCount > 12000 ? 6 : triCount > 4000 ? 3 : 1;
      }

      const pos = m.positions;
      const idx = m.indices;
      let hitT = null;
      for (let t = 0; t < triCount; t += step) {
        const base = t * 3;
        const i0 = idx[base] * 3;
        const i1 = idx[base + 1] * 3;
        const i2 = idx[base + 2] * 3;
        const dist = rayHitsTriangle(
          eye,
          rd,
          pos[i0], pos[i0 + 1], pos[i0 + 2],
          pos[i1], pos[i1 + 1], pos[i1 + 2],
          pos[i2], pos[i2 + 1], pos[i2 + 2]
        );
        if (dist !== null && (hitT === null || dist < hitT)) {
          hitT = dist;
        }
      }

      if (hitT !== null) {
        const priorityBias = (item.priority || 0) * -4.0;
        const score = hitT + priorityBias;
        if (score < bestScore) {
          bestScore = score;
          best = item;
        }
      }
    }
    return best;
  }

  /** Fast fingertip-friendly pick exclusively for 3D gizmos, transducer, and window target rings. */
  pickInteractiveAtCss(cssX, cssY, slopPx = 0) {
    const filterFn = (item) =>
      Boolean(
        item.pickId &&
          (item.pickId.startsWith("gizmo_") ||
            item.pickId.startsWith("probe_") ||
            item.pickId.startsWith("winspot_"))
      );
    const exact = this.pickAtCss(cssX, cssY, { filterFn });
    if (exact || slopPx <= 2) return exact;
    // Sample 4 cardinal points around fingertip so thin 3D gizmo rings are effortless to grab on tablets
    const r = Math.min(20, slopPx);
    return (
      this.pickAtCss(cssX + r, cssY, { filterFn }) ||
      this.pickAtCss(cssX - r, cssY, { filterFn }) ||
      this.pickAtCss(cssX, cssY + r, { filterFn }) ||
      this.pickAtCss(cssX, cssY - r, { filterFn }) ||
      null
    );
  }
}
