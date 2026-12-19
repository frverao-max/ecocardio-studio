/**
 * Catálogo central de especificaciones clínicas y geométricas de los transductores
 * (`transductor/transductor-specs.mjs`).
 *
 * Sistema de coordenadas local del transductor:
 *   +Z = beamDir      (hacia el interior del paciente; huella acústica en z = 0, mango hacia -Z)
 *   +X = markDir      (lado de la muesca lateral / Notch)
 *   +Y = planeNormal  (grosor de elevación; caras anterior/posterior donde va la línea central)
 */

export const PROBE_SPECS = {
  linear: {
    id: "linear",
    name: "Linear",
    freqLabel: "10 MHz",
    footprintWidthCm: 4.2,
    sectorType: "linear",
    defaultDepthCm: 6.5,
    minDepthCm: 3.5,
    maxDepthCm: 10.0,
    apertureDeg: 0,
    defaultMarkerSide: "left",
    centerLineHalfW: 0.088,
  },
  phased: {
    id: "phased",
    name: "Phased Array",
    freqLabel: "2.5 MHz",
    footprintWidthCm: 1.7,
    sectorType: "phased",
    defaultDepthCm: 16.0,
    minDepthCm: 8.0,
    maxDepthCm: 24.0,
    apertureDeg: 82,
    defaultMarkerSide: "right",
    centerLineHalfW: 0.072,
  },
  curvilinear: {
    id: "curvilinear",
    name: "Curvilinear",
    freqLabel: "3.5 MHz",
    footprintWidthCm: 4.8,
    sectorType: "curvilinear",
    defaultDepthCm: 18.0,
    minDepthCm: 8.0,
    maxDepthCm: 24.0,
    apertureDeg: 66,
    defaultMarkerSide: "left",
    centerLineHalfW: 0.092,
  },
};

/** Paleta de alto contraste para la línea central de orientación (distinta del ámbar del Notch). */
export const CENTERLINE_STYLE = {
  probeRidgeColor3D: [0.52, 0.98, 1.0], // Aguja central cian-blanca de alto contraste sobre el cabezal
  probeRidgeEmissive: 0.74,
  beamAxisDark: [0.46, 0.98, 1.0, 0.94],
  beamTicksDark: [0.76, 1.0, 1.0, 0.88],
  beamAxisPaper: [0.02, 0.56, 0.66, 0.94],
  beamTicksPaper: [0.02, 0.46, 0.56, 0.88],
};
