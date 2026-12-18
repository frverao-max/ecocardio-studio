/**
 * Clean zero-dependency WebGL2 3D Renderer for the 3-Layer Ultrasound Trainer.
 * Supports:
 * - Opaque + depth-sorted translucent rendering (Skin, Pericardium, Ultrasound Scan Plane)
 * - Blinn-Phong + Fresnel clinical rim shading + hover highlight
 * - Accurate 3D ray-picking on mouse hover (identifies Notch, Probe, Beam, Ribs, Vessels, Heart)
 * - Smooth Orbit / Pan / Zoom + 3D->2D label projection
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

const FRAG_SRC = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vNormal;

uniform vec3 uCamPos;
uniform vec4 uColor;
uniform float uEmissive;
uniform float uHighlight;
uniform float uShininess;

out vec4 outColor;

void main() {
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCamPos - vWorldPos);

  vec3 L1 = normalize(vec3(0.45, 0.72, 0.88));
  vec3 L2 = normalize(vec3(-0.75, -0.35, 0.55));
  vec3 L3 = normalize(vec3(0.1, 0.5, -0.9));

  float diff1 = max(dot(N, L1), 0.0);
  float diff2 = max(dot(N, L2), 0.0) * 0.38;
  float diff3 = max(dot(N, L3), 0.0) * 0.25;

  vec3 H1 = normalize(L1 + V);
  float spec = pow(max(dot(N, H1), 0.0), uShininess) * 0.32;

  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.8) * 0.28;

  vec3 base = uColor.rgb;
  vec3 lit = base * (0.30 + diff1 * 0.68 + diff2 + diff3) + vec3(spec) + base * fresnel;
  lit += base * uEmissive;
  lit = mix(lit, vec3(0.95, 0.99, 1.0), uHighlight * 0.26);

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

function rayHitsTriangle(ro, rd, a, b, c) {
  const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
  const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
  const px = rd[1] * e2z - rd[2] * e2y;
  const py = rd[2] * e2x - rd[0] * e2z;
  const pz = rd[0] * e2y - rd[1] * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-7) return null;
  const invDet = 1 / det;
  const tx = ro[0] - a[0], ty = ro[1] - a[1], tz = ro[2] - a[2];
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

export class Viewport3D {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, preserveDrawingBuffer: true });
    if (!gl) throw new Error("WebGL2 is required for 3D rendering");
    this.gl = gl;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(prog) || "Program link error");
    }
    this.program = prog;
    this.loc = {
      uViewProj: gl.getUniformLocation(prog, "uViewProj"),
      uCamPos: gl.getUniformLocation(prog, "uCamPos"),
      uColor: gl.getUniformLocation(prog, "uColor"),
      uEmissive: gl.getUniformLocation(prog, "uEmissive"),
      uHighlight: gl.getUniformLocation(prog, "uHighlight"),
      uShininess: gl.getUniformLocation(prog, "uShininess"),
    };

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

    this.lastViewProj = new Float32Array(16);
    this.lastCamPos = [0, 0, 22];
    this.lastCamBasis = null;
    this.pickables = [];
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
    const aspect = Math.max(0.2, this.canvas.width / Math.max(1, this.canvas.height));
    const fov = (40 * Math.PI) / 180;
    const proj = mat4Perspective(fov, aspect, 0.25, 160);
    const view = mat4LookAt(eye, target, up);
    const viewProj = mat4Mul(proj, view);

    // Camera basis for ray picking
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

  drawMesh(mesh, colorRgba, emissive = 0, highlight = 0, shininess = 28) {
    const gl = this.gl;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.normals, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.DYNAMIC_DRAW);

    gl.uniform4f(this.loc.uColor, colorRgba[0], colorRgba[1], colorRgba[2], colorRgba[3]);
    gl.uniform1f(this.loc.uEmissive, emissive);
    gl.uniform1f(this.loc.uHighlight, highlight);
    gl.uniform1f(this.loc.uShininess, shininess);
    gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_INT, 0);
  }

  /** Build the 3D ultrasound scan plane fan/rectangle + colored Notch/Opposite edges. */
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
    let topL, topR, botL, botR;

    if (probeSpec.sectorType === "linear") {
      topL = pt(-halfW, 0.05);
      topR = pt(halfW, 0.05);
      botL = pt(-halfW, depthCm);
      botR = pt(halfW, depthCm);
    } else if (probeSpec.sectorType === "curvilinear") {
      const halfAng = ((probeSpec.apertureDeg * 0.5) * Math.PI) / 180;
      const spread = halfW + Math.tan(halfAng) * depthCm * 0.65;
      topL = pt(-halfW, 0.05);
      topR = pt(halfW, 0.05);
      botL = pt(-spread, depthCm);
      botR = pt(spread, depthCm);
    } else {
      const halfAng = ((probeSpec.apertureDeg * 0.5) * Math.PI) / 180;
      const spread = Math.tan(halfAng) * depthCm;
      topL = pt(-0.35, 0.05);
      topR = pt(0.35, 0.05);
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

    // Thin ribbon along the Notch side (+markDir) in bright Amber so student sees Notch -> Edge!
    const makeEdgeRibbon = (pA, pB, w = 0.11) => {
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

    return {
      fan,
      notchEdge: makeEdgeRibbon(topR, botR, 0.12),
      farEdge: makeEdgeRibbon(topL, botL, 0.08),
    };
  }

  render({ camera, drawList, beamPose, probeSpec, depthCm, showBeam, hoveredId }) {
    this.resize();
    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0.043, 0.063, 0.086, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);

    const { eye, viewProj } = this.computeCamera(camera);
    gl.useProgram(this.program);
    gl.uniformMatrix4fv(this.loc.uViewProj, false, viewProj);
    gl.uniform3f(this.loc.uCamPos, eye[0], eye[1], eye[2]);

    const opaque = [];
    const transparent = [];
    this.pickables = [];

    for (const item of drawList) {
      if (!item.mesh || !item.visible) continue;
      if (item.pickId) this.pickables.push(item);
      if ((item.opacity ?? 1) >= 0.96) opaque.push(item);
      else transparent.push(item);
    }

    // 1. Opaque pass
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    for (const item of opaque) {
      const hi = hoveredId && item.pickId === hoveredId ? 1.0 : 0.0;
      this.drawMesh(item.mesh, [...item.color3D, 1.0], item.emissive || 0, hi, item.shininess || 32);
    }

    // 2. Transparent pass (sorted back-to-front by center distance to camera)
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
      this.drawMesh(item.mesh, [...item.color3D, item.opacity], item.emissive || 0, hi, item.shininess || 24);
    }

    // 3. Ultrasound beam fan + Notch edge highlight
    if (showBeam && beamPose && probeSpec) {
      const beam = this.buildBeamMeshes(beamPose, probeSpec, depthCm);
      const hiBeam = hoveredId === "beam" ? 1.0 : 0.0;
      this.drawMesh(beam.fan, [0.18, 0.83, 0.75, 0.18], 0.45, hiBeam, 12);
      this.drawMesh(beam.notchEdge, [0.96, 0.62, 0.04, 0.92], 0.85, hoveredId === "probe_notch" ? 1 : 0, 12);
      this.drawMesh(beam.farEdge, [0.18, 0.83, 0.75, 0.55], 0.55, 0, 12);
      this.pickables.push({ pickId: "beam", tooltipKey: "struct_beam", mesh: beam.fan, priority: -1 });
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

  /** Ray-pick against rendered meshes to drive real-time 3D hover tooltips. */
  pickAtCss(cssX, cssY) {
    if (!this.lastCamBasis || !this.pickables.length) return null;
    const w = Math.max(1, this.canvas.clientWidth);
    const h = Math.max(1, this.canvas.clientHeight);
    const ndcX = (cssX / w) * 2 - 1;
    const ndcY = 1 - (cssY / h) * 2;
    const { eye, forward, right, up, fov, aspect } = this.lastCamBasis;
    const tanH = Math.tan(fov * 0.5);
    const tanW = tanH * aspect;

    let dx = forward[0] + right[0] * ndcX * tanW + up[0] * ndcY * tanH;
    let dy = forward[1] + right[1] * ndcX * tanW + up[1] * ndcY * tanH;
    let dz = forward[2] + right[2] * ndcX * tanW + up[2] * ndcY * tanH;
    const dl = Math.hypot(dx, dy, dz) || 1;
    const rd = [dx / dl, dy / dl, dz / dl];

    let best = null;
    let bestScore = Infinity;

    for (const item of this.pickables) {
      const m = item.mesh;
      if (!m.bounds) continue;
      const boxT = rayHitsAabb(eye, rd, m.bounds.min, m.bounds.max);
      if (boxT === null) continue;

      // Subsample very dense NIH meshes for instant 60fps hover responsiveness
      const triCount = m.indices.length / 3;
      const step = triCount > 12000 ? 6 : triCount > 4000 ? 3 : 1;
      const pos = m.positions;
      const idx = m.indices;
      let hitT = null;
      for (let t = 0; t < triCount; t += step) {
        const i0 = idx[t * 3] * 3;
        const i1 = idx[t * 3 + 1] * 3;
        const i2 = idx[t * 3 + 2] * 3;
        const dist = rayHitsTriangle(
          eye,
          rd,
          [pos[i0], pos[i0 + 1], pos[i0 + 2]],
          [pos[i1], pos[i1 + 1], pos[i1 + 2]],
          [pos[i2], pos[i2 + 1], pos[i2 + 2]]
        );
        if (dist !== null && (hitT === null || dist < hitT)) {
          hitT = dist;
        }
      }

      if (hitT !== null) {
        // Give Notch & Probe priority over translucent skin/beam so hovering Notch is effortless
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
}
