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

import { buildBeamCenterlineMeshes } from "../transductor/transductor-beam.mjs?v=20261220k";
import { CENTERLINE_STYLE } from "../transductor/transductor-specs.mjs?v=20261220k";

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

const LINE_VERT_SRC = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
uniform mat4 uViewProj;
void main() {
  gl_Position = uViewProj * vec4(aPosition, 1.0);
}
`;

const LINE_FRAG_SRC = `#version 300 es
precision highp float;
uniform vec4 uColor;
out vec4 outColor;
void main() {
  outColor = uColor;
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
uniform int uStyleMode;       // 0 = anime/zonai, 1 = paper, 2 = soft, 3 = hyrule, 4 = atlas HD
uniform vec3 uInkColor;
uniform float uInkStrength;   // 0..1 silhouette crease ink
uniform int uMaterialId;      // 0=generic, 1=bone, 2=cartilage, 3=muscle/myocardium, 4=vessel, 5=valve/tendon, 6=skin/pericardium, 7=liver, 8=lung, 9=diaphragm, 10=nerve
uniform float uDetailStrength;// 0..1 procedural organic texture & subsurface richness
uniform int uLightPreset;     // 0=anatomical studio, 1=dramatic surgical, 2=soft diffuse
uniform vec3 uFogColor;       // subtle depth cue matching scene clear color

// Real-time 3D Ultrasound Scan Plane Intersection Glow & Live 3D Cross-Section Clipping
uniform vec3 uBeamOrigin;
uniform vec3 uBeamNormal;
uniform vec3 uBeamDir;
uniform vec3 uBeamMark;
uniform vec4 uBeamParams;     // x=halfWidthTop, y=spreadSlope, z=depthCm, w=cutBandHalfThick
uniform float uBeamSliceGlow; // 1.0 for anatomy when beam is active, 0.0 for probe/beam/gizmos
uniform float uClipSide;      // 0.0=off, +1.0 or -1.0=peel camera-facing half along beam plane
uniform float uSkinEdgeFade;  // 1.0=thorax patch chest fade, 0.0=hand skin clean uniform shell
uniform float uColorSaturation; // EC-04: 0.55..1.45 global chroma control (1.0 = exact basal)
uniform float uCelSoftness;     // EC-04: 0.0..1.0 band transition softness (0.28 = exact basal)
uniform float uSssBoost;        // EC-04: 0.0..1.8 subsurface translucency multiplier
uniform float uColorTemp;       // EC-04: -0.25..+0.25 cool/warm lighting shift

out vec4 outColor;

// Fast 3D hash / organic value noise for bone grain, myofibrils, cartilage & pleural detail
float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);
  float nxy0 = mix(nx00, nx10, f.y);
  float nxy1 = mix(nx01, nx11, f.y);
  return mix(nxy0, nxy1, f.z);
}

void main() {
  float planeDist = dot(vWorldPos - uBeamOrigin, uBeamNormal);
  if (uClipSide != 0.0 && planeDist * uClipSide > 0.04) {
    discard;
  }

  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCamPos - vWorldPos);
  float camDist = length(uCamPos - vWorldPos);

  // Selectable 3-point medical studio lighting rig
  vec3 L1 = normalize(vec3(0.42, 0.78, 0.85));
  vec3 L2 = normalize(vec3(-0.78, -0.28, 0.56));
  vec3 L3 = normalize(vec3(0.08, 0.52, -0.88));
  float keyBoost = 1.0;
  float fillBoost = 1.0;
  if (uLightPreset == 1) {
    // Dramatic sculptural surgical lighting
    L1 = normalize(vec3(0.62, 0.82, 0.52));
    L2 = normalize(vec3(-0.85, -0.35, 0.25));
    L3 = normalize(vec3(-0.18, 0.65, -0.78));
    keyBoost = 1.12;
    fillBoost = 0.68;
  } else if (uLightPreset == 2) {
    // Soft diffused textbook lighting
    L1 = normalize(vec3(0.28, 0.68, 0.92));
    L2 = normalize(vec3(-0.62, 0.15, 0.76));
    L3 = normalize(vec3(0.15, 0.45, -0.85));
    keyBoost = 0.94;
    fillBoost = 1.24;
  }

  float ndotl1 = dot(N, L1);
  float ndotv = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = pow(1.0 - ndotv, 2.6);
  float detail = clamp(uDetailStrength, 0.0, 1.0);

  vec3 base = uColor.rgb;
  float alpha = uColor.a;
  float specMul = 1.0;
  float effShininess = uShininess;
  vec3 sssTint = vec3(0.0);
  float sssAmt = 0.0;

  // === MATERIAL-AWARE PROCEDURAL ANATOMICAL MICRO-SURFACE (1-octave fast GPU noise) ===
  if (uMaterialId == 1) {
    // Cortical Bone (Sternum, Ribs, Humerus/Radius/Ulna, Hand Bones): subtle periosteal grain without world-Z hue drift
    float grain = noise3(vWorldPos * 1.9);
    float flute = sin(vWorldPos.x * 1.4 + vWorldPos.y * 0.7) * 0.5 + 0.5;
    float boneShade = mix(1.0, 0.94 + grain * 0.08 + flute * 0.025, detail);
    float zDepth = clamp((vWorldPos.z + 7.5) / 16.5, 0.0, 1.0);
    vec3 warmOchre = base * vec3(0.92, 0.87, 0.79);
    base = mix(warmOchre, base * vec3(1.02, 1.01, 0.98), mix(0.75, 0.65 + zDepth * 0.35, detail * 0.45)) * boneShade;
    specMul = 0.62;
    effShininess = max(effShininess, 26.0);
  } else if (uMaterialId == 2) {
    // Hyaline Costal Cartilage: pearlescent cool-teal glassiness + smooth translucent rim
    float chondro = noise3(vWorldPos * 2.1);
    base = mix(base * vec3(0.86, 0.94, 0.98), base * vec3(1.06, 1.12, 1.14), chondro * detail);
    base += vec3(0.10, 0.22, 0.24) * fresnel * (0.45 + 0.55 * detail);
    specMul = 1.65;
    effShininess = max(effShininess, 58.0);
    sssTint = vec3(0.38, 0.78, 0.84);
    sssAmt = 0.22 * detail;
  } else if (uMaterialId == 3) {
    // Myocardium & Skeletal Muscle: subtle myofibril grain without swimming world-space stripes
    float fiberB = noise3(vWorldPos * vec3(1.6, 3.2, 1.6));
    float fiberA = sin(vWorldPos.y * 6.8 + vWorldPos.x * 3.4 + fiberB * 2.4);
    float striation = 0.95 + (fiberA * 0.025 + fiberB * 0.045);
    base *= mix(1.0, striation, detail);
    specMul = 1.15;
    effShininess = max(effShininess, 36.0);
    sssTint = vec3(0.76, 0.14, 0.16);
    sssAmt = 0.18 * detail;
  } else if (uMaterialId == 4) {
    // Great Vessels & Coronaries: smooth elastic arterial/venous satin wall
    float vGrain = noise3(vWorldPos * 2.4);
    base *= mix(1.0, 0.94 + vGrain * 0.12, detail);
    specMul = 1.55;
    effShininess = max(effShininess, 52.0);
    sssTint = base * vec3(1.15, 0.72, 0.75);
    sssAmt = 0.18 * detail;
  } else if (uMaterialId == 5) {
    // Cardiac Valves & Tendons: glistening fibrous pearl sheen
    float vSheen = sin(vWorldPos.y * 9.0 + vWorldPos.x * 5.0) * 0.5 + 0.5;
    base *= mix(1.0, 0.95 + vSheen * 0.10, detail);
    specMul = 1.75;
    effShininess = max(effShininess, 68.0);
  } else if (uMaterialId == 6) {
    if (uSkinEdgeFade > 0.5) {
      // Thorax Skin & Fibrous Pericardium: Sculpted anatomical relief shell with soft outer chest border fade
      float reliefShade = clamp(N.y * 0.34 + N.x * 0.14, -0.28, 0.28);
      float microSkin = noise3(vWorldPos * 2.2) * 0.04;
      base *= mix(1.0, 0.96 + reliefShade * 0.22 + microSkin, detail);
      float yFade = 1.0 - smoothstep(10.6, 12.75, abs(vWorldPos.y));
      float latFade = 1.0 - smoothstep(13.0, 15.4, abs(vWorldPos.x + 0.65));
      float edgeFade = clamp(yFade * latFade, 0.0, 1.0);
      if (alpha < 0.72) {
        float reliefRim = clamp(abs(N.y) * 0.50 + pow(1.0 - ndotv, 1.38), 0.0, 1.2);
        float glassMod = mix(0.54, 1.56, clamp(reliefRim, 0.0, 1.0));
        alpha = clamp(alpha * glassMod * mix(1.0, edgeFade, 0.85), 0.0, 0.86);
      } else {
        alpha = clamp(alpha * mix(1.0, edgeFade, 0.92), 0.0, 0.98);
      }
      base += vec3(0.09, 0.07, 0.05) * fresnel * detail;
      sssTint = vec3(0.84, 0.50, 0.38);
      sssAmt = 0.14 * detail;
      specMul = 1.05;
      effShininess = 36.0;
    } else {
      // Hand Skin Layer (Epidermis / Dermis / Hypodermis): color-stable, no chest edge-fade, no N.y alpha jumping
      float microSkin = noise3(vWorldPos * 3.0) * 0.015;
      base *= mix(1.0, 0.992 + microSkin, detail);
      if (alpha < 0.88) {
        alpha = clamp(alpha * mix(0.90, 1.12, fresnel), 0.05, 0.92);
      }
      base += vec3(0.06, 0.04, 0.03) * fresnel * detail;
      sssTint = vec3(0.86, 0.50, 0.36);
      sssAmt = 0.16 * detail;
      specMul = 0.72;
      effShininess = max(8.0, uShininess);
    }
  } else if (uMaterialId == 7) {
    // Liver (Glisson's capsule): moist mahogany specular + lobular micro-variation
    float lobule = noise3(vWorldPos * 2.4);
    base *= mix(1.0, 0.89 + lobule * 0.18, detail);
    specMul = 1.60;
    effShininess = max(effShininess, 56.0);
    sssTint = vec3(0.55, 0.16, 0.12);
    sssAmt = 0.16 * detail;
  } else if (uMaterialId == 8) {
    // Lungs & Visceral Pleura: spongy lobular rose-slate network + soft translucent pleural rim
    float lobNet = abs(noise3(vWorldPos * 2.5) - 0.5) * 2.0;
    float pleura = 0.90 + lobNet * 0.18;
    base *= mix(1.0, pleura, detail);
    if (alpha < 0.75) {
      alpha = clamp(alpha * mix(0.55, 1.48, pow(1.0 - ndotv, 1.4)), 0.06, 0.74);
    }
    specMul = 1.10;
    effShininess = 36.0;
    sssTint = vec3(0.82, 0.64, 0.68);
    sssAmt = 0.18 * detail;
  } else if (uMaterialId == 9) {
    // Diaphragm: pearlescent Central Tendon trefoil surrounded by radial muscular fibers (Netter Pl. 191)
    vec2 dp = vWorldPos.xz - vec2(-0.5, 0.6);
    float rad = length(dp * vec2(0.85, 1.15));
    float ang = atan(dp.y, dp.x);
    float trefoil = 2.6 + 0.85 * cos(3.0 * ang - 1.57);
    float tendonMask = 1.0 - smoothstep(trefoil - 0.75, trefoil + 1.15, rad);
    float dNoise = noise3(vWorldPos * 2.1);
    float radialFibers = sin(ang * 42.0 + dNoise * 2.2) * 0.5 + 0.5;
    vec3 muscleCol = base * mix(0.88, 1.08, radialFibers);
    vec3 tendonCol = vec3(0.92, 0.89, 0.82) * mix(0.95, 1.05, dNoise);
    base = mix(base, mix(muscleCol, tendonCol, tendonMask * 0.88), detail);
    specMul = mix(1.0, 1.55, tendonMask);
    effShininess = mix(30.0, 58.0, tendonMask);
  } else if (uMaterialId == 10) {
    // Peripheral Nerves: fascicular myelin ivory-gold sheen
    float fasc = sin(vWorldPos.y * 8.0 + vWorldPos.x * 8.0) * 0.5 + 0.5;
    base *= mix(1.0, 0.93 + fasc * 0.14, detail);
    specMul = 1.35;
    effShininess = 46.0;
  }

  vec3 lit;

  if (uStyleMode == 4) {
    // === ATLAS MÉDICO HD (REALISMO ANATÓMICO 3D · PBR STUDIO + SUBSURFACE) ===
    float wrapKey = clamp((ndotl1 + 0.22) / 1.22, 0.0, 1.0) * keyBoost;
    float fill1 = max(dot(N, L2), 0.0) * 0.34 * fillBoost;
    float backRim = max(dot(N, L3), 0.0) * 0.26;
    float hemi = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
    // Hemisphere sky-to-cavity ambient occlusion (gives sculpted depth to ribs & heart sulci)
    vec3 hemiAmb = mix(vec3(0.26, 0.24, 0.29), vec3(0.46, 0.49, 0.52), hemi);
    float cavity = mix(1.0, 0.78 + 0.22 * clamp(ndotv * 0.55 + hemi * 0.45, 0.0, 1.0), detail);

    vec3 H1 = normalize(L1 + V);
    vec3 H2 = normalize(L2 + V);
    float spec1 = pow(max(dot(N, H1), 0.0), effShininess) * 0.30 * specMul * keyBoost;
    float spec2 = pow(max(dot(N, H2), 0.0), max(12.0, effShininess * 0.55)) * 0.09 * specMul;

    // Warm wrap subsurface scattering around the shadow terminator
    float sssWrap = clamp(1.0 - abs(ndotl1 + 0.12), 0.0, 1.0) * (0.45 + 0.55 * fresnel);
    vec3 sss = sssTint * sssWrap * sssAmt;

    vec3 diffuse = base * (hemiAmb * 0.72 + vec3(1.04, 1.01, 0.97) * wrapKey * 0.72 + vec3(0.84, 0.91, 1.0) * fill1 + vec3(0.95, 0.92, 0.88) * backRim);
    lit = diffuse * cavity + sss + vec3(1.0, 0.98, 0.95) * (spec1 + spec2) + mix(base, vec3(0.92, 0.96, 1.0), 0.45) * fresnel * 0.16;

    // Ultra-delicate technical illustration crease line if Ink is toggled ON
    if (uInkStrength > 0.01 && alpha >= 0.65) {
      float microInk = smoothstep(0.24, 0.10, ndotv) * uInkStrength;
      lit = mix(lit, uInkColor, microInk * 0.36);
    }
  } else if (uStyleMode == 3) {
    // === ZELDA: HYRULE PAINTERLY CEL-SHADING (BotW / TotK) ===
    float wrap = (ndotl1 * 0.5 + 0.5) * keyBoost;
    float fill = max(dot(N, L2), 0.0) * 0.18 * fillBoost;
    float tone = clamp(wrap + fill, 0.0, 1.0);

    float hw = mix(0.012, 0.14, clamp(uCelSoftness, 0.0, 1.0));
    float b1 = smoothstep(0.305 - hw, 0.305 + hw, tone);
    float b2 = smoothstep(0.585 - hw, 0.585 + hw, tone);
    float b3 = smoothstep(0.865 - hw, 0.865 + hw, tone);

    vec3 deepShadow = base * vec3(0.47, 0.55, 0.62) + vec3(0.025, 0.038, 0.048);
    vec3 midShadow  = base * vec3(0.77, 0.80, 0.82);
    vec3 midLit     = base * vec3(0.99, 0.98, 0.94);
    vec3 keyLit     = mix(base * vec3(1.11, 1.08, 0.97), vec3(1.0, 0.97, 0.86), 0.14);

    lit = mix(deepShadow, midShadow, b1);
    lit = mix(lit, midLit, b2);
    lit = mix(lit, keyLit, b3);
    lit += sssTint * clamp(1.0 - abs(ndotl1), 0.0, 1.0) * sssAmt * 0.72 * uSssBoost;

    vec3 H1 = normalize(L1 + V);
    float specRaw = pow(max(dot(N, H1), 0.0), max(14.0, effShininess * 0.9));
    float specBand = smoothstep(0.46, 0.58, specRaw) * 0.22 * specMul;
    lit += vec3(1.0, 0.96, 0.86) * specBand;

    float rim = smoothstep(0.66, 0.78, 1.0 - ndotv) * b2;
    lit += vec3(1.0, 0.95, 0.82) * rim * 0.20;

    if (uInkStrength > 0.01 && alpha >= 0.65) {
      float edgeInk = smoothstep(0.27, 0.13, ndotv) * uInkStrength;
      lit = mix(lit, uInkColor, edgeInk * 0.48);
    }
  } else if (uStyleMode == 0 || uStyleMode == 1) {
    // === ZONAI / ANIME CEL-SHADING & ATLAS PAPEL ===
    float wrap = (ndotl1 * 0.5 + 0.5) * keyBoost;
    float fill = max(dot(N, L2), 0.0) * 0.16 * fillBoost;
    float tone = clamp(wrap + fill, 0.0, 1.0);

    float hw = mix(0.012, 0.14, clamp(uCelSoftness, 0.0, 1.0));
    float b1 = smoothstep(0.305 - hw, 0.305 + hw, tone);
    float b2 = smoothstep(0.585 - hw, 0.585 + hw, tone);
    float b3 = smoothstep(0.865 - hw, 0.865 + hw, tone);

    vec3 deepShadow = (uStyleMode == 0)
      ? base * vec3(0.43, 0.38, 0.54) + vec3(0.03, 0.02, 0.05)
      : base * vec3(0.56, 0.49, 0.46) + vec3(0.02, 0.015, 0.01);
    vec3 midShadow = (uStyleMode == 0)
      ? base * vec3(0.76, 0.72, 0.80)
      : base * vec3(0.82, 0.78, 0.75);
    vec3 midLit = (uStyleMode == 0)
      ? base * vec3(1.05, 1.03, 0.98)
      : base * vec3(0.95, 0.92, 0.87);
    vec3 keyLit = (uStyleMode == 0)
      ? mix(base * vec3(1.17, 1.13, 1.05), vec3(1.0, 0.97, 0.92), 0.15)
      : mix(base * vec3(1.04, 1.01, 0.96), vec3(0.99, 0.96, 0.90), 0.10);

    lit = mix(deepShadow, midShadow, b1);
    lit = mix(lit, midLit, b2);
    lit = mix(lit, keyLit, b3);
    lit += sssTint * clamp(1.0 - abs(ndotl1), 0.0, 1.0) * sssAmt * 0.65 * uSssBoost;

    vec3 H1 = normalize(L1 + V);
    float specRaw = pow(max(dot(N, H1), 0.0), max(12.0, effShininess * 0.85));
    float specBand = smoothstep(0.46, 0.57, specRaw) * (uStyleMode == 0 ? 0.26 : 0.20) * specMul;
    lit += vec3(1.0, 0.97, 0.92) * specBand;

    float rim = smoothstep(0.68, 0.78, 1.0 - ndotv) * b2;
    vec3 rimCol = (uStyleMode == 0) ? vec3(1.0, 0.92, 0.82) : vec3(1.0, 0.98, 0.93);
    lit += rimCol * rim * (uStyleMode == 0 ? 0.22 : 0.14);

    if (uInkStrength > 0.01 && alpha >= 0.65) {
      float edgeInk = smoothstep(0.30, 0.15, ndotv) * uInkStrength;
      lit = mix(lit, uInkColor, edgeInk * (uStyleMode == 1 ? 0.56 : 0.48));
    }
  } else {
    // === STUDIO SOFT (WARM MATTE ORGANIC SHADING) ===
    float wrap1 = clamp((ndotl1 + 0.25) / 1.25, 0.0, 1.0) * keyBoost;
    float diff2 = max(dot(N, L2), 0.0) * 0.34 * fillBoost;
    float diff3 = max(dot(N, L3), 0.0) * 0.24;
    vec3 H1 = normalize(L1 + V);
    float spec = pow(max(dot(N, H1), 0.0), effShininess) * 0.24 * specMul;

    vec3 shadowTint = base * vec3(0.34, 0.31, 0.36);
    vec3 warmKey = base * vec3(1.05, 1.01, 0.95) * (wrap1 * 0.68 + diff2 + diff3);
    lit = shadowTint + warmKey + sssTint * clamp(1.0 - abs(ndotl1), 0.0, 1.0) * sssAmt * 0.8 * uSssBoost + vec3(1.0, 0.97, 0.93) * spec + base * fresnel * 0.22;
  }

  // Subtle atmospheric depth separation so posterior ribs/vessels softly recede behind anterior structures
  if (uMaterialId > 0 && uEmissive < 0.25) {
    float depthFactor = smoothstep(26.0, 62.0, camDist) * (0.12 + 0.10 * detail);
    lit = mix(lit, uFogColor, depthFactor);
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

  // EC-04: Zero-CPU GPU procedural grading (saturation + color temperature, exact no-op at defaults)
  if (uEmissive < 0.35) {
    float luma = dot(lit, vec3(0.2126, 0.7152, 0.0722));
    lit = mix(vec3(luma), lit, uColorSaturation);
    lit *= vec3(1.0 + uColorTemp * 0.26, 1.0 + uColorTemp * 0.04, 1.0 - uColorTemp * 0.26);
  }

  outColor = vec4(clamp(lit, 0.0, 1.0), alpha);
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
  obsidiana: {
    mode: 3,
    clear: [0.078, 0.090, 0.112, 1.0],      // #14171c restful dark slate Cel-Shading
    ink: [0.032, 0.038, 0.048],
    outlineWidth: 0.074,
    beamFan: [0.16, 0.86, 0.78, 0.30],
    beamNotch: [1.0, 0.74, 0.20, 0.98],
    beamFar: [0.22, 0.90, 0.82, 0.84],
    beamTick: [0.80, 0.99, 0.96, 0.72],
  },
  tinta: {
    mode: 0,
    clear: [0.072, 0.078, 0.098, 1.0],      // #121419 crisp nocturnal Anime Cel ink
    ink: [0.025, 0.028, 0.042],
    outlineWidth: 0.086,
    beamFan: [0.16, 0.86, 0.78, 0.30],
    beamNotch: [1.0, 0.74, 0.20, 0.98],
    beamFar: [0.22, 0.90, 0.82, 0.84],
    beamTick: [0.80, 0.99, 0.96, 0.72],
  },
  sepia: {
    mode: 3,
    clear: [0.105, 0.090, 0.078, 1.0],      // #1b1714 warm nocturnal Cel-Shading
    ink: [0.045, 0.036, 0.028],
    outlineWidth: 0.072,
    beamFan: [0.20, 0.82, 0.72, 0.30],
    beamNotch: [0.98, 0.70, 0.24, 0.98],
    beamFar: [0.24, 0.86, 0.76, 0.82],
    beamTick: [0.90, 0.96, 0.90, 0.70],
  },
  atlas: {
    mode: 4,
    clear: [0.095, 0.118, 0.148, 1.0],      // Deep surgical medical-atlas slate blue
    ink: [0.055, 0.072, 0.095],             // Delicate anatomical micro-ink
    outlineWidth: 0.044,
    beamFan: [0.16, 0.88, 0.80, 0.30],
    beamNotch: [1.0, 0.76, 0.22, 0.98],
    beamFar: [0.22, 0.92, 0.84, 0.84],
    beamTick: [0.80, 0.99, 0.96, 0.72],
  },
  hyrule: {
    mode: 3,
    clear: [0.842, 0.896, 0.872, 1.0],      // Sunlit Hyrule celadon-sky mist (BotW/TotK daylight)
    ink: [0.145, 0.185, 0.165],             // Deep forest-charcoal ink
    outlineWidth: 0.072,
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
      uMaterialId: gl.getUniformLocation(this.program, "uMaterialId"),
      uDetailStrength: gl.getUniformLocation(this.program, "uDetailStrength"),
      uLightPreset: gl.getUniformLocation(this.program, "uLightPreset"),
      uFogColor: gl.getUniformLocation(this.program, "uFogColor"),
      uBeamOrigin: gl.getUniformLocation(this.program, "uBeamOrigin"),
      uBeamNormal: gl.getUniformLocation(this.program, "uBeamNormal"),
      uBeamDir: gl.getUniformLocation(this.program, "uBeamDir"),
      uBeamMark: gl.getUniformLocation(this.program, "uBeamMark"),
      uBeamParams: gl.getUniformLocation(this.program, "uBeamParams"),
      uBeamSliceGlow: gl.getUniformLocation(this.program, "uBeamSliceGlow"),
      uClipSide: gl.getUniformLocation(this.program, "uClipSide"),
      uSkinEdgeFade: gl.getUniformLocation(this.program, "uSkinEdgeFade"),
      uColorSaturation: gl.getUniformLocation(this.program, "uColorSaturation"),
      uCelSoftness: gl.getUniformLocation(this.program, "uCelSoftness"),
      uSssBoost: gl.getUniformLocation(this.program, "uSssBoost"),
      uColorTemp: gl.getUniformLocation(this.program, "uColorTemp"),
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

    // Crisp 3D ultrasound plane cross-section vector contour line shader
    this.lineProgram = linkProgram(gl, LINE_VERT_SRC, LINE_FRAG_SRC);
    this.lineLoc = {
      uViewProj: gl.getUniformLocation(this.lineProgram, "uViewProj"),
      uColor: gl.getUniformLocation(this.lineProgram, "uColor"),
    };
    this.lineVao = gl.createVertexArray();
    this.linePosBuf = gl.createBuffer();
    gl.bindVertexArray(this.lineVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.linePosBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    this._lineScratch = new Float32Array(24000);

    // Per-mesh GPU buffer cache (avoids re-uploading 330k+ triangles twice per frame!)
    this.meshCache = new WeakMap();
    // M-PRO-49: Pool Zero-GC de VAO/VBO por item.id para mallas procedurales recreadas por frame (0 fugas VRAM)
    this.idBufferPool = new Map();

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

  resize(maxDprOverride = null) {
    const defaultMax = this.isSoftwareGpu ? 1.0 : this.isTouchDevice ? 2.25 : 2.5;
    const maxDpr =
      !this.isSoftwareGpu && Number.isFinite(maxDprOverride)
        ? Math.min(3.0, Math.max(1.0, maxDprOverride))
        : defaultMax;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  computeCamera(camera) {
    const { yaw, pitch, distance, target, quat } = camera;
    let eye;
    let up = [0, 1, 0];
    if (Array.isArray(quat) && quat.length === 4) {
      const qLen = Math.hypot(quat[0], quat[1], quat[2], quat[3]) || 1;
      const qx = quat[0] / qLen;
      const qy = quat[1] / qLen;
      const qz = quat[2] / qLen;
      const qw = quat[3] / qLen;
      const rot = (vx, vy, vz) => {
        const tx = 2 * (qy * vz - qz * vy);
        const ty = 2 * (qz * vx - qx * vz);
        const tz = 2 * (qx * vy - qy * vx);
        return [
          vx + qw * tx + (qy * tz - qz * ty),
          vy + qw * ty + (qz * tx - qx * tz),
          vz + qw * tz + (qx * ty - qy * tx),
        ];
      };
      const offset = rot(0, 0, distance);
      eye = [target[0] + offset[0], target[1] + offset[1], target[2] + offset[2]];
      up = rot(0, 1, 0);
    } else {
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      eye = [
        target[0] + distance * cp * sy,
        target[1] + distance * sp,
        target[2] + distance * cp * cy,
      ];
    }
    const aspect = Math.max(0.25, this.canvas.width / Math.max(1, this.canvas.height));
    const baseFov = (42 * Math.PI) / 180;
    const fov = aspect < 1.15
      ? Math.min((64 * Math.PI) / 180, 2 * Math.atan(Math.tan(baseFov * 0.5) / Math.max(0.55, aspect / 1.15)))
      : baseFov;
    const near = Math.max(0.05, Math.min(0.25, distance * 0.015));
    const far = Math.max(180, distance * 5);
    const proj = mat4Perspective(fov, aspect, near, far);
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

  bindMeshVao(mesh, poolId = null) {
    const gl = this.gl;
    // M-PRO-49: Mallas procedurales recreadas por frame reutilizan 1 VAO + 3 VBO por item.id (0 fugas VRAM, 0 upload en cámara/contorno)
    if (poolId && !mesh.ephemeral && mesh._gpuVersion === undefined) {
      let entry = this.idBufferPool.get(poolId);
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
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.DYNAMIC_DRAW);

        entry = {
          vao,
          posBuf,
          normBuf,
          idxBuf,
          posCap: mesh.positions.byteLength,
          normCap: mesh.normals.byteLength,
          idxCap: mesh.indices.byteLength,
          lastMeshRef: mesh,
        };
        this.idBufferPool.set(poolId, entry);
        return;
      }

      gl.bindVertexArray(entry.vao);
      if (entry.lastMeshRef !== mesh) {
        gl.bindBuffer(gl.ARRAY_BUFFER, entry.posBuf);
        if (mesh.positions.byteLength <= entry.posCap) {
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.positions);
        } else {
          gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.DYNAMIC_DRAW);
          entry.posCap = mesh.positions.byteLength;
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, entry.normBuf);
        if (mesh.normals.byteLength <= entry.normCap) {
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.normals);
        } else {
          gl.bufferData(gl.ARRAY_BUFFER, mesh.normals, gl.DYNAMIC_DRAW);
          entry.normCap = mesh.normals.byteLength;
        }
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, entry.idxBuf);
        if (mesh.indices.byteLength <= entry.idxCap) {
          gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, mesh.indices);
        } else {
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.DYNAMIC_DRAW);
          entry.idxCap = mesh.indices.byteLength;
        }
        entry.lastMeshRef = mesh;
      }
      return;
    }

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

  drawMesh(mesh, colorRgba, emissive = 0, highlight = 0, shininess = 28, inkStrength = 0, materialId = 0, poolId = null) {
    const gl = this.gl;
    this.bindMeshVao(mesh, poolId);
    gl.uniform4f(this.loc.uColor, colorRgba[0], colorRgba[1], colorRgba[2], colorRgba[3]);
    gl.uniform1f(this.loc.uEmissive, emissive);
    gl.uniform1f(this.loc.uHighlight, highlight);
    gl.uniform1f(this.loc.uShininess, shininess);
    gl.uniform1f(this.loc.uInkStrength, inkStrength);
    gl.uniform1i(this.loc.uMaterialId, materialId | 0);
    gl.drawElements(gl.TRIANGLES, mesh.renderIndexCount || mesh.indices.length, gl.UNSIGNED_INT, 0);
  }

  drawOutlineMesh(mesh, outlineWidth, poolId = null) {
    const gl = this.gl;
    this.bindMeshVao(mesh, poolId);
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

  _ensureLineScratch(needed) {
    if (this._lineScratch.length >= needed) return this._lineScratch;
    const next = new Float32Array(Math.max(needed + 6000, this._lineScratch.length * 2));
    next.set(this._lineScratch);
    this._lineScratch = next;
    return next;
  }

  /**
   * Intersect a 3D mesh against the exact ultrasound beam plane, appending world-space
   * line segment endpoints [ax,ay,az, bx,by,bz] clipped cleanly to the beam wedge frustum.
   */
  _appendMeshSliceLines(mesh, origin, planeNormal, beamDir, markDir, halfTop, spreadSlope, depthCm, offset) {
    if (!mesh || !mesh.positions || !mesh.indices) return offset;
    const [ox, oy, oz] = origin;
    const [nx, ny, nz] = planeNormal;
    const originDotN = ox * nx + oy * ny + oz * nz;

    // Fast AABB-plane rejection
    const b = mesh.bounds;
    if (b && b.min && b.max) {
      const minD =
        (nx >= 0 ? b.min[0] : b.max[0]) * nx +
        (ny >= 0 ? b.min[1] : b.max[1]) * ny +
        (nz >= 0 ? b.min[2] : b.max[2]) * nz -
        originDotN;
      const maxD =
        (nx >= 0 ? b.max[0] : b.min[0]) * nx +
        (ny >= 0 ? b.max[1] : b.min[1]) * ny +
        (nz >= 0 ? b.max[2] : b.min[2]) * nz -
        originDotN;
      if (minD > 0.001 || maxD < -0.001) return offset;
    }

    const [dx, dy, dz] = beamDir;
    const [kx, ky, kz] = markDir;
    const pos = mesh.positions;
    const idx = mesh.indices;
    let out = this._lineScratch;
    let cur = offset;

    for (let t = 0; t < idx.length; t += 3) {
      const i0 = idx[t] * 3;
      const i1 = idx[t + 1] * 3;
      const i2 = idx[t + 2] * 3;

      const x0 = pos[i0], y0 = pos[i0 + 1], z0 = pos[i0 + 2];
      const x1 = pos[i1], y1 = pos[i1 + 1], z1 = pos[i1 + 2];
      const x2 = pos[i2], y2 = pos[i2 + 1], z2 = pos[i2 + 2];

      const d0 = x0 * nx + y0 * ny + z0 * nz - originDotN;
      const d1 = x1 * nx + y1 * ny + z1 * nz - originDotN;
      const d2 = x2 * nx + y2 * ny + z2 * nz - originDotN;

      if ((d0 > 0 && d1 > 0 && d2 > 0) || (d0 < 0 && d1 < 0 && d2 < 0)) continue;

      let hit = 0;
      let ax = 0, ay = 0, az = 0;
      let bx = 0, by = 0, bz = 0;

      // Edge 0-1
      if ((d0 >= 0 && d1 < 0) || (d0 < 0 && d1 >= 0)) {
        const f = d0 / (d0 - d1);
        ax = x0 + (x1 - x0) * f;
        ay = y0 + (y1 - y0) * f;
        az = z0 + (z1 - z0) * f;
        hit = 1;
      }
      // Edge 1-2
      if ((d1 >= 0 && d2 < 0) || (d1 < 0 && d2 >= 0)) {
        const f = d1 / (d1 - d2);
        const px = x1 + (x2 - x1) * f;
        const py = y1 + (y2 - y1) * f;
        const pz = z1 + (z2 - z1) * f;
        if (hit === 0) {
          ax = px; ay = py; az = pz;
          hit = 1;
        } else {
          bx = px; by = py; bz = pz;
          hit = 2;
        }
      }
      // Edge 2-0
      if (hit < 2 && ((d2 >= 0 && d0 < 0) || (d2 < 0 && d0 >= 0))) {
        const f = d2 / (d2 - d0);
        const px = x2 + (x0 - x2) * f;
        const py = y2 + (y0 - y2) * f;
        const pz = z2 + (z0 - z2) * f;
        if (hit === 0) {
          ax = px; ay = py; az = pz;
          hit = 1;
        } else {
          bx = px; by = py; bz = pz;
          hit = 2;
        }
      }

      if (hit < 2) continue;

      const mx = (ax + bx) * 0.5 - ox;
      const my = (ay + by) * 0.5 - oy;
      const mz = (az + bz) * 0.5 - oz;
      const dep = mx * dx + my * dy + mz * dz;
      if (dep < -0.06 || dep > depthCm + 0.14) continue;
      const lat = mx * kx + my * ky + mz * kz;
      const latLim = halfTop + Math.max(0, dep) * spreadSlope + 0.14;
      if (Math.abs(lat) > latLim) continue;

      if (cur + 6 > out.length) out = this._ensureLineScratch(cur + 6);
      out[cur++] = ax;
      out[cur++] = ay;
      out[cur++] = az;
      out[cur++] = bx;
      out[cur++] = by;
      out[cur++] = bz;
    }

    return cur;
  }

  _appendPreSliced2DLines(segs, origin, beamDir, markDir, rigScale, halfTop, spreadSlope, depthCm, offset) {
    if (!segs || !segs.length) return offset;
    const [ox, oy, oz] = origin;
    const [dx, dy, dz] = beamDir;
    const [kx, ky, kz] = markDir;
    let out = this._lineScratch;
    let cur = offset;
    const n = segs.length;
    for (let i = 0; i < n; i++) {
      const seg = segs[i];
      const depA = seg.ay * rigScale;
      const depB = seg.by * rigScale;
      const midDep = (depA + depB) * 0.5;
      if (midDep < -0.06 || midDep > depthCm + 0.14) continue;
      const latA = seg.ax * rigScale;
      const latB = seg.bx * rigScale;
      const midLat = (latA + latB) * 0.5;
      const latLim = halfTop + Math.max(0, midDep) * spreadSlope + 0.14;
      if (Math.abs(midLat) > latLim) continue;

      if (cur + 6 > out.length) out = this._ensureLineScratch(cur + 6);
      out[cur++] = ox + kx * latA + dx * depA;
      out[cur++] = oy + ky * latA + dy * depA;
      out[cur++] = oz + kz * latA + dz * depA;
      out[cur++] = ox + kx * latB + dx * depB;
      out[cur++] = oy + ky * latB + dy * depB;
      out[cur++] = oz + kz * latB + dz * depB;
    }
    return cur;
  }

  _drawSliceContours({
    viewProj,
    contourSources,
    preSliced2D = null,
    rigScale = 1.0,
    beamPose,
    beam,
    depthCm,
    contourColor = "gold",
    contourMode = "xray",
    isLightBg = false,
  }) {
    const has2D = Boolean(preSliced2D && preSliced2D.length > 0);
    const has3D = Boolean(contourSources && contourSources.length > 0);
    if ((!has2D && !has3D) || !beamPose || !beam) return;

    const gl = this.gl;
    const origin = beamPose.origin;
    const planeNormal = beamPose.planeNormal;
    const beamDir = beamPose.beamDir;
    const markDir = beamPose.markDir;
    const { halfTop, spreadSlope } = beam;

    gl.useProgram(this.lineProgram);
    gl.uniformMatrix4fv(this.lineLoc.uViewProj, false, viewProj);
    gl.bindVertexArray(this.lineVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.linePosBuf);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    if (contourMode === "xray") {
      gl.disable(gl.DEPTH_TEST);
    } else {
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
    }

    const appendItem = (src, count) =>
      has2D
        ? this._appendPreSliced2DLines(src.segs, origin, beamDir, markDir, rigScale, halfTop, spreadSlope, depthCm, count)
        : this._appendMeshSliceLines(src.mesh, origin, planeNormal, beamDir, markDir, halfTop, spreadSlope, depthCm, count);

    const list = has2D ? preSliced2D : contourSources;

    if (contourColor === "tissue") {
      const groups = new Map();
      for (const src of list) {
        const key = src.contourGroup || "heart";
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(src);
      }
      const palette = {
        artery: [1.0, 0.36, 0.34, 0.96],
        vein:   [0.36, 0.72, 1.0, 0.96],
        nerve:  [1.0, 0.92, 0.24, 0.98],
        valve:  [1.0, 0.98, 0.88, 0.96],
        bone:   [0.98, 0.84, 0.44, 0.92],
        heart:  isLightBg ? [0.96, 0.74, 0.08, 0.96] : [1.0, 0.88, 0.30, 0.95],
      };
      for (const [key, items] of groups.entries()) {
        let count = 0;
        for (const it of items) count = appendItem(it, count);
        if (count <= 0) continue;
        const c = palette[key] || palette.heart;
        gl.uniform4f(this.lineLoc.uColor, c[0], c[1], c[2], c[3]);
        gl.bufferData(gl.ARRAY_BUFFER, this._lineScratch.subarray(0, count), gl.DYNAMIC_DRAW);
        gl.drawArrays(gl.LINES, 0, count / 3);
      }
    } else {
      let count = 0;
      for (const it of list) count = appendItem(it, count);
      if (count > 0) {
        const col =
          contourColor === "cyan"
            ? (isLightBg ? [0.04, 0.68, 0.62, 0.96] : [0.18, 0.98, 0.88, 0.95])
            : (isLightBg ? [0.96, 0.76, 0.12, 0.96] : [1.0, 0.88, 0.30, 0.95]);
        gl.uniform4f(this.lineLoc.uColor, col[0], col[1], col[2], col[3]);
        gl.bufferData(gl.ARRAY_BUFFER, this._lineScratch.subarray(0, count), gl.DYNAMIC_DRAW);
        gl.drawArrays(gl.LINES, 0, count / 3);
      }
    }

    gl.bindVertexArray(null);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
  }

  render({
    camera,
    drawList,
    beamPose,
    probeSpec,
    depthCm,
    showBeam,
    showCenterLine = true,
    sliceCut3D = false,
    showSliceContours3D = true,
    sliceContourColor = "gold",
    sliceContourMode = "xray",
    sliceContourSources = null,
    sliceContour2D = null,
    sliceContourRigScale = 1.0,
    hoveredId,
    visualStyle = "hyrule",
    showInk = true,
    inkWidthScale = 0.95,
    detailStrength = 0.80,
    lightPreset = "anatomical",
    colorSaturation = 1.0,
    celSoftness = 0.28,
    sssBoost = 1.0,
    colorTemp = 0.0,
    fastOutlineMode = false,
    clearColor = null,
    maxDpr = null,
  }) {
    this.resize(maxDpr);
    const gl = this.gl;
    const style = STYLE_CONFIG[visualStyle] || STYLE_CONFIG.hyrule;
    const useInk = showInk && style.mode !== 2;

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    if (Array.isArray(clearColor) && clearColor.length >= 3) {
      gl.clearColor(clearColor[0], clearColor[1], clearColor[2], clearColor[3] ?? 1.0);
    } else {
      gl.clearColor(style.clear[0], style.clear[1], style.clear[2], style.clear[3]);
    }
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);

    const { eye, viewProj } = this.computeCamera(camera);

    const opaqueDeep = [];
    const opaqueCage = [];
    const opaqueProbe = [];
    const transparentInner = [];
    const transparentSkin = [];
    const surfaceOverlays = [];
    const overlay = [];
    this.pickables = [];

    for (const item of drawList) {
      if (!item.mesh || !item.visible) continue;
      if (item.pickId) this.pickables.push(item);
      if (item.alwaysOnTop) overlay.push(item);
      else if (item.isSurfaceOverlay) surfaceOverlays.push(item);
      else if (item.isOuterSkin) transparentSkin.push(item);
      else if ((item.opacity ?? 1) >= 0.92) {
        if (item.isThoraxCage) opaqueCage.push(item);
        else if (!item.isAnatomy) opaqueProbe.push(item);
        else opaqueDeep.push(item);
      } else {
        transparentInner.push(item);
      }
    }

    // Prepare real-time beam plane & optional 3D slice clipping parameters
    const hasBeam = Boolean((showBeam || sliceCut3D || showSliceContours3D) && beamPose && probeSpec);
    // Render true physical beam depth (up to 30 cm) so Apical/Subcostal views reach the ascending aorta & aortic arch
    const visualBeamDepthCm = Math.max(2.0, Math.min(depthCm || 6.0, 30.0));
    const beam = hasBeam ? this.buildBeamMeshes(beamPose, probeSpec, visualBeamDepthCm) : null;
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

    const baseOutlineW = style.outlineWidth * inkWidthScale;
    const skipDenseOutline = fastOutlineMode || this.isSoftwareGpu;
    const drawOutlinesFor = (items) => {
      const hasCustomOutline = items.some((it) => Boolean(it.outlineColor));
      if ((!useInk || baseOutlineW <= 0.002) && !hasCustomOutline) return;
      if (items.length === 0) return;
      const effBaseOutlineW = Math.max(baseOutlineW, hasCustomOutline ? 0.072 : 0.0);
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

      const maxOutlineIdx = skipDenseOutline ? 9000 : 18000;
      for (const item of items) {
        if (item.noOutline) continue;
        const hasCustom = Boolean(item.outlineColor);
        if (!hasCustom && (!useInk || baseOutlineW <= 0.002)) continue;
        // Skip heavy inverted-hull double-draw on ultra-dense organic meshes (>18k indices);
        // the fragment shader already draws crisp Fresnel silhouette crease ink on them!
        if (!hasCustom && item.mesh.indices.length > maxOutlineIdx) continue;
        gl.uniform1f(this.outlineLoc.uClipSide, item.isAnatomy ? activeClipSide : 0.0);
        if (hasCustom) {
          gl.uniform3f(this.outlineLoc.uInkColor, item.outlineColor[0], item.outlineColor[1], item.outlineColor[2]);
        } else {
          gl.uniform3f(this.outlineLoc.uInkColor, style.ink[0], style.ink[1], style.ink[2]);
        }
        const scale = item.outlineWidthScale ?? item.outlineScale ?? 1.0;
        this.drawOutlineMesh(item.mesh, (hasCustom ? effBaseOutlineW : baseOutlineW) * scale, item.id || null);
      }
      gl.disable(gl.CULL_FACE);
    };

    const bindMainProgram = () => {
      gl.useProgram(this.program);
      gl.uniformMatrix4fv(this.loc.uViewProj, false, viewProj);
      gl.uniform3f(this.loc.uCamPos, eye[0], eye[1], eye[2]);
      gl.uniform1i(this.loc.uStyleMode, style.mode);
      gl.uniform3f(this.loc.uInkColor, style.ink[0], style.ink[1], style.ink[2]);
      gl.uniform1f(this.loc.uDetailStrength, detailStrength);
      gl.uniform1f(this.loc.uColorSaturation, colorSaturation);
      gl.uniform1f(this.loc.uCelSoftness, celSoftness);
      gl.uniform1f(this.loc.uSssBoost, sssBoost);
      gl.uniform1f(this.loc.uColorTemp, colorTemp);
      const lightIdx = lightPreset === "dramatic" ? 1 : lightPreset === "soft" ? 2 : 0;
      gl.uniform1i(this.loc.uLightPreset, lightIdx);
      gl.uniform3f(this.loc.uFogColor, style.clear[0], style.clear[1], style.clear[2]);
      gl.uniform3f(this.loc.uBeamOrigin, bOrig[0], bOrig[1], bOrig[2]);
      gl.uniform3f(this.loc.uBeamNormal, bNorm[0], bNorm[1], bNorm[2]);
      gl.uniform3f(this.loc.uBeamDir, bDir[0], bDir[1], bDir[2]);
      gl.uniform3f(this.loc.uBeamMark, bMark[0], bMark[1], bMark[2]);
      gl.uniform1f(this.loc.uSkinEdgeFade, 0.0);
      const bandHalfThick = sliceCut3D ? 0.22 : 0.14;
      gl.uniform4f(
        this.loc.uBeamParams,
        beam ? beam.halfTop : 2.0,
        beam ? beam.spreadSlope : 0.0,
        depthCm || 6.0,
        bandHalfThick
      );
    };

    // Suppress fuzzy shader band when crisp 3D vector slice contours are active (keep subtle bevel only during Corte 3D)
    const hasContourData = Boolean((sliceContour2D && sliceContour2D.length > 0) || (sliceContourSources && sliceContourSources.length > 0));
    const useVectorContours = Boolean(showSliceContours3D && hasBeam && hasContourData);
    const drawOpaqueItems = (items) => {
      if (items.length === 0) return;
      bindMainProgram();
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.disable(gl.CULL_FACE);
      for (const item of items) {
        const hi = hoveredId && item.pickId === hoveredId ? 1.0 : 0.0;
        const inkS = useInk && !item.noOutline ? (item.inkStrength ?? 0.85) : 0.0;
        const allowGlow = hasBeam && item.isAnatomy && (!useVectorContours || sliceCut3D) ? 1.0 : 0.0;
        const itemClip = item.isAnatomy ? activeClipSide : 0.0;
        // EC-27: Backface culling en mallas opacas cerradas (~50% menos fragmentos/fillrate en GPU) cuando no hay Corte 3D activo
        if (item.cullBackFaces && itemClip === 0.0) {
          gl.enable(gl.CULL_FACE);
          gl.cullFace(gl.BACK);
        } else {
          gl.disable(gl.CULL_FACE);
        }
        gl.uniform1f(this.loc.uBeamSliceGlow, allowGlow);
        gl.uniform1f(this.loc.uClipSide, itemClip);
        this.drawMesh(item.mesh, [...item.color3D, 1.0], item.emissive || 0, hi, item.shininess || 32, inkS, item.materialId || 0, item.id || null);
      }
      gl.disable(gl.CULL_FACE);
    };

    // 1. Deep Anatomy Pass (Heart, Vessels, Nerves, Muscles, Liver, Forearm Bones)
    drawOutlinesFor(opaqueDeep);
    drawOpaqueItems(opaqueDeep);

    // 2. Crisp 3D Ultrasound Plane Vector Contours (X-Ray inside organs, cleanly BEHIND anterior ribs & probe!)
    const isLightBg = (style.clear[0] + style.clear[1] + style.clear[2]) > 1.8;
    if (useVectorContours && sliceContourMode === "xray") {
      this._drawSliceContours({
        viewProj,
        contourSources: sliceContourSources,
        preSliced2D: sliceContour2D,
        rigScale: sliceContourRigScale,
        beamPose,
        beam,
        depthCm,
        contourColor: sliceContourColor,
        contourMode: "xray",
        isLightBg,
      });
    }

    // 3. Opaque Thorax Ribcage & Probe Pass (anterior ribs naturally sit in front of heart + golden contours; posterior ribs stay behind!)
    drawOutlinesFor(opaqueCage);
    drawOpaqueItems(opaqueCage);
    drawOutlinesFor(opaqueProbe);
    drawOpaqueItems(opaqueProbe);

    // If user chose "Solo Superficie" contour mode, draw depth-tested contours after all opaque geometry
    if (useVectorContours && sliceContourMode !== "xray") {
      this._drawSliceContours({
        viewProj,
        contourSources: sliceContourSources,
        preSliced2D: sliceContour2D,
        rigScale: sliceContourRigScale,
        beamPose,
        beam,
        depthCm,
        contourColor: sliceContourColor,
        contourMode: "surface",
        isLightBg,
      });
    }

    // 4. Internal Transparent Pass (cartilage, pericardium, lungs, etc.) — sorted back-to-front
    bindMainProgram();
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);

    transparentInner.sort((a, b) => {
      const ordDiff = (a.transparentOrder ?? 0) - (b.transparentOrder ?? 0);
      if (ordDiff !== 0) return ordDiff;
      const ca = a.mesh.bounds?.center || [0, 0, 0];
      const cb = b.mesh.bounds?.center || [0, 0, 0];
      const da = Math.hypot(ca[0] - eye[0], ca[1] - eye[1], ca[2] - eye[2]);
      const db = Math.hypot(cb[0] - eye[0], cb[1] - eye[1], cb[2] - eye[2]);
      return db - da;
    });

    for (const item of transparentInner) {
      const hi = hoveredId && item.pickId === hoveredId ? 1.0 : 0.0;
      const inkS = useInk && !item.noOutline && item.opacity >= 0.30
        ? (item.opacity >= 0.68 ? 0.55 : 0.42)
        : 0.0;
      const allowGlow = hasBeam && item.isAnatomy && (!useVectorContours || sliceCut3D) ? 1.0 : 0.0;
      const itemClip = item.isAnatomy ? activeClipSide : 0.0;
      if (item.cullBackFaces) {
        gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.BACK);
      } else {
        gl.disable(gl.CULL_FACE);
      }
      gl.uniform1f(this.loc.uBeamSliceGlow, allowGlow);
      gl.uniform1f(this.loc.uClipSide, itemClip);
      this.drawMesh(item.mesh, [...item.color3D, item.opacity], item.emissive || 0, hi, item.shininess || 24, inkS, item.materialId || 0, item.id || null);
    }
    gl.disable(gl.CULL_FACE);

    // 5. Luminous Ultrasound Beam Fan + Depth Ticks + Centerline Axis
    //    Drawn BEFORE outer skin so it naturally stays inside the chest and NEVER creates cyan triangular
    //    bleed-through tears on top of 70-100% opaque skin!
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
    if (showCenterLine && beamPose && visualBeamDepthCm > 0) {
      const clMeshes = buildBeamCenterlineMeshes(beamPose, visualBeamDepthCm);
      const axisCol = isLightBg ? CENTERLINE_STYLE.beamAxisPaper : CENTERLINE_STYLE.beamAxisDark;
      const tickCol = isLightBg ? CENTERLINE_STYLE.beamTicksPaper : CENTERLINE_STYLE.beamTicksDark;
      const hiCenter = hoveredId === "probe_centerline" ? 1.0 : 0.0;
      if (clMeshes.centerAxis) {
        this.drawMesh(clMeshes.centerAxis, axisCol, 0.95, hiCenter, 12, 0.0);
      }
      if (clMeshes.centerTicks) {
        this.drawMesh(clMeshes.centerTicks, tickCol, 0.92, hiCenter, 12, 0.0);
      }
    }

    // 6. Outer Sculpted Skin Pass (single outer wall + back-face culling eliminates double-wall lateral striping
    //    AND naturally occludes the internal cyan beam fan when skin opacity is high!)
    if (transparentSkin.length > 0) {
      gl.uniform1f(this.loc.uBeamSliceGlow, 0.0);
      gl.uniform1f(this.loc.uClipSide, 0.0);
      gl.uniform1f(this.loc.uSkinEdgeFade, 1.0);
      for (const item of transparentSkin) {
        const hi = hoveredId && item.pickId === hoveredId ? 1.0 : 0.0;
        if (item.cullBackFaces) {
          gl.enable(gl.CULL_FACE);
          gl.cullFace(gl.BACK);
        } else {
          gl.disable(gl.CULL_FACE);
        }
        gl.depthMask(false);
        this.drawMesh(item.mesh, [...item.color3D, item.opacity], item.emissive || 0, hi, item.shininess || 24, 0.0, item.materialId || 6, item.id || null);
      }
      gl.uniform1f(this.loc.uSkinEdgeFade, 0.0);
      gl.disable(gl.CULL_FACE);
    }

    // 7. Surface Overlays Pass (3D Acoustic Window Rings + Transducer Contact Footprint Halo)
    //    Drawn AFTER outer skin with polygon offset so chest curvature never slices rings in half!
    if (surfaceOverlays.length > 0) {
      gl.uniform1f(this.loc.uBeamSliceGlow, 0.0);
      gl.uniform1f(this.loc.uClipSide, 0.0);
      gl.depthMask(false);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(-1.5, -1.5);
      for (const item of surfaceOverlays) {
        const hi = hoveredId && item.pickId === hoveredId ? 1.0 : 0.0;
        this.drawMesh(item.mesh, [...item.color3D, item.opacity], item.emissive || 0.45, hi, item.shininess || 20, 0.0, 0, item.id || null);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }

    // 8. Blender-style 3D Transform Gizmos Overlay Pass (renders cleanly above anatomy so rings & arrows never clip)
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

  /** Compute world-space camera ray `{ origin, dir }` through a CSS pixel `(cssX, cssY)`. */
  screenToRay(cssX, cssY) {
    if (!this.lastCamBasis) return null;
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
    return {
      origin: [eye[0], eye[1], eye[2]],
      dir: [dx / dl, dy / dl, dz / dl],
    };
  }

  /** Ray-pick against rendered meshes to drive real-time 3D hover tooltips & direct manipulation. */
  pickAtCss(cssX, cssY, opts = null) {
    if (!this.lastCamBasis || !this.pickables.length) return null;
    const ray = this.screenToRay(cssX, cssY);
    if (!ray) return null;
    const eye = ray.origin;
    const rd = ray.dir;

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

  /** Fast fingertip-friendly pick exclusively for lightweight 3D gizmos, probe rings, and window target rings (EC-26: excludes 58k-tri hand mesh). */
  pickInteractiveAtCss(cssX, cssY, slopPx = 0) {
    const filterFn = (item) =>
      Boolean(
        item.pickId &&
          (item.pickId.startsWith("gizmo_") ||
            item.pickId.startsWith("surf_") ||
            item.pickId === "probe" ||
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
